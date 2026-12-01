"""WO1.2: tiny random models in all six layouts, each under 5 million parameters."""

import json

import pytest
from safetensors.torch import load_file

from forge import tiny
from forge.intake import LAYOUTS


@pytest.mark.parametrize("kind", sorted(LAYOUTS))
def test_build_one(kind, tmp_path):
    root = tiny.build(kind, tmp_path / kind)
    assert (root / "config.json").exists()
    assert (root / "model.safetensors").exists()
    total = sum(t.numel() for t in load_file(str(root / "model.safetensors")).values())
    assert total < 5_000_000
    cfg = json.loads((root / "config.json").read_text())
    assert cfg["model_type"] == kind


def test_build_all(tmp_path):
    made = tiny.build_all(tmp_path)
    assert sorted(made) == sorted(LAYOUTS)
    for root in made.values():
        assert (root / "model.safetensors").exists()
