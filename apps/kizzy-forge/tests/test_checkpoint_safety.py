"""WO3.6: checkpoints load with weights_only and refuse files from outside the run."""

import pickle
from pathlib import Path

import pytest
import torch

from forge import config as cfg
from forge import train as tr

TINY = cfg.Config("tiny", vocab=320, hidden=32, layers=2, heads=4, kv_heads=2, inter=64, context=64)


def _run(tmp_path) -> Path:
    run = tmp_path / "run"
    tr.train(TINY, "pretrain", steps=2, out=run, batch=2, seq=32, checkpoint_every=2)
    return run


def test_checkpoint_loads_with_weights_only(tmp_path, monkeypatch):
    run = _run(tmp_path)
    seen = {}
    real = torch.serialization.load

    def spy(*args, **kwargs):
        seen.update(kwargs)
        return real(*args, **kwargs)

    monkeypatch.setattr(torch.serialization, "load", spy)
    state = tr.load_checkpoint(run / "step-000002.pt", run)
    assert seen.get("weights_only") is True
    assert state["step"] == 2


def test_file_outside_run_refused(tmp_path):
    run = _run(tmp_path)
    outside = tmp_path / "elsewhere.pt"
    torch.save({"step": 1}, outside)
    with pytest.raises(tr.UnsafePath, match="escapes root"):
        tr.load_checkpoint(outside, run)


def test_dotdot_escape_refused(tmp_path):
    run = _run(tmp_path)
    with pytest.raises(tr.UnsafePath, match="escapes root"):
        tr.load_checkpoint("../elsewhere.pt", run)


def test_missing_run_folder_refused(tmp_path):
    with pytest.raises(tr.UnsafePath, match="run folder does not exist"):
        tr.load_checkpoint("step-000001.pt", tmp_path / "nope")


def test_missing_checkpoint_refused(tmp_path):
    run = _run(tmp_path)
    with pytest.raises(tr.UnsafePath, match="no checkpoint"):
        tr.load_checkpoint("step-999999.pt", run)


def test_pickle_payload_refused(tmp_path):
    run = _run(tmp_path)
    evil = run / "evil.pt"
    evil.write_bytes(pickle.dumps({"step": 1}))
    with pytest.raises(Exception):
        tr.load_checkpoint(evil, run)


def test_symlink_out_of_run_refused(tmp_path):
    run = _run(tmp_path)
    outside = tmp_path / "outside.pt"
    torch.save({"step": 1}, outside)
    link = run / "link.pt"
    link.symlink_to(outside)
    with pytest.raises(tr.UnsafePath, match="escapes root"):
        tr.load_checkpoint(link, run)
