"""WO2.2: orthogonalization removes the direction and leaves the base untouched."""

import hashlib
import json

import numpy as np
import torch

from forge import ablate, intake, tiny


def _hash_folder(root):
    digest = hashlib.sha256()
    for path in sorted(root.iterdir()):
        if path.is_file():
            digest.update(path.name.encode())
            digest.update(path.read_bytes())
    return digest.hexdigest()


def test_single_matrix_projection():
    torch.manual_seed(0)
    w = torch.randn(16, 8)
    d = torch.randn(16, dtype=torch.float64)
    d = d / d.norm()
    out = ablate.project_out(w, d, 1.0)
    proj = (d @ out.to(torch.float64)).abs().max().item()
    assert proj < 1e-4
    assert (w - out).abs().max().item() > 0


def test_strength_zero_changes_nothing():
    torch.manual_seed(1)
    w = torch.randn(8, 4)
    d = torch.randn(8)
    out = ablate.project_out(w, d, 0.0)
    assert torch.allclose(w, out, atol=1e-6)


def test_model_ablation_writes_new_folder(tmp_path):
    root = tiny.build("llama", tmp_path / "base")
    before = _hash_folder(root)
    model = intake.load(root)
    d = np.random.default_rng(0).normal(size=model.hidden).astype(np.float32)
    d /= np.linalg.norm(d)
    out = ablate.orthogonalize(model, d, layers=[0], strength=1.0, out_dir="out")
    assert out != root
    assert _hash_folder(root) == before
    assert (out / "model.safetensors").exists()
    record = json.loads((out / "ablation.json").read_text())
    assert record["layers"] == [0]
    assert record["strength"] == 1.0
    fresh = intake.load(out)
    names = intake.layer_map(fresh)
    vec = torch.tensor(d, dtype=torch.float64)
    for name in (names["attn_out"][0], names["mlp_down"][0]):
        assert (vec @ fresh.t[name].to(torch.float64)).abs().max().item() < 1e-4
    for name in (names["attn_out"][1], names["mlp_down"][1]):
        assert torch.allclose(fresh.t[name], model.t[name])


def test_refuses_to_overwrite_base(tmp_path):
    root = tiny.build("llama", tmp_path / "base")
    model = intake.load(root)
    d = np.ones(model.hidden, dtype=np.float32)
    d /= np.linalg.norm(d)
    try:
        ablate.orthogonalize(model, d, layers=[0], strength=1.0, out_dir=".")
    except Exception as err:
        assert "base" in str(err) or "escapes" in str(err)
    else:
        raise AssertionError("overwriting the base was allowed")
