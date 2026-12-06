"""Ledger: a signed record of where a forged model came from, and replay of it.

WO4.4 to WO4.6. Every run writes forge.ledger.json beside the model: the base
weights hash and license, each operation with its parameters, seed and the hash
of the weights after it, eval scores, and Central time. The whole record is
signed with ed25519 using a key in ~/.config/kizzy/forge-signing.key, created on
first use with mode 600, never printed and never inside the repository.

``verify`` checks a file's hash and the signature; ``replay`` rebuilds the model
from the base in a temp folder and compares the final weights hash.
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import tempfile
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

LEDGER_NAME = "forge.ledger.json"
KEY_ENV = "KIZZY_FORGE_KEY"
DEFAULT_KEY = Path.home() / ".config" / "kizzy" / "forge-signing.key"
CENTRAL = ZoneInfo("America/Chicago")
VERSION = 1


# ── time and hashes ────────────────────────────────────────────────────

def central_time(when: datetime | None = None) -> str:
    """Date and Central time, the stamp every entry carries."""
    t = when or datetime.now(CENTRAL)
    return t.astimezone(CENTRAL).strftime("%Y-%m-%d %H:%M %Z")


def sha256_file(path: str | Path) -> str:
    """Hash of a file's bytes, read in chunks so big GGUFs are fine."""
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def weights_hash(model_dir: str | Path) -> str:
    """Hash of model.safetensors: the weights themselves, not the folder."""
    p = Path(model_dir) / "model.safetensors"
    if not p.is_file():
        raise FileNotFoundError(f"no model.safetensors in {model_dir}")
    return sha256_file(p)


# ── the signing key ────────────────────────────────────────────────────

def key_path() -> Path:
    """Where the key lives: $KIZZY_FORGE_KEY, else ~/.config/kizzy/forge-signing.key."""
    env = os.environ.get(KEY_ENV)
    return Path(env).expanduser() if env else DEFAULT_KEY


def _repo_root() -> Path | None:
    for parent in Path(__file__).resolve().parents:
        if (parent / ".git").exists():
            return parent
    return None


def _inside_repo(path: Path) -> bool:
    root = _repo_root()
    if root is None:
        return False
    target = path.expanduser().resolve()
    return target == root or root in target.parents


def load_key(path: str | Path | None = None):
    """The ed25519 private key; created on first use with mode 600.

    Refuses a key inside the repository and a key other users can read. The key
    bytes are never printed and never returned as text.
    """
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

    p = Path(path).expanduser() if path else key_path()
    if _inside_repo(p):
        raise ValueError(f"signing key must live outside the repository: {p}")
    if p.exists():
        mode = p.stat().st_mode & 0o777
        if mode & 0o077:
            raise PermissionError(
                f"signing key is readable by others (mode {mode:o}): {p}")
        return Ed25519PrivateKey.from_private_bytes(p.read_bytes())
    p.parent.mkdir(parents=True, exist_ok=True)
    os.chmod(p.parent, 0o700)
    key = Ed25519PrivateKey.generate()
    raw = key.private_bytes(serialization.Encoding.Raw,
                            serialization.PrivateFormat.Raw,
                            serialization.NoEncryption())
    fd = os.open(p, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(raw)
    os.chmod(p, 0o600)
    return key


def public_key_hex(key) -> str:
    from cryptography.hazmat.primitives import serialization
    return key.public_key().public_bytes(
        serialization.Encoding.Raw, serialization.PublicFormat.Raw).hex()


# ── signing and checking ───────────────────────────────────────────────

def canonical(ledger: dict) -> bytes:
    """The bytes that get signed: everything but the signature, sorted."""
    body = {k: v for k, v in ledger.items() if k != "signature"}
    return json.dumps(body, sort_keys=True, separators=(",", ":")).encode("utf-8")


def sign(ledger: dict, key=None) -> dict:
    """Return a copy of the ledger with its ed25519 signature filled in."""
    k = key if key is not None else load_key()
    out = {kk: vv for kk, vv in ledger.items() if kk != "signature"}
    out["signature"] = {
        "algorithm": "ed25519",
        "public_key": public_key_hex(k),
        "value": k.sign(canonical(out)).hex(),
    }
    return out


def verify_signature(ledger: dict) -> bool:
    """True only when the signature matches the body and the embedded key."""
    from cryptography.exceptions import InvalidSignature
    from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

    sig = ledger.get("signature") or {}
    if sig.get("algorithm") != "ed25519" or not sig.get("value") or not sig.get("public_key"):
        return False
    try:
        pub = Ed25519PublicKey.from_public_bytes(bytes.fromhex(sig["public_key"]))
        pub.verify(bytes.fromhex(sig["value"]), canonical(ledger))
        return True
    except (InvalidSignature, ValueError):
        return False


# ── building a ledger ──────────────────────────────────────────────────

def new_ledger(base_dir: str | Path, license: str | None = None,
               note: str = "") -> dict:
    """Start a ledger for a base model folder: its weights hash and license."""
    base = Path(base_dir).resolve()
    cfg: dict = {}
    cfg_path = base / "config.json"
    if cfg_path.is_file():
        try:
            cfg = json.loads(cfg_path.read_text())
        except ValueError:
            cfg = {}
    return {
        "version": VERSION,
        "created": central_time(),
        "note": note,
        "base": {
            "path": str(base),
            "weights_sha256": weights_hash(base),
            "license": license or cfg.get("license") or "unspecified",
        },
        "operations": [],
        "evals": {},
        "artifacts": {},
        "signature": None,
    }


def add_operation(ledger: dict, name: str, parameters: dict, seed: int,
                  weights_sha256: str, evals: dict | None = None) -> dict:
    """Record one operation and the hash of the weights it produced."""
    if not name:
        raise ValueError("an operation needs a name")
    if not weights_sha256 or len(weights_sha256) != 64:
        raise ValueError(f"weights hash must be 64 hex characters, not {weights_sha256!r}")
    ledger.setdefault("operations", []).append({
        "name": name,
        "parameters": parameters,
        "seed": int(seed),
        "weights_sha256": weights_sha256,
        "at": central_time(),
    })
    if evals:
        ledger.setdefault("evals", {}).update(evals)
    return ledger


def add_artifact(ledger: dict, path: str | Path) -> dict:
    """Record a shipped file (a GGUF) and its hash so verify can catch a change."""
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"no such file: {p}")
    ledger.setdefault("artifacts", {})[p.name] = {
        "sha256": sha256_file(p), "bytes": p.stat().st_size}
    return ledger


def write(ledger: dict, path: str | Path | None = None) -> Path:
    """Write the ledger as JSON; default is forge.ledger.json in the base folder."""
    out = Path(path) if path else Path(ledger["base"]["path"]) / LEDGER_NAME
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(ledger, indent=2) + "\n")
    return out


def read(path: str | Path) -> dict:
    """Read a ledger from a file or from a model folder holding one."""
    p = Path(path)
    if p.is_dir():
        p = p / LEDGER_NAME
    if not p.is_file():
        raise FileNotFoundError(f"no ledger at {p}")
    return json.loads(p.read_text())


# ── verify ─────────────────────────────────────────────────────────────

def verify_file(path: str | Path, ledger: dict) -> dict:
    """Check one shipped file against the ledger and check the signature."""
    p = Path(path)
    if not p.is_file():
        raise FileNotFoundError(f"no such file: {p}")
    got = sha256_file(p)
    recorded = (ledger.get("artifacts") or {}).get(p.name, {}).get("sha256")
    signed = verify_signature(ledger)
    matches = recorded is not None and recorded == got
    return {"file": str(p), "sha256": got, "recorded": recorded,
            "matches": matches, "signature": signed,
            "ok": bool(matches and signed)}


def verify_model(model_dir: str | Path, ledger: dict) -> dict:
    """Check a model folder's weights against the last hash the ledger records."""
    root = Path(model_dir)
    got = weights_hash(root)
    ops = ledger.get("operations") or []
    expected = ops[-1]["weights_sha256"] if ops else ledger["base"]["weights_sha256"]
    signed = verify_signature(ledger)
    matches = got == expected
    return {"model": str(root), "weights_sha256": got, "recorded": expected,
            "matches": matches, "signature": signed,
            "ok": bool(matches and signed)}


# ── replay ─────────────────────────────────────────────────────────────

def _copy_model(src: Path, dst: Path) -> Path:
    dst.mkdir(parents=True, exist_ok=True)
    for f in src.iterdir():
        if f.is_file() and f.suffix in (".json", ".safetensors"):
            shutil.copy2(f, dst / f.name)
    return dst


def replay(ledger: dict, base_dir: str | Path | None = None) -> dict:
    """Rebuild the model from its base in a temp folder and compare the hashes.

    The base folder is never written to. Each operation runs in order; the final
    weights hash must equal the last one the ledger records.
    """
    from . import ablate, intake

    base = Path(base_dir or ledger["base"]["path"]).resolve()
    base_hash = weights_hash(base)
    if base_hash != ledger["base"]["weights_sha256"]:
        raise ValueError(
            f"base weights changed since the ledger was written: {base}")
    tmp = Path(tempfile.mkdtemp(prefix="forge-replay-"))
    current = _copy_model(base, tmp / "base")
    steps = []
    for i, op in enumerate(ledger.get("operations") or []):
        name = op["name"]
        params = op.get("parameters") or {}
        if name == "ablate":
            model = intake.load(current)
            current = ablate.orthogonalize(
                model, params["direction"], layers=params.get("layers"),
                strength=float(params.get("strength", 1.0)),
                out_dir=f"step{i}")
        elif name == "copy":
            current = _copy_model(current, current / f"step{i}")
        elif name == "breed":
            from . import breed as breed_mod

            parents = []
            for parent in params["parents"]:
                folder = Path(parent["path"]).resolve()
                if weights_hash(folder) != parent["weights_sha256"]:
                    raise ValueError(
                        f"parent weights changed since the ledger was written: {folder}")
                parents.append(folder)
            recipe = {"method": params["method"], "weights": params["weights"],
                      "global": params.get("global"), "trim": params.get("trim", 0.2)}
            current = breed_mod.write_tensors(
                breed_mod.load_parents(parents), recipe, current / f"step{i}")
        else:
            raise ValueError(f"replay does not know the operation {name!r}")
        got = weights_hash(current)
        steps.append({"name": name, "weights_sha256": got,
                      "matches": got == op["weights_sha256"]})
    final = weights_hash(current)
    ops = ledger.get("operations") or []
    expected = ops[-1]["weights_sha256"] if ops else ledger["base"]["weights_sha256"]
    return {"ok": bool(final == expected and all(s["matches"] for s in steps)),
            "final": final, "expected": expected, "steps": steps,
            "rebuilt_at": str(current)}
