"""Fine-tune an intake model on our own words: full weights, or CPU adapters.

WO3.4: two ways to learn from a local model. Full fine-tune updates every weight.
Adapters (LoRA) freeze the base and train two small matrices per layer, which is
what this laptop can do. The GPU path is refused unless TJ's approval variable is
set, because a rented card costs money.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

import torch
from torch import nn

from . import tokenizer as tok
from .paths import UnsafePath, resolve_inside
from .train import GPU_MESSAGE, gpu_allowed, pick_device

DATA = Path(__file__).resolve().parent / "data"


@dataclass(frozen=True)
class AdapterConfig:
    """How big the two learned matrices are, and how strongly they act."""

    rank: int = 4
    alpha: float = 8.0
    targets: tuple[str, ...] = ("q", "v")

    def scale(self) -> float:
        return self.alpha / self.rank


class LoRALinear(nn.Module):
    """A frozen base layer plus a low-rank correction that is the only thing trained."""

    def __init__(self, base: nn.Linear, conf: AdapterConfig) -> None:
        super().__init__()
        self.base = base
        for p in self.base.parameters():
            p.requires_grad_(False)
        self.down = nn.Linear(base.in_features, conf.rank, bias=False)
        self.up = nn.Linear(conf.rank, base.out_features, bias=False)
        nn.init.zeros_(self.up.weight)
        self.scale = conf.scale()

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.base(x) + self.up(self.down(x)) * self.scale


def attach_adapters(model: nn.Module, conf: AdapterConfig) -> int:
    """Wrap the chosen projections in place; return how many were wrapped."""
    wrapped = 0
    for module in model.modules():
        for name in conf.targets:
            child = getattr(module, name, None)
            if isinstance(child, nn.Linear) and not isinstance(child, LoRALinear):
                setattr(module, name, LoRALinear(child, conf))
                wrapped += 1
    return wrapped


def trainable_params(model: nn.Module) -> int:
    return sum(p.numel() for p in model.parameters() if p.requires_grad)


def freeze_all(model: nn.Module) -> None:
    for p in model.parameters():
        p.requires_grad_(False)


def unfreeze_all(model: nn.Module) -> None:
    for p in model.parameters():
        p.requires_grad_(True)


def _rows() -> list[dict]:
    path = DATA / "sft.jsonl"
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def _batch(tokenizer: tok.Tokenizer, rows: list[dict], batch: int, seq: int, gen):
    picks = torch.randint(0, len(rows), (batch,), generator=gen).tolist()
    xs, ys = [], []
    for i in picks:
        p = tokenizer.encode(rows[i]["prompt"])
        r = tokenizer.encode(rows[i]["reply"])
        xs.append((p + r)[:seq])
        ys.append(([-100] * len(p) + r)[:seq])
    width = max(len(x) for x in xs)
    x = torch.tensor([r + [0] * (width - len(r)) for r in xs], dtype=torch.long)
    y = torch.tensor([r + [-100] * (width - len(r)) for r in ys], dtype=torch.long)
    return x, y


def fine_tune(model: nn.Module, tokenizer: tok.Tokenizer, steps: int = 10, batch: int = 2,
              seq: int = 48, lr: float = 3e-3, seed: int = 1, device: str = "cpu") -> list[float]:
    """Train whatever has requires_grad set; return the loss at each step."""
    where = pick_device(device)
    torch.manual_seed(seed)
    gen = torch.Generator().manual_seed(seed)
    model.to(where)
    params = [p for p in model.parameters() if p.requires_grad]
    if not params:
        raise ValueError("nothing to train: every weight is frozen")
    optimizer = torch.optim.AdamW(params, lr=lr)
    rows = _rows()
    model.train()
    losses: list[float] = []
    for _ in range(steps):
        x, y = _batch(tokenizer, rows, batch, seq, gen)
        logits = model(x.to(where))
        loss = torch.nn.functional.cross_entropy(
            logits.reshape(-1, logits.shape[-1]), y.to(where).reshape(-1), ignore_index=-100
        )
        optimizer.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(params, 1.0)
        optimizer.step()
        losses.append(round(float(loss.item()), 6))
    return losses


def _safe_load(path: str | Path, **kw):
    """Read a checkpoint with weights_only pinned on, so no code can run."""
    kw.pop("weights_only", None)
    # torch.serialization.load is the same reader; weights_only=True is written out so an audit can see it
    # (bandit B614, first wall audit 2026-12-01 23:20 CST).
    return torch.serialization.load(path, weights_only=True, **kw)


def save_adapters(model: nn.Module, run: str | Path, name: str = "adapters.pt") -> Path:
    """Save only the learned adapter weights, inside the run folder."""
    run_dir = Path(run).resolve()
    run_dir.mkdir(parents=True, exist_ok=True)
    target = resolve_inside(run_dir, name)
    learned = {
        k: v.detach().clone()
        for k, v in model.state_dict().items()
        if k.endswith((".down.weight", ".up.weight")) and ".attn." in k
    }
    if not learned:
        raise UnsafePath("no adapter weights to save; attach adapters first")
    torch.save({"kind": "lora", "weights": learned}, target)
    return target


def load_adapters(model: nn.Module, path: str | Path, run: str | Path) -> int:
    """Load adapter weights with weights_only; return how many tensors matched."""
    run_dir = Path(run).resolve()
    target = resolve_inside(run_dir, Path(path).name)
    payload = _safe_load(target, map_location="cpu", weights_only=True)
    if payload.get("kind") != "lora":
        raise UnsafePath(f"not an adapter file: {payload.get('kind')!r}")
    state = model.state_dict()
    matched = 0
    for key, value in payload["weights"].items():
        if key in state and state[key].shape == value.shape:
            state[key] = value
            matched += 1
    model.load_state_dict(state)
    return matched


def gpu_refused() -> str:
    """The message a caller sees when it asks for a card without TJ's word."""
    if gpu_allowed():
        return ""
    return GPU_MESSAGE
