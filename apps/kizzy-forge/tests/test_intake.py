"""WO1.3: load and layer_map for all six layouts on CPU."""

import pytest
import torch

from forge import intake, tiny
from forge.intake import LAYOUTS


@pytest.mark.parametrize("kind", sorted(LAYOUTS))
def test_load_and_map(kind, tmp_path):
    root = tiny.build(kind, tmp_path / kind)
    model = intake.load(root)
    assert model.n_layers == 2
    assert model.hidden == 32
    assert model.layout.name == kind
    names = intake.layer_map(model)
    assert set(names) == {"residual", "attn_out", "mlp_down"}
    for key in names:
        assert len(names[key]) == model.n_layers
        for tensor_name in names[key]:
            assert tensor_name in model.t


def test_forward_shapes(tmp_path):
    root = tiny.build("llama", tmp_path / "llama")
    model = intake.load(root)
    ids = torch.tensor([[1, 2, 3]], dtype=torch.long)
    logits = model.forward(ids)
    assert logits.shape == (1, 3, 64)
    logits, residuals = model.forward(ids, capture=True)
    assert residuals.shape == (model.n_layers, model.hidden)


def test_detect_layout(tmp_path):
    for kind in LAYOUTS:
        root = tiny.build(kind, tmp_path / kind)
        assert intake.detect_layout(root) == kind
