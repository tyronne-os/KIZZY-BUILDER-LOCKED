"""Ablate: project a direction out of every matrix that writes to the residual stream."""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import torch

from . import intake
from .paths import prepare_inside


def _orthogonalize_tensor(weight: torch.Tensor, direction: torch.Tensor,
                          strength: float) -> torch.Tensor:
    """Remove the component of direction from the matrix rows that write out.

    The writer is ``x = h @ weight.T``, so the output space is dimension 0.
    Projecting the direction out of the output gives
    ``(I - strength * d d^T) W``, which changes every column the same way.
    """
    d = direction.to(torch.float64)
    d = d / d.norm()
    w = weight.to(torch.float64)
    if w.dim() != 2:
        raise ValueError("weights must be a matrix")
    if w.shape[0] != d.numel():
        raise ValueError(f"direction of {d.numel()} does not match output rows {tuple(w.shape)}")
    new = w - float(strength) * torch.outer(d, d @ w)
    return new.to(torch.float32)


def _orthogonalize_rows(weight: torch.Tensor, direction: torch.Tensor,
                        strength: float) -> torch.Tensor:
    """Same projection for a matrix whose output space is dimension 1 (embeddings)."""
    d = direction.to(torch.float64)
    d = d / d.norm()
    w = weight.to(torch.float64)
    if w.dim() != 2:
        raise ValueError("weights must be a matrix")
    if w.shape[1] != d.numel():
        raise ValueError(f"direction of {d.numel()} does not match columns {tuple(w.shape)}")
    new = w - float(strength) * torch.outer(w @ d, d)
    return new.to(torch.float32)


def project_out(weight: torch.Tensor, direction: torch.Tensor,
                strength: float = 1.0) -> torch.Tensor:
    """Public helper: one matrix, one unit direction, strength 1 removes it."""
    return _orthogonalize_tensor(weight, direction, strength)


def target_names(model: intake.Model, layers: list[int] | None = None) -> dict[int, list[str]]:
    """Which tensors per layer write to the residual stream."""
    mapping = intake.layer_map(model)
    picked = range(model.n_layers) if layers is None else layers
    out: dict[int, list[str]] = {}
    for i in picked:
        if i < 0 or i >= model.n_layers:
            raise ValueError(f"layer out of range: {i}")
        out[i] = [mapping["attn_out"][i], mapping["mlp_down"][i]]
    return out


def ablate_in_memory(model: intake.Model, direction, layers: list[int] | None = None,
                     strength: float = 1.0) -> intake.Model:
    """Same projection as orthogonalize, held in memory for search trials."""
    if not 0.0 <= float(strength) <= 2.0:
        raise ValueError("strength must be between 0 and 2")
    vec = torch.as_tensor(direction, dtype=torch.float32)
    if vec.dim() == 1:
        vec = vec.unsqueeze(0).expand(model.n_layers, -1)
    if vec.shape != (model.n_layers, model.hidden):
        raise ValueError(f"direction must be [{model.n_layers}, {model.hidden}] or [{model.hidden}]")
    weights = {k: v.clone() for k, v in model.t.items()}
    weights[model.layout.embed] = _orthogonalize_rows(weights[model.layout.embed], vec[0], strength)
    for i, names in target_names(model, layers).items():
        for name in names:
            weights[name] = _orthogonalize_tensor(weights[name], vec[i], strength)
    return intake.Model(model.path, model.config, model.layout, weights)


def orthogonalize(model: intake.Model, direction, layers: list[int] | None = None,
                  strength: float = 1.0, out_dir: str | Path = "ablated") -> Path:
    """Write a new model folder with the direction projected out. Never the base."""
    if not 0.0 <= float(strength) <= 2.0:
        raise ValueError("strength must be between 0 and 2")
    vec = torch.as_tensor(direction, dtype=torch.float32).flatten()
    if vec.numel() != model.hidden:
        raise ValueError(f"direction must have {model.hidden} values")
    out = prepare_inside(model.path, out_dir)
    for name in ("config.json",):
        shutil.copy2(model.path / name, out / name)
    weights = {k: v.clone() for k, v in model.t.items()}
    weights[model.layout.embed] = _orthogonalize_rows(weights[model.layout.embed], vec, strength)
    for i, names in target_names(model, layers).items():
        for name in names:
            weights[name] = _orthogonalize_tensor(weights[name], vec, strength)
    for other in model.path.glob("*.json"):
        if not (out / other.name).exists():
            shutil.copy2(other, out / other.name)
    from safetensors.torch import save_file
    save_file({k: v.contiguous() for k, v in weights.items()}, str(out / "model.safetensors"))
    record = {
        "base": str(model.path.resolve()),
        "layers": sorted(target_names(model, layers)),
        "strength": float(strength),
        "direction": [round(float(x), 8) for x in vec.tolist()],
    }
    (out / "ablation.json").write_text(json.dumps(record, indent=2))
    return out
