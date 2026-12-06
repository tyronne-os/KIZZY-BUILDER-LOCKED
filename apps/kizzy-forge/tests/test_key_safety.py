"""WO4.6: the signing key is mode 600, never printed, never inside the repository."""

import os
import stat
from pathlib import Path

import pytest

from forge import ledger, tiny


@pytest.fixture(autouse=True)
def key_in_tmp(tmp_path, monkeypatch):
    monkeypatch.setenv(ledger.KEY_ENV, str(tmp_path / "keys" / "forge-signing.key"))


def test_key_is_created_with_mode_600():
    key = ledger.load_key()
    p = Path(os.environ[ledger.KEY_ENV])
    assert p.is_file()
    assert stat.S_IMODE(p.stat().st_mode) == 0o600
    assert stat.S_IMODE(p.parent.stat().st_mode) == 0o700
    assert len(p.read_bytes()) == 32
    assert key is not None


def test_key_is_reused_not_replaced():
    ledger.load_key()
    p = Path(os.environ[ledger.KEY_ENV])
    first = p.read_bytes()
    ledger.load_key()
    assert p.read_bytes() == first


def test_key_bytes_never_appear_in_a_ledger(tmp_path):
    base = tiny.build("llama", tmp_path / "base", vocab=320, hidden=32, layers=1,
                      heads=4, kv=2, inter=64)
    led = ledger.sign(ledger.new_ledger(base))
    text = (Path(base) / ledger.LEDGER_NAME)
    ledger.write(led)
    body = text.read_text()
    raw = Path(os.environ[ledger.KEY_ENV]).read_bytes()
    assert raw.hex() not in body
    assert raw.hex()[:16] not in body
    assert led["signature"]["public_key"] != raw.hex()


def test_key_inside_the_repository_is_refused(tmp_path):
    repo = ledger._repo_root()
    if repo is None:
        pytest.skip("not inside a git checkout")
    with pytest.raises(ValueError, match="outside the repository"):
        ledger.load_key(repo / "forge-signing.key")


def test_a_world_readable_key_is_refused(tmp_path):
    p = tmp_path / "loose.key"
    p.write_bytes(b"\0" * 32)
    os.chmod(p, 0o644)
    with pytest.raises(PermissionError, match="readable by others"):
        ledger.load_key(p)


def test_default_key_lives_under_the_home_config_folder(monkeypatch):
    monkeypatch.delenv(ledger.KEY_ENV, raising=False)
    p = ledger.key_path()
    assert p == Path.home() / ".config" / "kizzy" / "forge-signing.key"
    assert not ledger._inside_repo(p)
