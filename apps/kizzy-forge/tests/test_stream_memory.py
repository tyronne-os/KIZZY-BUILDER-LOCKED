"""WO1.4: stream_layers keeps peak memory under twice one layer's size."""

import tracemalloc

import pytest
from safetensors.torch import load_file

from forge import intake, tiny
from forge.intake import LAYOUTS


def _layer_bytes(root, layout, index):
    tensors = load_file(str(root / "model.safetensors"))
    names = set(layout.names(index).values())
    return sum(t.numel() * t.element_size() for k, t in tensors.items() if k in names)


@pytest.mark.parametrize("kind", sorted(LAYOUTS))
def test_stream_one_layer_at_a_time(kind, tmp_path):
    root = tiny.build(kind, tmp_path / kind)
    layout = LAYOUTS[kind]
    one_layer = _layer_bytes(root, layout, 0)
    tracemalloc.start()
    seen = 0
    for layer in intake.stream_layers(root):
        seen += 1
        current, peak = tracemalloc.get_traced_memory()
        assert peak < 2 * one_layer + 4 * 1024 * 1024
        assert layer
    tracemalloc.stop()
    assert seen == 2
