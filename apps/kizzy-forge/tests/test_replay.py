"""WO4.6: replay rebuilds the model from its base and the hashes match."""

from pathlib import Path

import pytest

from forge import ablate, intake, ledger, tiny


@pytest.fixture(autouse=True)
def key_in_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv(ledger.KEY_ENV, str(tmp_path / "keys" / "forge-signing.key"))


@pytest.fixture
def ablated(tmp_path):
    base = tiny.build("llama", tmp_path / "base", vocab=320, hidden=32, layers=2,
                      heads=4, kv=2, inter=64)
    model = intake.load(base)
    direction = [0.0] * model.hidden
    direction[0] = 1.0
    out = ablate.orthogonalize(model, direction, layers=[0, 1], strength=0.5,
                               out_dir="ablated")
    led = ledger.new_ledger(base, license="apache-2.0")
    ledger.add_operation(led, "ablate",
                         {"direction": direction, "layers": [0, 1], "strength": 0.5},
                         seed=0, weights_sha256=ledger.weights_hash(out))
    led = ledger.sign(led)
    ledger.write(led)
    return base, out, led


def test_replay_reproduces_the_same_weights(ablated):
    base, out, led = ablated
    res = ledger.replay(ledger.read(base))
    assert res["ok"] is True
    assert res["final"] == ledger.weights_hash(out)
    assert res["steps"][0]["matches"] is True


def test_replay_never_writes_to_the_base(ablated):
    base, out, led = ablated
    before = ledger.weights_hash(base)
    ledger.replay(ledger.read(base))
    assert ledger.weights_hash(base) == before
    assert not (Path(base) / "step0").exists()


def test_replay_refuses_a_changed_base(ablated):
    base, out, led = ablated
    p = Path(base) / "model.safetensors"
    p.write_bytes(p.read_bytes() + b"\0")
    with pytest.raises(ValueError, match="base weights changed"):
        ledger.replay(ledger.read(base))


def test_replay_reports_a_mismatch(ablated):
    base, out, led = ablated
    on_disk = ledger.read(base)
    on_disk["operations"][0]["weights_sha256"] = "0" * 64
    res = ledger.replay(on_disk)
    assert res["ok"] is False
    assert res["steps"][0]["matches"] is False


def test_replay_refuses_an_unknown_operation(ablated):
    base, out, led = ablated
    on_disk = ledger.read(base)
    on_disk["operations"][0]["name"] = "mystery"
    with pytest.raises(ValueError, match="does not know"):
        ledger.replay(on_disk)
