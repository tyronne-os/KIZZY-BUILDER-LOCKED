"""Intake: load local safetensors models, map layers, stream one layer at a time."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator

import torch
from safetensors import safe_open
from safetensors.torch import load_file


@dataclass(frozen=True)
class Layout:
    name: str
    embed: str
    input_norm: str
    post_norm: str
    q: str
    k: str
    v: str
    o: str
    up: str
    down: str
    final_norm: str
    lm_head: str
    gate: str | None = None
    norm: str = "rms"
    act: str = "silu"

    def names(self, i: int) -> dict[str, str]:
        out = {
            "input_norm": self.input_norm.format(i=i),
            "post_norm": self.post_norm.format(i=i),
            "q": self.q.format(i=i),
            "k": self.k.format(i=i),
            "v": self.v.format(i=i),
            "o": self.o.format(i=i),
            "up": self.up.format(i=i),
            "down": self.down.format(i=i),
        }
        if self.gate:
            out["gate"] = self.gate.format(i=i)
        return out


_STD = dict(
    embed="model.embed_tokens.weight",
    input_norm="model.layers.{i}.input_layernorm.weight",
    post_norm="model.layers.{i}.post_attention_layernorm.weight",
    q="model.layers.{i}.self_attn.q_proj.weight",
    k="model.layers.{i}.self_attn.k_proj.weight",
    v="model.layers.{i}.self_attn.v_proj.weight",
    o="model.layers.{i}.self_attn.o_proj.weight",
    gate="model.layers.{i}.mlp.gate_proj.weight",
    up="model.layers.{i}.mlp.up_proj.weight",
    down="model.layers.{i}.mlp.down_proj.weight",
    final_norm="model.norm.weight",
    lm_head="lm_head.weight",
)

LAYOUTS: dict[str, Layout] = {
    "llama": Layout("llama", **_STD),
    "qwen": Layout("qwen", **_STD),
    "mistral": Layout("mistral", **_STD),
    "gemma": Layout("gemma", **_STD),
    "minimind": Layout("minimind", **_STD),
    "phi": Layout(
        "phi",
        embed="model.embed_tokens.weight",
        input_norm="model.layers.{i}.input_layernorm.weight",
        post_norm="model.layers.{i}.post_attention_layernorm.weight",
        q="model.layers.{i}.self_attn.q_proj.weight",
        k="model.layers.{i}.self_attn.k_proj.weight",
        v="model.layers.{i}.self_attn.v_proj.weight",
        o="model.layers.{i}.self_attn.dense.weight",
        up="model.layers.{i}.mlp.fc1.weight",
        down="model.layers.{i}.mlp.fc2.weight",
        final_norm="model.final_layernorm.weight",
        lm_head="lm_head.weight",
        gate=None,
        norm="layer",
        act="gelu",
    ),
}

_ALIASES = {
    "llama": "llama",
    "qwen": "qwen",
    "qwen2": "qwen",
    "qwen3": "qwen",
    "mistral": "mistral",
    "gemma": "gemma",
    "gemma2": "gemma",
    "gemma3": "gemma",
    "minimind": "minimind",
    "phi": "phi",
    "phi3": "phi",
}


def detect_layout(path: str | Path) -> str:
    cfg = json.loads((Path(path) / "config.json").read_text())
    kind = str(cfg.get("model_type", "llama")).lower()
    return _ALIASES.get(kind, "llama")


def _shards(path: Path) -> list[Path]:
    index = path / "model.safetensors.index.json"
    if index.exists():
        weight_map = json.loads(index.read_text())["weight_map"]
        return [path / name for name in sorted(set(weight_map.values()))]
    return [path / "model.safetensors"]


def _count_layers(keys) -> int:
    seen = set()
    for key in keys:
        parts = key.split(".")
        for pos, part in enumerate(parts[:-1]):
            if part == "layers" and parts[pos + 1].isdigit():
                seen.add(int(parts[pos + 1]))
    return max(seen) + 1 if seen else 0


class Model:
    """A small CPU transformer rebuilt from a local safetensors folder."""

    def __init__(self, path: Path, config: dict, layout: Layout, tensors: dict):
        self.path = Path(path)
        self.config = config
        self.layout = layout
        self.t = tensors
        self.n_layers = int(config.get("num_hidden_layers", _count_layers(tensors)))
        self.n_heads = int(config.get("num_attention_heads", 1))
        self.n_kv = int(config.get("num_key_value_heads", self.n_heads))
        self.hidden = int(config.get("hidden_size", tensors[layout.embed].shape[1]))
        self.head_dim = self.hidden // self.n_heads
        self.eps = float(config.get("rms_norm_eps", config.get("layer_norm_eps", 1e-6)))
        self.rope_theta = float(config.get("rope_theta", 10000.0))

    def _norm(self, x, w):
        if self.layout.norm == "layer":
            return torch.nn.functional.layer_norm(x, (x.shape[-1],), w, None, self.eps)
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + self.eps) * w

    def _rope(self, x, steps):
        d = x.shape[-1]
        inv = 1.0 / (self.rope_theta ** (torch.arange(0, d, 2, dtype=torch.float32) / d))
        ang = torch.outer(torch.arange(steps, dtype=torch.float32), inv)
        cos, sin = ang.cos(), ang.sin()
        x1, x2 = x[..., 0::2], x[..., 1::2]
        out = torch.stack((x1 * cos - x2 * sin, x1 * sin + x2 * cos), dim=-1)
        return out.flatten(-2)

    def forward(self, input_ids, capture: bool = False):
        """Run the stack. With capture, also return last-token residuals per layer."""
        t, lay = self.t, self.layout
        x = t[lay.embed][input_ids]
        steps = x.shape[1]
        residuals = []
        for i in range(self.n_layers):
            n = lay.names(i)
            h = self._norm(x, t[n["input_norm"]])
            q = (h @ t[n["q"]].T).view(1, steps, self.n_heads, self.head_dim).transpose(1, 2)
            k = (h @ t[n["k"]].T).view(1, steps, self.n_kv, self.head_dim).transpose(1, 2)
            v = (h @ t[n["v"]].T).view(1, steps, self.n_kv, self.head_dim).transpose(1, 2)
            q, k = self._rope(q, steps), self._rope(k, steps)
            rep = self.n_heads // self.n_kv
            k = k.repeat_interleave(rep, dim=1)
            v = v.repeat_interleave(rep, dim=1)
            scores = (q @ k.transpose(-1, -2)) / (self.head_dim ** 0.5)
            mask = torch.triu(torch.full((steps, steps), float("-inf")), diagonal=1)
            att = torch.softmax(scores + mask, dim=-1)
            ctx = (att @ v).transpose(1, 2).reshape(1, steps, self.hidden)
            x = x + ctx @ t[n["o"]].T
            h2 = self._norm(x, t[n["post_norm"]])
            if lay.gate:
                mid = torch.nn.functional.silu(h2 @ t[n["gate"]].T) * (h2 @ t[n["up"]].T)
            else:
                mid = torch.nn.functional.gelu(h2 @ t[n["up"]].T)
            x = x + mid @ t[n["down"]].T
            if capture:
                residuals.append(x[0, -1].detach().clone())
        x = self._norm(x, t[lay.final_norm])
        logits = x @ t[lay.lm_head].T
        if capture:
            return logits, torch.stack(residuals)
        return logits


def load(path: str | Path) -> Model:
    """Load a local safetensors model folder on CPU."""
    root = Path(path)
    config = json.loads((root / "config.json").read_text())
    layout = LAYOUTS[detect_layout(root)]
    tensors: dict = {}
    for shard in _shards(root):
        tensors.update({k: v.to(torch.float32) for k, v in load_file(str(shard)).items()})
    return Model(root, config, layout, tensors)


def layer_map(model: Model) -> dict[str, list[str]]:
    """Name the residual, attention-out and MLP-down tensors per layer."""
    out: dict[str, list[str]] = {"residual": [], "attn_out": [], "mlp_down": []}
    for i in range(model.n_layers):
        n = model.layout.names(i)
        out["residual"].append(n["input_norm"])
        out["attn_out"].append(n["o"])
        out["mlp_down"].append(n["down"])
    return out


def stream_layers(path: str | Path) -> Iterator[dict]:
    """Yield one layer's tensors at a time, never holding the rest."""
    root = Path(path)
    layout = LAYOUTS[detect_layout(root)]
    shards = _shards(root)
    keys: list[str] = []
    for shard in shards:
        with safe_open(str(shard), framework="pt") as f:
            keys.extend(f.keys())
    total = _count_layers(keys)
    for i in range(total):
        wanted = set(layout.names(i).values())
        layer: dict = {}
        for shard in shards:
            with safe_open(str(shard), framework="pt") as f:
                for key in f.keys():
                    if key in wanted:
                        layer[key] = f.get_tensor(key).to(torch.float32)
        yield layer
