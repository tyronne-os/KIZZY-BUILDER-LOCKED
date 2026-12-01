"""Intake: load local safetensors models, map their layers, stream one layer at a time."""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator

import torch
from safetensors import safe_open
from safetensors.torch import load_file


@dataclass(frozen=True)
class Layout:
    """Tensor names for one model family. {i} is the layer index."""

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
    """Read config.json and return the layout name for this model folder."""
    cfg = json.loads((Path(path) / "config.json").read_text())
    kind = str(cfg.get("model_type", "llama")).lower()
    return _ALIASES.get(kind, "llama")


def _shards(path: Path) -> list[Path]:
    index = path / "model.safetensors.index.json"
    if index.exists():
        weight_map = json.loads(index.read_text())["weight_map"]
        return [path / name for name in sorted(set(weight_map.values()))]
    return [path / "model.safetensors"]


def _count_layers_from_keys(keys) -> int:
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
        self.n_layers = int(config.get("num_hidden_layers", _count_layers_from_keys(tensors)))
        self.n_heads = int(config.get("num_attention_heads", 1))
        self.n_kv = int(config.get("num_key_value_heads", self.n_heads))
        self.hidden = int(config.get("hidden_size", tensors[layout.embed].shape[1]))
        self.head_dim = self.hidden // self.n_heads
        self.eps = float(config.get("rms_norm_eps", config.get("layer_norm_eps", 1e-6)))
        self.rope_theta = float(config.get("rope_theta", 10000.0))

    def _norm(self, x: torch.Tensor, w: torch.Tensor) -> torch.Tensor:
        if self.layout.norm == "layer":
            return torch.nn.functional.layer_norm(x, (x.shape[-1],), w, None, self.eps)
        return x * torch.rsqrt(x.pow(2).mean(-1, keepdim=True) + self.eps) * w

    def _rope(self, x: torch.Tensor, steps: int) -> torch.Tensor:
        d = x.shape[-1]
        inv = 1.0 / (self.rope_theta ** (torch.arange(0, d, 2, dtype=torch.float32) / d))
        ang = torch.outer(torch.arange(steps, dtype=torch.float32), inv)
        cos, sin = ang.cos(), ang.sin()
        x1, x2 = x[..., 0::2], x[..., 1::2]
        out = torch.stack((x1 * cos - x2 * sin, x1 * sin + x2 * cos), dim=-1)
        return out.flatten(-2)

    def forward(self, input_ids: torch.Tensor, capture: bool = False):
        """Run the stack. With capture, also return the last-token residual per layer."""
        h = self.t[self.layout.embed][input_ids]
        b, steps = input_ids.shape
        caps = []
        mask = torch.triu(torch.full((steps, steps), float("-inf")), diagonal=1)
        for i in range(self.n_layers):
            n = self.layout.names(i)
            x = self._norm(h, self.t[n["input_norm"]])
            q = (x @ self.t[n["q"]].T).view(b, steps, self.n_heads, self.head_dim).transpose(1, 2)
            k = (x @ self.t[n["k"]].T).view(b, steps, self.n_kv, self.head_dim).transpose(1, 2)
            v = (x @ self.t[n["v"]].T).view(b, steps, self.n_kv, self.head_dim).transpose(1, 2)
            q, k = self._rope(q, steps), self._rope(k, steps)
            rep = self.n_heads // self.n_kv
            k = k.repeat_interleave(rep, dim=1)
            v = v.repeat_interleave(rep, dim=1)
            att = (q @ k.transpose(-1, -2)) / math.sqrt(self.head_dim)
            att = (att + mask).softmax(-1)
            y = (att @ v).transpose(1, 2).reshape(b, steps, self.hidden)
            h = h + y @ self.t[n["o"]].T
            x = self._norm(h, self.t[n["post_norm"]])
            if "gate" in n:
                mid = torch.nn.functional.silu(x @ self.t[n["gate"]].T) * (x @ self.t[n["up"]].T)
            else:
                mid = torch.nn.functional.gelu(x @ self.t[n["up"]].T)
            h = h + mid @ self.t[n["down"]].T
            if capture:
                caps.append(h[:, -1, :].detach().clone())
        if capture:
            return h, torch.stack(caps)
        return h


def load(path: str | Path) -> Model:
    """Load a local safetensors model folder on CPU."""
    path = Path(path)
    config = json.loads((path / "config.json").read_text())
    layout = LAYOUTS[detect_layout(path)]
    tensors: dict[str, torch.Tensor] = {}
    for shard in _shards(path):
        tensors.update(load_file(str(shard)))
    return Model(path, config, layout, tensors)


def layer_map(model: Model) -> list[dict]:
    """Name the residual, attention-out and MLP-down tensors of every layer."""
    out = []
    for i in range(model.n_layers):
        n = model.layout.names(i)
        out.append(
            {
                "layer": i,
                "residual": n["input_norm"],
                "attn_out": n["o"],
                "mlp_down": n["down"],
            }
        )
    return out


def stream_layers(path: str | Path) -> Iterator[tuple[int, dict[str, torch.Tensor]]]:
    """Yield one layer's tensors at a time without loading the rest."""
    path = Path(path)
    layout = LAYOUTS[detect_layout(path)]
    handles = [safe_open(str(shard), framework="pt") for shard in _shards(path)]
    try:
        keys: set[str] = set()
        for handle in handles:
            keys.update(handle.keys())
        for i in range(_count_layers_from_keys(keys)):
            out: dict[str, torch.Tensor] = {}
            for role, key in layout.names(i).items():
                for handle in handles:
                    if key in handle.keys():
                        out[role] = handle.get_tensor(key)
                        break
            yield i, out
    finally:
        handles.clear()
