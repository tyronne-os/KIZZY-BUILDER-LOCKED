"""WO4.3: shelf registration only posts with --shelf, only to 127.0.0.1:8099."""

import io
import json
import urllib.request

import pytest

from forge import shelf


@pytest.fixture
def gguf(tmp_path):
    f = tmp_path / "tiny-f16.gguf"
    f.write_bytes(b"GGUF" + b"\0" * 2048)
    return f


def test_dry_run_makes_no_request(gguf, monkeypatch):
    calls = []
    monkeypatch.setattr(urllib.request, "urlopen",
                        lambda *a, **k: calls.append(a) or pytest.fail("request made"))
    res = shelf.register(gguf, slot=3)
    assert res["posted"] is False
    assert "--shelf" in res["reason"]
    assert res["payload"]["model"] == str(gguf.resolve())
    assert calls == []


def test_no_server_means_no_post(gguf, monkeypatch):
    monkeypatch.setattr(shelf, "server_answers", lambda timeout=0: False)
    res = shelf.register(gguf, slot=3, shelf=True)
    assert res["posted"] is False
    assert "no server" in res["reason"]
    assert res["payload"]["provider"] == "local"


def test_posts_to_the_library_slot(gguf, monkeypatch):
    seen = {}

    class Reply(io.BytesIO):
        status = 200

    def fake_urlopen(req, timeout=None):
        seen["url"] = req.full_url
        seen["method"] = req.get_method()
        seen["body"] = json.loads(req.data.decode())
        return Reply(json.dumps({"ok": True, "slot": 3}).encode())

    monkeypatch.setattr(shelf, "server_answers", lambda timeout=0: True)
    monkeypatch.setattr(urllib.request, "urlopen", fake_urlopen)
    res = shelf.register(gguf, slot=3, shelf=True)
    assert res["posted"] is True
    assert seen["url"] == "http://127.0.0.1:8099/api/library/3"
    assert seen["method"] == "POST"
    assert seen["body"]["model"] == str(gguf.resolve())
    assert res["reply"] == {"ok": True, "slot": 3}


def test_base_is_loopback_only():
    assert shelf.BASE == "http://127.0.0.1:8099"
    assert shelf.HOST == "127.0.0.1"


def test_slot_and_file_are_checked(gguf, tmp_path):
    with pytest.raises(ValueError):
        shelf.payload(gguf, slot=0)
    with pytest.raises(ValueError):
        shelf.payload(gguf, slot=101)
    with pytest.raises(FileNotFoundError):
        shelf.payload(tmp_path / "missing.gguf", slot=1)


def test_cli_prints_payload_without_shelf(gguf, capsys):
    rc = shelf.main([str(gguf), "--slot", "2"])
    out = capsys.readouterr().out
    assert rc == 0
    assert "not posted" in out
    assert "\"slot\": 2" in out
