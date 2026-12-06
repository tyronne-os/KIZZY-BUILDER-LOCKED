"""WO2.4: Trait Dial files in llama.cpp control-vector GGUF format."""

import json

import numpy as np
import pytest

from forge import dials, intake, tiny


@pytest.fixture(scope="module")
def model(tmp_path_factory):
    root = tiny.build("llama", tmp_path_factory.mktemp("m") / "tiny")
    return intake.load(root)


@pytest.mark.parametrize("name", dials.STARTERS)
def test_starter_sets_have_32_lines_a_side(name):
    a, b = dials.starter_sets(name)
    assert len(a) == 32
    assert len(b) == 32
    assert all(line.strip() for line in a + b)
    assert set(a) != set(b)


def test_unknown_starter_is_refused():
    with pytest.raises(ValueError):
        dials.starter_sets("nope")


def test_strangers_are_the_four_named_sets():
    assert dials.STARTERS == ("warm", "kizzy_voice", "nola_speech", "brief")


def test_control_vector_round_trip(tmp_path):
    array = np.random.RandomState(0).randn(3, 8).astype(np.float32)
    path = dials.write_control_vector(array, tmp_path / "d.gguf")
    back = dials.read_control_vector(path)
    assert back.shape == array.shape
    assert np.allclose(back, array, atol=1e-6)


def test_bad_shape_is_refused(tmp_path):
    with pytest.raises(ValueError):
        dials.write_control_vector(np.zeros(8, dtype=np.float32), tmp_path / "d.gguf")


def test_make_dial_writes_gguf_and_record(model, tmp_path):
    a, b = dials.starter_sets("warm")
    target = dials.make_dial(model, a, b, "warm", out_dir="dials_out")
    assert target.exists()
    assert target.name == "warm.gguf"
    back = dials.read_control_vector(target)
    assert back.shape == (model.n_layers, model.hidden)
    norms = np.linalg.norm(back, axis=1)
    assert np.allclose(norms, 1.0, atol=1e-5)
    record = json.loads((target.parent / "warm.dial.json").read_text())
    assert record["name"] == "warm"
    assert record["base"] == str(model.path.resolve())
    assert record["a_lines"] == 32 and record["b_lines"] == 32
    assert "--control-vector-scaled" in record["load"]
    assert record["at"].endswith("CST") or record["at"].endswith("CDT")


def test_make_dial_refuses_bad_output_path(model):
    a, b = dials.starter_sets("brief")
    with pytest.raises(ValueError):
        dials.make_dial(model, a, b, "brief", out_dir="../../escape")


def test_empty_set_is_refused(model):
    with pytest.raises(ValueError):
        dials.make_dial(model, [], ["x"], "empty")
