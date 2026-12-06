"""Tiny random models in each layout, for tests only. Under 5 million parameters each."""

from __future__ import annotations

import json
from pathlib import Path

import torch
from safetensors.torch import save_file

from .intake import LAYOUTS


def _rand(*shape) -> torch.Tensor:
    return torch.randn(*shape, dtype=torch.float32) * 0.02


def build(layout_name: str, path: str | Path, vocab: int = 64, hidden: int = 32,
          layers: int = 2, heads: int = 4, kv: int = 2, inter: int = 64) -> Path:
    """Write a tiny random model in the named layout into path."""
    lay = LAYOUTS[layout_name]
    root = Path(path)
    root.mkdir(parents=True, exist_ok=True)
    t: dict[str, torch.Tensor] = {
        lay.embed: _rand(vocab, hidden),
        lay.final_norm: torch.ones(hidden),
        lay.lm_head: _rand(vocab, hidden),
    }
    head_dim = hidden // heads
    for i in range(layers):
        n = lay.names(i)
        t[n["input_norm"]] = torch.ones(hidden)
        t[n["post_norm"]] = torch.ones(hidden)
        t[n["q"]] = _rand(heads * head_dim, hidden)
        t[n["k"]] = _rand(kv * head_dim, hidden)
        t[n["v"]] = _rand(kv * head_dim, hidden)
        t[n["o"]] = _rand(hidden, heads * head_dim)
        if lay.gate:
            t[n["gate"]] = _rand(inter, hidden)
        t[n["up"]] = _rand(inter, hidden)
        t[n["down"]] = _rand(hidden, inter)
    config = {
        "model_type": layout_name,
        "num_hidden_layers": layers,
        "num_attention_heads": heads,
        "num_key_value_heads": kv,
        "hidden_size": hidden,
        "intermediate_size": inter,
        "vocab_size": vocab,
        "rms_norm_eps": 1e-6,
        "layer_norm_eps": 1e-5,
        "rope_theta": 10000.0,
    }
    (root / "config.json").write_text(json.dumps(config, indent=2))
    save_file(t, str(root / "model.safetensors"))
    return root


def build_all(base: str | Path) -> dict[str, Path]:
    """Build one tiny model per layout under base."""
    base = Path(base)
    return {name: build(name, base / name) for name in LAYOUTS}
