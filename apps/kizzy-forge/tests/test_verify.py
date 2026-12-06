"""WO4.5: verify catches a changed file and a broken signature."""

import json
from pathlib import Path

import pytest

from forge import ledger, tiny


@pytest.fixture(autouse=True)
def key_in_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv(ledger.KEY_ENV, str(tmp_path / "keys" / "forge-signing.key"))


@pytest.fixture
def signed(tmp_path):
    base = tiny.build("llama", tmp_path / "base", vocab=320, hidden=32, layers=1,
                      heads=4, kv=2, inter=64)
    gguf = tmp_path / "tiny-f16.gguf"
    gguf.write_bytes(b"GGUF" + b"\0" * 512)
    led = ledger.new_ledger(base, license="apache-2.0")
    ledger.add_artifact(led, gguf)
    led = ledger.sign(led)
    ledger.write(led)
    return base, gguf, led


def test_untouched_file_verifies(signed):
    base, gguf, led = signed
    res = ledger.verify_file(gguf, ledger.read(base))
    assert res["ok"] is True
    assert res["matches"] is True
    assert res["signature"] is True


def test_changed_file_is_caught(signed):
    base, gguf, led = signed
    gguf.write_bytes(b"GGUF" + b"\1" * 512)
    res = ledger.verify_file(gguf, ledger.read(base))
    assert res["ok"] is False
    assert res["matches"] is False
    assert res["recorded"] != res["sha256"]


def test_edited_ledger_breaks_the_signature(signed):
    base, gguf, led = signed
    on_disk = json.loads((Path(base) / ledger.LEDGER_NAME).read_text())
    on_disk["base"]["license"] = "someone-else"
    res = ledger.verify_file(gguf, on_disk)
    assert res["signature"] is False
    assert res["ok"] is False


def test_unknown_file_is_not_ok(signed, tmp_path):
    base, gguf, led = signed
    other = tmp_path / "other.gguf"
    other.write_bytes(b"GGUF" + b"\0" * 512)
    res = ledger.verify_file(other, ledger.read(base))
    assert res["recorded"] is None
    assert res["ok"] is False


def test_model_folder_verifies_against_last_hash(signed):
    base, gguf, led = signed
    res = ledger.verify_model(base, ledger.read(base))
    assert res["ok"] is True
    assert res["weights_sha256"] == ledger.weights_hash(base)


def test_model_folder_change_is_caught(signed):
    base, gguf, led = signed
    p = Path(base) / "model.safetensors"
    p.write_bytes(p.read_bytes() + b"\0")
    res = ledger.verify_model(base, ledger.read(base))
    assert res["ok"] is False
    assert res["matches"] is False
