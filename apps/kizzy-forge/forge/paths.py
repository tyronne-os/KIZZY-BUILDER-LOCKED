"""Output paths: user arguments may only write inside the folder they were given."""

from __future__ import annotations

from pathlib import Path


class UnsafePath(ValueError):
    """Raised when an output path would escape its allowed root."""



def resolve_inside(root: str | Path, out: str | Path) -> Path:
    """Resolve out and prove it is strictly inside root.

    Refuses ``..`` escapes, absolute paths elsewhere, symlinks that leave the
    root, and the root itself (a run never overwrites its own base).
    """
    base = Path(root).resolve()
    if not base.is_dir():
        raise UnsafePath(f"base is not a directory: {base}")
    target = (base / out).resolve() if not Path(out).is_absolute() else Path(out).resolve()
    if target == base:
        raise UnsafePath("output must not be the base folder")
    if base not in target.parents:
        raise UnsafePath(f"output escapes root: {target}")
    return target


def prepare_inside(root: str | Path, out: str | Path) -> Path:
    """resolve_inside, then create the folder and refuse to reuse a base model."""
    target = resolve_inside(root, out)
    if (target / "model.safetensors").exists():
        raise UnsafePath(f"output already holds a model: {target}")
    target.mkdir(parents=True, exist_ok=True)
    return target
