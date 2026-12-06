"""Metric axes, validation and deltas.

Four axes:
  render         quality scores up, costs down (the original six)
  cli            the command line that drives the pipeline: latency, steps, error rate
  connectivity   the API route: latency and success rate (NVIDIA keys live here)
  cost           money, in budget.py

A missing axis is skipped when neither corner reports it. A half-reported axis is a
failed run, because comparing a measured CLI against an unmeasured one is not a duel.
"""
from __future__ import annotations

QUALITY = ("realism_score", "lip_sync_score", "prompt_alignment_score")
COST = ("peak_vram_gb", "clip_latency_sec", "sec_per_step")
CLI = ("cli_latency_sec", "cli_steps", "cli_error_rate")
NET = ("api_latency_ms", "api_success_pct")

AXES = {"render": QUALITY + COST, "cli": CLI, "connectivity": NET}

DIRECTION = {
    **{k: 1 for k in QUALITY},
    **{k: -1 for k in COST},
    "cli_latency_sec": -1, "cli_steps": -1, "cli_error_rate": -1,
    "api_latency_ms": -1, "api_success_pct": 1,
}

REQUIRED = QUALITY + COST  # the render axis is mandatory in every record
OPTIONAL = CLI + NET

LABELS = {
    "realism_score": "Realism", "lip_sync_score": "Lip sync", "prompt_alignment_score": "Prompt",
    "peak_vram_gb": "Peak VRAM", "clip_latency_sec": "Latency", "sec_per_step": "s/step",
    "cli_latency_sec": "CLI latency", "cli_steps": "CLI steps", "cli_error_rate": "CLI errors",
    "api_latency_ms": "API latency", "api_success_pct": "API success",
}
UNITS = {
    "realism_score": "/100", "lip_sync_score": "/100", "prompt_alignment_score": "/100",
    "peak_vram_gb": " GB", "clip_latency_sec": " s", "sec_per_step": " s",
    "cli_latency_sec": " s", "cli_steps": "", "cli_error_rate": "%",
    "api_latency_ms": " ms", "api_success_pct": "%",
}
AXIS_LABEL = {"render": "Render", "cli": "CLI", "connectivity": "Connectivity"}

DEFAULT_POLICY = {
    "vram_ceiling_pct": 0.0,
    "latency_tolerance_pct": 5.0,
    "realism_tolerance": 0.5,
    "lip_sync_tolerance": 1.0,
    "prompt_tolerance": 1.0,
    "min_realism_gain": 1.0,
    "min_latency_gain_pct": 8.0,
    "cli_tolerance_pct": 10.0,
    "net_tolerance_pct": 10.0,
}


def policy_of(config: dict, base: dict | None = None) -> dict:
    p = dict(base or DEFAULT_POLICY)
    given = (config or {}).get("policy") or {}
    bad = set(given) - set(DEFAULT_POLICY)
    if bad:
        raise ValueError(f"unknown policy keys: {', '.join(sorted(bad))}")
    p.update(given)
    return p


def axis_of(key: str) -> str:
    for axis, keys in AXES.items():
        if key in keys:
            return axis
    return "unknown"


def present_axes(*records: dict) -> list[str]:
    """Axes that at least one record reports. Used to decide what to compare."""
    out = []
    for axis, keys in AXES.items():
        if any(any(k in (r or {}) for k in keys) for r in records):
            out.append(axis)
    return out


def validate(metrics: dict, axes: list[str] | None = None) -> list[str]:
    """Problems with a metrics object. The render axis is always required."""
    if not isinstance(metrics, dict):
        return ["metrics is not an object"]
    axes = axes or ["render"]
    problems = []
    for axis in axes:
        keys = AXES.get(axis)
        if not keys:
            problems.append(f"unknown axis {axis}")
            continue
        present = [k for k in keys if k in metrics]
        if not present:
            if axis == "render":
                problems.append("missing the whole render axis")
            continue
        if len(present) != len(keys):
            problems.append(f"{axis} axis is partial: missing " +
                            ", ".join(k for k in keys if k not in metrics))
            continue
        for k in keys:
            v = metrics[k]
            if not isinstance(v, (int, float)) or isinstance(v, bool):
                problems.append(f"{k} is not a number")
            elif v < 0:
                problems.append(f"{k} is negative")
            elif k.endswith("_score") and v > 100:
                problems.append(f"{k} above 100")
            elif k.endswith("_pct") and v > 100:
                problems.append(f"{k} above 100")
            elif k == "peak_vram_gb" and v > 1024:
                problems.append("peak_vram_gb above 1024 — check the unit is GB")
    return problems


def better(k: str, a, b) -> bool:
    """True when b is better than a on metric k."""
    d = b - a
    return d * DIRECTION[k] > 1e-9


def deltas(champion: dict, challenger: dict, keys=None) -> list[dict]:
    keys = keys or [k for k in (REQUIRED + OPTIONAL) if k in champion and k in challenger]
    rows = []
    for k in keys:
        a, b = champion.get(k), challenger.get(k)
        if a is None or b is None:
            continue
        d = b - a
        pct = (d / a * 100.0) if a else (0.0 if b == 0 else 100.0)
        rows.append({
            "metric": k, "axis": axis_of(k), "label": LABELS.get(k, k), "unit": UNITS.get(k, ""),
            "champion": a, "challenger": b,
            "delta": round(d, 4), "pct": round(pct, 2),
            "better": better(k, a, b), "flat": abs(d) < 1e-9,
        })
    return rows


def mean_of(records: list[dict]) -> dict:
    """Aggregate per-case metrics.

    Quality and rates average; VRAM and CLI latency are ceilings (worst case wins).
    An axis that no case reports is left out entirely.
    """
    if not records:
        raise ValueError("no case records to aggregate")
    out = {}
    all_keys = [k for k in (REQUIRED + OPTIONAL) if any(k in r for r in records)]
    for k in all_keys:
        vals = [r[k] for r in records if isinstance(r.get(k), (int, float))]
        if len(vals) != len(records):
            raise ValueError(f"{k} missing from at least one case — run is incomplete")
        ceiling = k in ("peak_vram_gb", "cli_latency_sec", "api_latency_ms", "cli_error_rate")
        out[k] = max(vals) if ceiling else sum(vals) / len(vals)
    return {k: round(v, 4) for k, v in out.items()}
