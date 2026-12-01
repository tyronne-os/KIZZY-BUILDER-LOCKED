"""Directions: difference of means between two contrast sets of activations."""

from __future__ import annotations

import numpy as np


def directions(acts_a: np.ndarray, acts_b: np.ndarray) -> np.ndarray:
    """Unit-length difference-of-means direction per layer, array[layers, hidden].

    acts_a and acts_b are array[layers, prompts, hidden] captures (set A minus set B).
    """
    a = np.asarray(acts_a, dtype=np.float64)
    b = np.asarray(acts_b, dtype=np.float64)
    if a.ndim != 3 or b.ndim != 3:
        raise ValueError("activations must be array[layers, prompts, hidden]")
    if a.shape[0] != b.shape[0] or a.shape[2] != b.shape[2]:
        raise ValueError("both sets need the same layers and hidden size")
    if a.shape[1] == 0 or b.shape[1] == 0:
        raise ValueError("both sets need at least one prompt")
    if not (np.isfinite(a).all() and np.isfinite(b).all()):
        raise ValueError("activations must be finite")
    diff = a.mean(axis=1) - b.mean(axis=1)
    norm = np.linalg.norm(diff, axis=1, keepdims=True)
    unit = np.divide(diff, norm, out=np.zeros_like(diff), where=norm > 0)
    return unit.astype(np.float32)


def from_activations(acts_a, acts_b):
    """Alias kept short for callers that already hold captured arrays."""
    return directions(acts_a, acts_b)
