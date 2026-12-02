"""Dials: save a contrast direction as a llama.cpp control vector (GGUF)."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from . import direction, intake, probe
from .paths import resolve_inside

DATA = Path(__file__).resolve().parent / "data" / "dials"
STARTERS = ("warm", "kizzy_voice", "nola_speech", "brief")


def starter_sets(name: str) -> tuple[list[str], list[str]]:
    """The a and b prompt lines of a starter contrast set."""
    if name not in STARTERS:
        raise ValueError(f"unknown starter set: {name}")
    a = probe.read_prompts(DATA / f"{name}.a.txt")
    b = probe.read_prompts(DATA / f"{name}.b.txt")
    if len(a) != len(b):
        raise ValueError(f"{name}: sides differ, {len(a)} vs {len(b)}")
    return a, b


def write_control_vector(dirs: np.ndarray, path: str | Path) -> Path:
    """Write array[layers, hidden] as a GGUF holding one f32 tensor named direction."""
    import gguf

    array = np.asarray(dirs, dtype=np.float32)
    if array.ndim != 2:
        raise ValueError("direction must be array[layers, hidden]")
    out = Path(path)
    out.parent.mkdir(parents=True, exist_ok=True)
    writer = gguf.GGUFWriter(str(out), "control_vector")
    writer.add_name(out.stem)
    writer.add_tensor("direction", np.ascontiguousarray(array.T))
    # gguf 0.19 writes nothing until these three are called, in this order.
    writer.write_header_to_file()
    writer.write_kv_data_to_file()
    writer.write_tensors_to_file()
    writer.close()
    if not out.exists():
        raise OSError(f"control vector was not written: {out}")
    return out


def read_control_vector(path: str | Path) -> np.ndarray:
    """Load a control vector back as array[layers, hidden]."""
    import gguf

    reader = gguf.GGUFReader(str(path))
    for tensor in reader.tensors:
        if tensor.name == "direction":
            data = np.array(tensor.data, dtype=np.float32)
            return np.ascontiguousarray(data.T)
    raise ValueError(f"no direction tensor in {path}")


def make_dial(model: intake.Model, set_a: list[str], set_b: list[str], name: str,
              out_dir: str | Path = ".") -> Path:
    """Capture both sets, find the direction, write <name>.gguf plus its record."""
    if not set_a or not set_b:
        raise ValueError("both contrast sets need lines")
    acts_a = probe.capture(model, set_a)
    acts_b = probe.capture(model, set_b)
    dirs = direction.directions(acts_a, acts_b)
    out = resolve_inside(model.path, out_dir)
    target = write_control_vector(dirs, out / f"{name}.gguf")
    record = {
        "at": probe.central_time(),
        "name": name,
        "base": str(model.path.resolve()),
        "model_hash": probe.model_hash(model),
        "a_lines": len(set_a),
        "b_lines": len(set_b),
        "a_hash": probe.prompt_set_hash(set_a),
        "b_hash": probe.prompt_set_hash(set_b),
        "shape": list(dirs.shape),
        "file": target.name,
        "load": f"--control-vector-scaled {target.name} 1.0",
    }
    (out / f"{name}.dial.json").write_text(json.dumps(record, indent=2))
    return target
