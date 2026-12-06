"""Probe: capture last-token residual activations for local prompt sets."""

from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
import torch

from .intake import Model

DATA = Path(__file__).resolve().parent / "data"


def central_time() -> str:
    """Date and Central time, as every record in this project uses."""
    out = subprocess.run(
        ["date", "+%Y-%m-%d %H:%M %Z"],
        env={"TZ": "America/Chicago"},
        capture_output=True,
        text=True,
        check=True,
    )
    return out.stdout.strip()


def read_prompts(path: str | Path) -> list[str]:
    lines = [line.strip() for line in Path(path).read_text().splitlines()]
    return [line for line in lines if line]


def prompt_set_hash(prompts: list[str]) -> str:
    joined = "\n".join(prompts).encode("utf-8")
    return hashlib.sha256(joined).hexdigest()


def model_hash(model: Model) -> str:
    digest = hashlib.sha256()
    for shard in sorted(model.path.glob("*.safetensors")):
        digest.update(shard.read_bytes())
    return digest.hexdigest()


def _encode(model: Model, prompt: str) -> torch.Tensor:
    vocab = model.t[model.layout.embed].shape[0]
    ids = [b % vocab for b in prompt.encode("utf-8")][:64] or [0]
    return torch.tensor([ids], dtype=torch.long)


def capture(model: Model, prompts: list[str]) -> np.ndarray:
    """Return array[layers, prompts, hidden] of last-token residuals."""
    rows = []
    with torch.no_grad():
        for prompt in prompts:
            _, residuals = model.forward(_encode(model, prompt), capture=True)
            rows.append(residuals.numpy())
    return np.stack(rows, axis=1)


def write_capture(model: Model, prompts: list[str], out_dir: str | Path) -> Path:
    """Save the capture as .npy plus probe.manifest.json."""
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    array = capture(model, prompts)
    npy = out / "probe.npy"
    np.save(npy, array)
    manifest = {
        "at": central_time(),
        "model_hash": model_hash(model),
        "prompt_set_hash": prompt_set_hash(prompts),
        "prompts": len(prompts),
        "shape": list(array.shape),
        "dtype": str(array.dtype),
        "file": npy.name,
    }
    (out / "probe.manifest.json").write_text(json.dumps(manifest, indent=2))
    return npy
