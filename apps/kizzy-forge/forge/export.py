"""Export: a local safetensors folder to GGUF that llama.cpp loads, then quantize.

WO4.1 and WO4.2. The tiny models in this shop are random weights, so the GGUF
carries a sentencepiece-style vocabulary of 256 byte tokens: any text tokenizes
and llama.cpp can generate from it. Only the llama family (rms norm, silu, gated
MLP) is exported; the other layouts are refused by name.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from . import intake
from .paths import resolve_inside

QUANTS = ("f16", "Q8_0", "Q4_K_M")

# llama.cpp tensor names for the llama architecture.
_TENSORS = dict(
    embed="token_embd.weight",
    final_norm="output_norm.weight",
    lm_head="output.weight",
    input_norm="blk.{i}.attn_norm.weight",
    post_norm="blk.{i}.ffn_norm.weight",
    q="blk.{i}.attn_q.weight",
    k="blk.{i}.attn_k.weight",
    v="blk.{i}.attn_v.weight",
    o="blk.{i}.attn_output.weight",
    gate="blk.{i}.ffn_gate.weight",
    up="blk.{i}.ffn_up.weight",
    down="blk.{i}.ffn_down.weight",
)

# Token types llama.cpp knows.
NORMAL, UNKNOWN, CONTROL, USER_DEFINED, UNUSED, BYTE = 1, 2, 3, 4, 5, 6

# Three special tokens, then one token per byte value.
SPECIALS = ("<unk>", "<s>", "</s>")
MIN_VOCAB = len(SPECIALS) + 256


def _vocab(vocab: int) -> tuple[list[str], list[float], list[int], dict[str, int]]:
    """Special tokens, 256 byte tokens, then unused padding up to the model vocab."""
    if vocab < MIN_VOCAB:
        raise ValueError(
            f"export needs a vocabulary of at least {MIN_VOCAB} tokens for the byte "
            f"tokenizer; this model has {vocab}"
        )
    tokens = list(SPECIALS)
    types = [UNKNOWN, CONTROL, CONTROL]
    tokens += [f"<0x{i:02X}>" for i in range(256)]
    types += [BYTE] * 256
    while len(tokens) < vocab:
        tokens.append(f"<unused{len(tokens)}>")
        types.append(UNUSED)
    scores = [0.0] * len(tokens)
    ids = {"unk": 0, "bos": 1, "eos": 2}
    return tokens, scores, types, ids


def _check_layout(model: intake.Model) -> None:
    lay = model.layout
    if lay.gate is None or lay.norm != "rms" or lay.act != "silu":
        raise ValueError(
            f"export writes the llama architecture only; {lay.name} uses "
            f"norm={lay.norm} act={lay.act} gate={bool(lay.gate)}"
        )


def _arrays(model: intake.Model) -> list[tuple[str, np.ndarray]]:
    """Every tensor under its llama.cpp name, float32 in, as stored."""
    t, lay = model.t, model.layout
    out: list[tuple[str, np.ndarray]] = [
        (_TENSORS["embed"], t[lay.embed].numpy()),
        (_TENSORS["final_norm"], t[lay.final_norm].numpy()),
        (_TENSORS["lm_head"], t[lay.lm_head].numpy()),
    ]
    for i in range(model.n_layers):
        n = lay.names(i)
        for key in ("input_norm", "post_norm", "q", "k", "v", "o", "gate", "up", "down"):
            out.append((_TENSORS[key].format(i=i), t[n[key]].numpy()))
    return [(name, np.ascontiguousarray(arr, dtype=np.float32)) for name, arr in out]


def to_gguf(model_dir: str | Path, out_path: str | Path) -> Path:
    """Write one f16 GGUF from a local safetensors folder."""
    import gguf

    model = intake.load(model_dir)
    _check_layout(model)
    vocab = int(model.t[model.layout.embed].shape[0])
    tokens, scores, types, ids = _vocab(vocab)
    out = Path(out_path)
    out.parent.mkdir(parents=True, exist_ok=True)

    writer = gguf.GGUFWriter(str(out), "llama")
    writer.add_name(out.stem)
    writer.add_context_length(int(model.config.get("max_position_embeddings", 512)))
    writer.add_embedding_length(model.hidden)
    writer.add_block_count(model.n_layers)
    writer.add_feed_forward_length(int(model.config.get("intermediate_size", 0)))
    writer.add_head_count(model.n_heads)
    writer.add_head_count_kv(model.n_kv)
    writer.add_layer_norm_rms_eps(model.eps)
    writer.add_rope_dimension_count(model.head_dim)
    writer.add_tokenizer_model("llama")
    writer.add_token_list(tokens)
    writer.add_token_scores(scores)
    writer.add_token_types(types)
    writer.add_unk_token_id(ids["unk"])
    writer.add_bos_token_id(ids["bos"])
    writer.add_eos_token_id(ids["eos"])
    writer.add_add_bos_token(False)
    writer.add_add_eos_token(False)
    for name, arr in _arrays(model):
        writer.add_tensor(name, arr)
    # gguf 0.19 writes nothing until these three are called, in this order.
    writer.write_header_to_file()
    writer.write_kv_data_to_file()
    writer.write_tensors_to_file()
    writer.close()
    if not out.exists() or out.stat().st_size == 0:
        raise OSError(f"GGUF was not written: {out}")
    return out


def quantize(src: str | Path, dst: str | Path, kind: str) -> Path:
    """Quantize a GGUF with llama.cpp's own quantizer. kind is Q8_0 or Q4_K_M."""
    import llama_cpp

    if kind not in ("Q8_0", "Q4_K_M"):
        raise ValueError(f"quantize takes Q8_0 or Q4_K_M, not {kind}")
    ftype = getattr(llama_cpp, f"LLAMA_FTYPE_MOSTLY_{kind}")
    params = llama_cpp.llama_model_quantize_default_params()
    params.ftype = ftype
    out = Path(dst)
    out.parent.mkdir(parents=True, exist_ok=True)
    rc = llama_cpp.llama_model_quantize(str(src).encode(), str(out).encode(), params)
    if rc != 0 or not out.exists():
        raise OSError(f"llama.cpp quantizer returned {rc} for {kind}")
    return out


def generate(gguf_path: str | Path, prompt: str = "Kizzy", n_tokens: int = 8,
             seed: int = 0) -> str:
    """Load a GGUF with llama-cpp-python and generate n_tokens of text."""
    if not 1 <= int(n_tokens) <= 256:
        raise ValueError(f"n_tokens must be 1-256, not {n_tokens}")
    import llama_cpp

    llm = llama_cpp.Llama(
        model_path=str(gguf_path), n_ctx=512, seed=seed,
        verbose=False, logits_all=False,
    )
    made: list[int] = []
    try:
        ids = llm.tokenize(prompt.encode("utf-8"), add_bos=False)
        for token in llm.generate(ids, temp=0.0):
            made.append(int(token))
            if len(made) == int(n_tokens):
                break
        text = llm.detokenize(made).decode("utf-8", errors="replace")
    finally:
        llm.close()
    if len(made) != int(n_tokens):
        raise RuntimeError(f"asked for {n_tokens} tokens, llama.cpp made {len(made)}")
    return text


def export(model_dir: str | Path, out_dir: str | Path = "gguf", quant: str = "f16",
           shelf: bool = False, slot: int | None = None) -> dict:
    """Write the GGUF (and its quantized copy), prove it generates, record the run."""
    if quant not in QUANTS:
        raise ValueError(f"quant must be one of {QUANTS}")
    root = Path(model_dir)
    out = resolve_inside(root, out_dir)
    out.mkdir(parents=True, exist_ok=True)
    stem = root.name or "model"
    f16 = to_gguf(root, out / f"{stem}-f16.gguf")
    files = [f16]
    if quant != "f16":
        files.append(quantize(f16, out / f"{stem}-{quant}.gguf", quant))
    proof = generate(files[-1], "Kizzy", 8)
    record = {
        "base": str(root.resolve()),
        "quant": quant,
        "files": [{"name": f.name, "path": str(f), "bytes": f.stat().st_size}
                  for f in files],
        "proof_tokens": 8,
        "proof_text": proof,
    }
    (out / "export.json").write_text(json.dumps(record, indent=2))
    if shelf:
        from . import shelf as shelf_mod
        record["shelf"] = shelf_mod.register(files[-1], slot=slot or 1, shelf=True)
    return record
