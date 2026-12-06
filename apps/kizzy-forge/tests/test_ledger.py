"""WO4.4: a signed ledger with base hash, license, every operation and weight hash."""

import json
import re
from pathlib import Path

import pytest

from forge import ledger, tiny


@pytest.fixture(autouse=True)
def key_in_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv(ledger.KEY_ENV, str(tmp_path / "keys" / "forge-signing.key"))


@pytest.fixture
def base(tmp_path):
    return tiny.build("llama", tmp_path / "base", vocab=320, hidden=32, layers=1,
                      heads=4, kv=2, inter=64)


def test_new_ledger_records_base_hash_and_license(base):
    led = ledger.new_ledger(base, license="apache-2.0")
    assert led["base"]["weights_sha256"] == ledger.weights_hash(base)
    assert len(led["base"]["weights_sha256"]) == 64
    assert led["base"]["license"] == "apache-2.0"
    assert led["operations"] == []
    assert led["version"] == ledger.VERSION


def test_license_falls_back_to_config_or_unspecified(base):
    assert ledger.new_ledger(base)["base"]["license"] == "unspecified"
    cfg = json.loads((Path(base) / "config.json").read_text())
    cfg["license"] = "mit"
    (Path(base) / "config.json").write_text(json.dumps(cfg))
    assert ledger.new_ledger(base)["base"]["license"] == "mit"


def test_operation_carries_name_parameters_seed_and_hash(base):
    led = ledger.new_ledger(base)
    h = ledger.weights_hash(base)
    ledger.add_operation(led, "ablate", {"strength": 0.5, "layers": [0]}, seed=7,
                         weights_sha256=h, evals={"refusal": 0.1})
    op = led["operations"][0]
    assert op["name"] == "ablate"
    assert op["parameters"] == {"strength": 0.5, "layers": [0]}
    assert op["seed"] == 7
    assert op["weights_sha256"] == h
    assert led["evals"]["refusal"] == 0.1


def test_operation_refuses_a_bad_hash(base):
    led = ledger.new_ledger(base)
    with pytest.raises(ValueError):
        ledger.add_operation(led, "ablate", {}, 0, "short")
    with pytest.raises(ValueError):
        ledger.add_operation(led, "", {}, 0, ledger.weights_hash(base))


def test_every_stamp_is_central_time(base):
    led = ledger.new_ledger(base)
    ledger.add_operation(led, "copy", {}, 0, ledger.weights_hash(base))
    stamp = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2} (CST|CDT)$")
    assert stamp.match(led["created"]), led["created"]
    assert stamp.match(led["operations"][0]["at"]), led["operations"][0]["at"]


def test_signature_covers_the_body(base):
    led = ledger.sign(ledger.new_ledger(base))
    assert led["signature"]["algorithm"] == "ed25519"
    assert ledger.verify_signature(led) is True
    led["base"]["license"] = "changed"
    assert ledger.verify_signature(led) is False


def test_write_and_read_round_trip(base):
    led = ledger.sign(ledger.new_ledger(base))
    path = ledger.write(led)
    assert path.name == ledger.LEDGER_NAME
    assert path.parent == Path(base).resolve()
    back = ledger.read(base)
    assert back["signature"] == led["signature"]
    assert ledger.verify_signature(back) is True


def test_artifact_hash_is_recorded(base, tmp_path):
    gguf = tmp_path / "tiny-f16.gguf"
    gguf.write_bytes(b"GGUF" + b"\0" * 512)
    led = ledger.new_ledger(base)
    ledger.add_artifact(led, gguf)
    assert led["artifacts"]["tiny-f16.gguf"]["sha256"] == ledger.sha256_file(gguf)
    assert led["artifacts"]["tiny-f16.gguf"]["bytes"] == 516
