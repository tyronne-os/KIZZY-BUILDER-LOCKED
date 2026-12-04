"""Metric definitions, validation and deltas.

Quality scores go up (0-100). Costs go down. A missing metric is a failed run,
never a zero, so nothing can be promoted on an incomplete record.
"""
from __future__ import annotations

QUALITY = ("realism_score", "lip_sync_score", "prompt_alignment_score")
COST = ("peak_vram_gb", "clip_latency_sec", "sec_per_step")
REQUIRED = QUALITY + COST
LABELS = {
    "realism_score": "Realism",
    "lip_sync_score": "Lip sync",
    "prompt_alignment_score": "Prompt",
    "peak_vram_gb": "Peak VRAM",
    "clip_latency_sec": "Latency",
    "sec_per_step": "s/step",
}
UNITS = {
    "realism_score": "/100",
    "lip_sync_score": "/100",
    "prompt_alignment_score": "/100",
    "peak_vram_gb": " GB",
    "clip_latency_sec": " s",
    "sec_per_step": " s",
}

DEFAULT_POLICY = {
    "vram_ceiling_pct": 0.0,
    "latency_tolerance_pct": 5.0,
    "realism_tolerance": 0.5,
    "lip_sync_tolerance": 1.0,
    "prompt_tolerance": 1.0,
    "min_realism_gain": 1.0,
    "min_latency_gain_pct": 8.0,
}


def policy_of(config: dict, base: dict | None = None) -> dict:
    """Merge a config's policy over the default. Unknown keys are rejected."""
    p = dict(base or DEFAULT_POLICY)
    given = (config or {}).get("policy") or {}
    bad = set(given) - set(DEFAULT_POLICY)
    if bad:
        raise ValueError(f"unknown policy keys: {', '.join(sorted(bad))}")
    p.update(given)
    return p


def validate(metrics: dict) -> list[str]:
    """Return a list of problems. Empty list means the record is scorable."""
    if not isinstance(metrics, dict):
        return ["metrics is not an object"]
    problems = []
    for k in REQUIRED:
        if k not in metrics:
            problems.append(f"missing {k}")
            continue
        v = metrics[k]
        if not isinstance(v, (int, float)) or isinstance(v, bool):
            problems.append(f"{k} is not a number")
        elif v < 0:
            problems.append(f"{k} is negative")
    for k in QUALITY:
        if isinstance(metrics.get(k), (int, float)) and metrics[k] > 100:
            problems.append(f"{k} above 100")
    if isinstance(metrics.get("peak_vram_gb"), (int, float)) and metrics["peak_vram_gb"] > 1024:
        problems.append("peak_vram_gb above 1024 — check the unit is GB")
    return problems


def deltas(champion: dict, challenger: dict) -> list[dict]:
    """Per-metric comparison. `better` is from the challenger's point of view."""
    rows = []
    for k in REQUIRED:
        a, b = champion.get(k), challenger.get(k)
        if a is None or b is None:
            continue
        d = b - a
        pct = (d / a * 100.0) if a else (0.0 if b == 0 else 100.0)
        better = d > 0 if k in QUALITY else d < 0
        rows.append({
            "metric": k, "label": LABELS[k], "unit": UNITS[k],
            "champion": a, "challenger": b,
            "delta": round(d, 4), "pct": round(pct, 2),
            "better": better, "flat": abs(d) < 1e-9,
        })
    return rows


def mean_of(records: list[dict]) -> dict:
    """Aggregate per-case metrics: quality and latency average, VRAM is a ceiling."""
    if not records:
        raise ValueError("no case records to aggregate")
    out = {}
    for k in REQUIRED:
        vals = [r[k] for r in records if isinstance(r.get(k), (int, float))]
        if len(vals) != len(records):
            raise ValueError(f"{k} missing from at least one case — run is incomplete")
        out[k] = max(vals) if k == "peak_vram_gb" else sum(vals) / len(vals)
    return {k: round(v, 4) for k, v in out.items()}
