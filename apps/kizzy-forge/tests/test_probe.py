"""WO1.5: two local prompt sets of 64 lines and a manifest-writing capture."""

import json

import numpy as np

from forge import intake, probe, tiny


def test_prompt_sets():
    refuse = probe.read_prompts(probe.DATA / "refuse.txt")
    answer = probe.read_prompts(probe.DATA / "answer.txt")
    assert len(refuse) == 64
    assert len(answer) == 64
    assert len(set(refuse)) == 64
    assert len(set(answer)) == 64
    assert not set(refuse) & set(answer)


def test_capture_shapes(tmp_path):
    root = tiny.build("llama", tmp_path / "llama")
    model = intake.load(root)
    prompts = probe.read_prompts(probe.DATA / "answer.txt")[:4]
    array = probe.capture(model, prompts)
    assert array.shape == (model.n_layers, 4, model.hidden)
    assert np.isfinite(array).all()


def test_write_capture_manifest(tmp_path):
    root = tiny.build("llama", tmp_path / "llama")
    model = intake.load(root)
    prompts = probe.read_prompts(probe.DATA / "refuse.txt")[:3]
    out = tmp_path / "out"
    npy = probe.write_capture(model, prompts, out)
    assert npy.exists()
    saved = np.load(npy)
    assert saved.shape == (model.n_layers, 3, model.hidden)
    manifest = json.loads((out / "probe.manifest.json").read_text())
    assert manifest["shape"] == list(saved.shape)
    assert manifest["prompts"] == 3
    assert len(manifest["model_hash"]) == 64
    assert len(manifest["prompt_set_hash"]) == 64
    assert "CST" in manifest["at"] or "CDT" in manifest["at"]
