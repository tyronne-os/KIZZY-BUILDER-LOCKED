"""Model config: one dataclass, a YAML loader, exact parameter counts and presets.

WO3.1: the count ``params(config)`` returns must equal the number of weights in a
model built from that config, to the last tensor. The presets are named for their
size class; the test allows a few percent either way.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, fields
from pathlib import Path

import yaml


@dataclass(frozen=True)
class Config:
    """Width, depth, heads, vocabulary, context and rope base for one model."""

    name: str = "custom"
    vocab: int = 1024
    hidden: int = 128
    layers: int = 4
    heads: int = 4
    kv_heads: int = 2
    inter: int = 352
    context: int = 512
    rope_theta: float = 10000.0
    gate: bool = True
    norm: str = "rms"
    act: str = "silu"

    def __post_init__(self) -> None:
        if self.hidden % self.heads:
            raise ValueError(f"hidden {self.hidden} is not divisible by heads {self.heads}")
        if self.heads % self.kv_heads:
            raise ValueError(f"heads {self.heads} is not divisible by kv_heads {self.kv_heads}")
        for field in ("vocab", "hidden", "layers", "heads", "kv_heads", "inter", "context"):
            if getattr(self, field) <= 0:
                raise ValueError(f"{field} must be positive")

    @property
    def head_dim(self) -> int:
        return self.hidden // self.heads

    def to_dict(self) -> dict:
        return asdict(self)


_KEYS = {f.name for f in fields(Config)}


def from_dict(data: dict) -> Config:
    """Build a Config from a plain mapping, refusing keys we do not know."""
    unknown = set(data) - _KEYS
    if unknown:
        raise ValueError(f"unknown config keys: {sorted(unknown)}")
    return Config(**data)


def load(path: str | Path) -> Config:
    """Load a Config from a local YAML file. No network, no includes."""
    data = yaml.safe_load(Path(path).read_text())
    if not isinstance(data, dict):
        raise ValueError(f"config file is not a mapping: {path}")
    return from_dict(data)


def save(config: Config, path: str | Path) -> Path:
    """Write a Config to YAML so a run can be repeated exactly."""
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(yaml.safe_dump(config.to_dict(), sort_keys=True))
    return out


def params(config: Config) -> int:
    """Exact parameter count of a model built from this config.

    Counted the way ``forge.tiny.build`` writes the tensors: token embedding,
    final norm, untied lm_head, then per layer two norms, q, k, v, o and either
    three MLP matrices (gated) or two (phi style).
    """
    d = config.head_dim
    q = config.heads * d * config.hidden
    k = config.kv_heads * d * config.hidden
    v = config.kv_heads * d * config.hidden
    o = config.hidden * config.heads * d
    mlp = (3 if config.gate else 2) * config.inter * config.hidden
    per_layer = 2 * config.hidden + q + k + v + o + mlp
    return 2 * config.vocab * config.hidden + config.hidden + config.layers * per_layer


PRESETS: dict[str, Config] = {
    "1m": Config("1m", vocab=1024, hidden=128, layers=4, heads=4, kv_heads=2, inter=352, context=512),
    "26m": Config("26m", vocab=8192, hidden=512, layers=6, heads=8, kv_heads=2, inter=1408, context=1024),
    "104m": Config("104m", vocab=16384, hidden=768, layers=12, heads=12, kv_heads=4, inter=2048, context=2048),
    "1b": Config("1b", vocab=32768, hidden=2048, layers=20, heads=16, kv_heads=4, inter=5632, context=4096),
    "7b": Config("7b", vocab=65536, hidden=4096, layers=36, heads=32, kv_heads=8, inter=11008, context=8192),
}


def preset(name: str) -> Config:
    """Look up a preset by name, with a teaching message when it is missing."""
    try:
        return PRESETS[name]
    except KeyError:
        raise KeyError(f"unknown preset {name!r}; choose from {sorted(PRESETS)}") from None
