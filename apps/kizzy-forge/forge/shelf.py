"""Put a forged model on the Kizzy shelf (the model library at 127.0.0.1:8099).

Nothing leaves this computer and nothing is posted unless the caller asks for it
with --shelf. Without that flag, or when the server is not answering, the payload
is printed and no request is made.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

HOST = "127.0.0.1"
PORT = 8099
BASE = f"http://{HOST}:{PORT}"
TIMEOUT = 2.0


def payload(gguf: str | Path, slot: int, persona: str | None = None,
            notes: str = "") -> dict:
    """The body the library expects for POST /api/library/<slot>."""
    path = Path(gguf)
    if not path.is_file():
        raise FileNotFoundError(f"no such GGUF: {path}")
    if not 1 <= int(slot) <= 100:
        raise ValueError(f"slot must be 1-100, not {slot}")
    return {
        "model": str(path.resolve()),
        "provider": "local",
        "persona": persona or path.stem,
        "notes": notes or f"forged GGUF, {path.stat().st_size} bytes",
    }


def _loopback(url: str) -> str:
    """Only plain http to Kizzy on 127.0.0.1:8099 is ever opened: no file:, no other host.
    (bandit B310, first wall audit 2026-12-01 23:20 CST)"""
    if not url.startswith(f"{BASE}/"):
        raise ValueError(f"refusing to open {url!r}: only {BASE} is allowed")
    return url


def server_answers(timeout: float = TIMEOUT) -> bool:
    """True only when the Kizzy server replies to a plain GET on the library."""
    try:
        url = _loopback(f"{BASE}/api/library")
        # B310 reviewed: _loopback lets through only plain http to 127.0.0.1:8099.
        with urllib.request.urlopen(url, timeout=timeout) as r:  # nosec B310
            return 200 <= r.status < 300
    except (urllib.error.URLError, OSError, ValueError):
        return False


def register(gguf: str | Path, slot: int, *, shelf: bool = False,
             persona: str | None = None, notes: str = "",
             timeout: float = TIMEOUT) -> dict:
    """Post the model to the shelf when asked and the server is up.

    Returns {"posted": bool, "slot": int, "payload": dict, "reply": dict|None,
    "reason": str}. Never raises for a missing server; it reports instead.
    """
    body = payload(gguf, slot, persona=persona, notes=notes)
    out = {"posted": False, "slot": int(slot), "payload": body, "reply": None,
           "reason": ""}
    if not shelf:
        out["reason"] = "dry run: pass --shelf to post"
        return out
    if not server_answers(timeout=timeout):
        out["reason"] = f"no server answering at {BASE}"
        return out
    req = urllib.request.Request(
        _loopback(f"{BASE}/api/library/{int(slot)}"),
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        # B310 reviewed: req was built through _loopback.
        with urllib.request.urlopen(req, timeout=timeout) as r:  # nosec B310
            out["reply"] = json.loads(r.read().decode("utf-8") or "{}")
            out["posted"] = 200 <= r.status < 300
            out["reason"] = "posted" if out["posted"] else f"server said {r.status}"
    except (urllib.error.URLError, OSError, ValueError) as e:
        out["reason"] = f"post failed: {e}"
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="forge shelf",
                                 description="Put a forged GGUF on the Kizzy shelf")
    ap.add_argument("gguf")
    ap.add_argument("--slot", type=int, required=True)
    ap.add_argument("--shelf", action="store_true",
                    help="actually post to 127.0.0.1:8099")
    ap.add_argument("--persona", default=None)
    ap.add_argument("--notes", default="")
    a = ap.parse_args(argv)
    res = register(a.gguf, a.slot, shelf=a.shelf, persona=a.persona, notes=a.notes)
    if res["posted"]:
        print(f"posted to slot {res['slot']}: {res['reply']}")
    else:
        print(f"not posted ({res['reason']}); would send:")
        print(json.dumps({"slot": res["slot"], **res["payload"]}, indent=2))
    return 0 if res["posted"] or not a.shelf else 1


if __name__ == "__main__":
    sys.exit(main())
