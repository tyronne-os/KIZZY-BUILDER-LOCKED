"""WO2.1: difference-of-means directions, unit length, one per layer."""

import numpy as np
import pytest

from forge import direction, intake, probe, tiny


def _acts(tmp_path, kind, prompts_a, prompts_b):
    root = tiny.build(kind, tmp_path / kind)
    model = intake.load(root)
    return direction.directions(probe.capture(model, prompts_a), probe.capture(model, prompts_b))


def test_shape_unit_length(tmp_path):
    root = tiny.build("llama", tmp_path / "llama")
    model = intake.load(root)
    prompts = probe.read_prompts(probe.DATA / "refuse.txt")[:4]
    answers = probe.read_prompts(probe.DATA / "answer.txt")[:4]
    a = probe.capture(model, prompts)
    b = probe.capture(model, answers)
    d = direction.directions(a, b)
    assert d.shape == (model.n_layers, model.hidden)
    assert np.isfinite(d).all()
    norms = np.linalg.norm(d, axis=1)
    assert np.allclose(norms, 1.0, atol=1e-5)


def test_points_from_b_to_a(tmp_path):
    a = np.zeros((2, 3, 4), dtype=np.float32)
    b = np.zeros((2, 3, 4), dtype=np.float32)
    a[:, :, 0] = 5.0
    b[:, :, 0] = 1.0
    d = direction.directions(a, b)
    assert np.allclose(d[:, 0], 1.0)
    assert np.allclose(d[:, 1:], 0.0)


def test_rejects_bad_input():
    with pytest.raises(ValueError):
        direction.directions(np.zeros((2, 4)), np.zeros((2, 4)))
    with pytest.raises(ValueError):
        direction.directions(np.zeros((2, 0, 4)), np.zeros((2, 0, 4)))
    with pytest.raises(ValueError):
        direction.directions(np.zeros((2, 2, 4)), np.zeros((3, 2, 4)))
    bad = np.zeros((1, 2, 4))
    bad[0, 0, 0] = np.nan
    with pytest.raises(ValueError):
        direction.directions(bad, np.zeros((1, 2, 4)))
