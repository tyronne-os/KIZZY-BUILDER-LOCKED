"""WO3.3: one trainer for every size; each stage lowers its loss; resume continues."""

import json
from pathlib import Path

import pytest
import torch

from forge import config as cfg
from forge import train as tr

TINY = cfg.Config("tiny", vocab=320, hidden=32, layers=2, heads=4, kv_heads=2, inter=64, context=64)


def test_pretrain_lowers_loss(tmp_path):
    out = tr.train(TINY, "pretrain", steps=12, out=tmp_path / "pre", batch=2, seq=32, lr=3e-3)
    losses = out["losses"]
    assert len(losses) == 12
    assert losses[-1] < losses[0], losses


def test_sft_lowers_loss(tmp_path):
    out = tr.train(TINY, "sft", steps=12, out=tmp_path / "sft", batch=2, seq=48, lr=3e-3)
    assert out["losses"][-1] < out["losses"][0], out["losses"]


def test_dpo_lowers_loss(tmp_path):
    out = tr.train(TINY, "dpo", steps=12, out=tmp_path / "dpo", batch=2, seq=48, lr=3e-3)
    assert out["losses"][-1] < out["losses"][0], out["losses"]


def test_resume_continues_the_same_run(tmp_path):
    run = tmp_path / "run"
    first = tr.train(TINY, "pretrain", steps=6, out=run, batch=2, seq=32, checkpoint_every=3)
    second = tr.train(TINY, "pretrain", steps=12, out=run, batch=2, seq=32, resume=True, checkpoint_every=3)
    assert len(first["losses"]) == 6
    assert len(second["losses"]) == 12
    assert second["losses"][:6] == first["losses"]
    assert (run / "step-000012.pt").exists()


def test_resume_without_checkpoint_refused(tmp_path):
    with pytest.raises(tr.UnsafePath, match="nothing to resume"):
        tr.train(TINY, "pretrain", steps=2, out=tmp_path / "empty", resume=True)


def test_checkpoint_holds_optimizer_and_step(tmp_path):
    run = tmp_path / "ck"
    tr.train(TINY, "pretrain", steps=3, out=run, batch=2, seq=32, checkpoint_every=3)
    state = tr.load_checkpoint(run / "step-000003.pt", run)
    assert state["step"] == 3
    assert "optimizer" in state and state["optimizer"]["state"]
    assert state["config"]["hidden"] == 32


def test_unknown_stage_refused(tmp_path):
    with pytest.raises(ValueError, match="unknown stage"):
        tr.train(TINY, "rlhf", steps=1, out=tmp_path / "x")


def test_gpu_needs_tj(monkeypatch):
    monkeypatch.delenv("FORGE_GPU_APPROVED", raising=False)
    with pytest.raises(SystemExit, match="needs TJ's approval"):
        tr.pick_device("cuda")


def test_cpu_always_allowed():
    assert tr.pick_device("cpu").type == "cpu"


def test_cli_runs(tmp_path, capsys):
    code = tr.main(["--preset", "1m", "--steps", "2", "--out", str(tmp_path / "cli"),
                    "--batch", "2", "--seq", "32"])
    assert code == 0
    printed = json.loads(capsys.readouterr().out)
    assert printed["steps"] == 2
    assert Path(printed["run"]).is_dir()
