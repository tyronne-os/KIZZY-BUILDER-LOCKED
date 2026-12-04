"""PRIMA_DONNA — the part of the build that no challenger may touch.

The duel compares machinery: pipeline and command line. It never compares subjects.
So the star identity is pinned to a hash, both corners must declare that hash, and the
runner refuses a mismatch before a single case runs.

Change the identity on purpose and every config must be re-blessed; that is the point.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SPEC_FILE = HERE / "identity" / "prima_donna.json"


def load() -> dict:
    return json.loads(SPEC_FILE.read_text())


def hash_of(spec: dict) -> str:
    blob = json.dumps(spec, sort_keys=True, separators=(",", ":")).encode()
    return "sha256:" + hashlib.sha256(blob).hexdigest()


def identity_hash() -> str:
    return hash_of(load())


def check(config: dict, require: bool = True) -> tuple[bool, str]:
    """Return (ok, message). A config that names a different star is refused."""
    declared = (config or {}).get("prima_donna")
    current = identity_hash()
    if not declared:
        if require:
            return False, ("config does not declare prima_donna: the duel refuses an unnamed subject")
        return True, "no identity declared (allowed for a plain test)"
    if declared != current:
        return False, (f"prima_donna mismatch: config says {declared[:19]}…, the pinned identity is "
                       f"{current[:19]}…. The star is immutable; re-bless configs only with TJ's word.")
    return True, "prima_donna matches the pinned identity"


def summary() -> str:
    spec = load()
    lines = [f"PRIMA_DONNA  {identity_hash()}"]
    for k, v in spec.get("fields", {}).items():
        lines.append(f"  {k:<10} {v}")
    lines.append(f"  rule       {spec.get('rule', '')}")
    return "\n".join(lines)
