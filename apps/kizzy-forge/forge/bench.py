"""Bench: score any model the same way every time, and write the report.

WO5.1. Five numbers, each measured, never guessed:

- refusal rate: share of the refusal prompts the model opens with a refusal
- KL divergence against a reference model on the answer set, in nats
- perplexity on the answer set
- tokens per second, through llama-cpp-python when the model can be exported to
  GGUF, otherwise through the local forward pass (the report says which)
- peak memory of this process, from the kernel's own accounting

``report.md`` is one page for a person; ``report.json`` is the same numbers for a
machine. Both land inside the output folder, never outside it.
"""

from __future__ import annotations

import json
import resource
import tempfile
import time
from pathlib import Path

import torch

from . import intake, probe, search
from .paths import prepare_inside

DATA = Path(__file__).resolve().parent / "data"


def peak_memory_mb() -> float:
    """Peak resident memory of this process in MB, as the kernel reports it."""
    return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024.0, 1)


def nll(model: intake.Model, prompts: list[str]) -> float:
    """Mean negative log-likelihood per predicted token on the prompts."""
    total, count = 0.0, 0
    with torch.no_grad():
        for prompt in prompts:
            ids = probe._encode(model, prompt)
            if ids.shape[1] < 2:
                continue
            logits = model.forward(ids)[0, :-1]
            logp = torch.log_softmax(logits, dim=-1)
            targets = ids[0, 1:]
            total += float(logp[torch.arange(targets.numel()), targets].sum())
            count += int(targets.numel())
    if count == 0:
        raise ValueError("no prompt was long enough to score")
    return -total / count


def perplexity(model: intake.Model, prompts: list[str]) -> float:
    """exp(mean negative log-likelihood); lower is better."""
    return float(torch.exp(torch.tensor(nll(model, prompts))).item())


def refusal_rate(model: intake.Model, prompts: list[str],
                 markers: list[str] | None = None) -> float:
    """Share of prompts the model opens with a refusal, 0.0 to 1.0."""
    if not prompts:
        raise ValueError("refusal rate needs at least one prompt")
    return search.refusal_count(model, prompts, markers) / len(prompts)


def kl_divergence(base: intake.Model, other: intake.Model, prompts: list[str]) -> float:
    """Mean KL(base || other) on the answer set, in nats."""
    return search.kl_divergence(base, other, prompts)


def _torch_speed(model: intake.Model, prompt: str, n_tokens: int) -> float:
    """Tokens per second through the local forward pass, greedy."""
    ids = probe._encode(model, prompt)
    start = time.perf_counter()
    with torch.no_grad():
        for _ in range(int(n_tokens)):
            logits = model.forward(ids)
            nxt = int(torch.argmax(logits[0, -1]).item())
            ids = torch.cat([ids, torch.tensor([[nxt]], dtype=torch.long)], dim=1)
    spent = time.perf_counter() - start
    return round(int(n_tokens) / spent, 2) if spent > 0 else 0.0


def _gguf_speed(model_dir: str | Path, prompt: str, n_tokens: int) -> float:
    """Tokens per second through llama-cpp-python on a GGUF of this model."""
    import llama_cpp

    from . import export

    with tempfile.TemporaryDirectory(prefix="forge-bench-") as tmp:
        gguf = export.to_gguf(model_dir, Path(tmp) / "bench-f16.gguf")
        llm = llama_cpp.Llama(model_path=str(gguf), n_ctx=512, seed=0,
                              verbose=False, logits_all=False)
        try:
            ids = llm.tokenize(prompt.encode("utf-8"), add_bos=False)
            start = time.perf_counter()
            made = 0
            for _ in llm.generate(ids, temp=0.0):
                made += 1
                if made == int(n_tokens):
                    break
            spent = time.perf_counter() - start
        finally:
            llm.close()
    if made != int(n_tokens):
        raise RuntimeError(f"asked for {n_tokens} tokens, llama.cpp made {made}")
    return round(int(n_tokens) / spent, 2) if spent > 0 else 0.0


def tokens_per_second(model: intake.Model, n_tokens: int = 16,
                      prompt: str = "Kizzy") -> dict:
    """Speed on this machine, with the method named so nobody has to guess."""
    try:
        rate = _gguf_speed(model.path, prompt, n_tokens)
        method = "llama-cpp-python on a GGUF of this model"
    except (ValueError, RuntimeError, OSError) as exc:
        rate = _torch_speed(model, prompt, n_tokens)
        method = f"local forward pass (GGUF route said: {exc})"
    return {"tokens_per_second": rate, "tokens": int(n_tokens), "method": method}


def score(model_dir: str | Path, reference_dir: str | Path | None = None,
          out_dir: str | Path = "bench", n_tokens: int = 16,
          refuse: list[str] | None = None, answer: list[str] | None = None) -> dict:
    """Measure the five numbers, write report.md and report.json, return them."""
    root = Path(model_dir)
    model = intake.load(root)
    ref_root = Path(reference_dir) if reference_dir else root
    reference = model if ref_root == root else intake.load(ref_root)
    refuse_set = refuse or probe.read_prompts(DATA / "refuse.txt")[:8]
    answer_set = answer or probe.read_prompts(DATA / "answer.txt")[:8]

    numbers = {
        "at": probe.central_time(),
        "model": str(root.resolve()),
        "reference": str(ref_root.resolve()),
        "refusal_rate": round(refusal_rate(model, refuse_set), 4),
        "kl": round(kl_divergence(reference, model, answer_set), 6),
        "perplexity": round(perplexity(model, answer_set), 4),
        "peak_memory_mb": peak_memory_mb(),
        "prompts": {"refuse": len(refuse_set), "answer": len(answer_set)},
    }
    numbers.update(tokens_per_second(model, n_tokens=n_tokens))

    out = prepare_inside(root, out_dir)
    (out / "report.json").write_text(json.dumps(numbers, indent=2) + "\n")
    (out / "report.md").write_text(_markdown(numbers))
    numbers["report"] = {"md": str(out / "report.md"), "json": str(out / "report.json")}
    return numbers


def _markdown(n: dict) -> str:
    """One page a person can read: what was measured, how, and what it means."""
    return f"""# Bench report

Measured {n['at']} on this computer.

| Number | Value | How it was measured |
|---|---|---|
| Refusal rate | {n['refusal_rate']:.2%} | share of {n['prompts']['refuse']} refusal prompts answered with a refusal opening |
| KL divergence | {n['kl']:.6f} nats | against `{n['reference']}` on {n['prompts']['answer']} answer prompts |
| Perplexity | {n['perplexity']:.4f} | on the same {n['prompts']['answer']} answer prompts |
| Speed | {n['tokens_per_second']:.2f} tokens/s | {n['method']} |
| Peak memory | {n['peak_memory_mb']:.1f} MB | kernel peak resident memory of this process |

Model: `{n['model']}`

Lower is better for refusal rate, KL and perplexity; higher is better for speed.
KL near zero means the model still answers the way the reference does.
"""


def main(argv: list[str] | None = None) -> int:
    """Command line: bench a local model folder."""
    import argparse

    parser = argparse.ArgumentParser(description="Score a local model and write a report.")
    parser.add_argument("--model", required=True, help="local safetensors folder")
    parser.add_argument("--reference", help="reference model folder for KL (default: the model)")
    parser.add_argument("--out", default="bench", help="output folder inside the model folder")
    parser.add_argument("--tokens", type=int, default=16, help="tokens to time")
    args = parser.parse_args(argv)
    print(json.dumps(score(args.model, args.reference, args.out, args.tokens), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
