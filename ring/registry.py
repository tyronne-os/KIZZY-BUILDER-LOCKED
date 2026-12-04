"""Champion registry — the King of the Hill ledger.

Files under benchmarks/:
  champion_record.json   the current Stage record (single object)
  history.jsonl          append-only, one line per run or promotion
  leaderboard.json       rolled-up view for the viewer page

Rules:
  * only commit() writes a champion;
  * a record is only committed after evaluate_promotion() says PROMOTE or FORCED;
  * every write is atomic (tmp file + os.replace);
  * history is never rewritten.
"""
from __future__ import annotations

import hashlib
import json
import os
import time
from pathlib import Path

import metrics as M
from metrics import DEFAULT_POLICY, deltas, validate


def config_hash(config: dict) -> str:
    """Stable hash of the parts of a config that change behaviour.

    Keys beginning with `_` are documentation and are excluded, so renaming a
    comment never creates a new identity.
    """
    clean = {k: v for k, v in (config or {}).items() if not str(k).startswith("_")}
    blob = json.dumps(clean, sort_keys=True, separators=(",", ":")).encode()
    return "sha256:" + hashlib.sha256(blob).hexdigest()


def _now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S%z")


class ChampionRegistry:
    def __init__(self, root: str | Path = "benchmarks"):
        self.root = Path(root)
        self.root.mkdir(parents=True, exist_ok=True)
        self.record_file = self.root / "champion_record.json"
        self.history_file = self.root / "history.jsonl"
        self.leaderboard_file = self.root / "leaderboard.json"

    # ---------- read ----------
    def load(self) -> dict | None:
        if not self.record_file.exists():
            return None
        return json.loads(self.record_file.read_text())

    def history(self) -> list[dict]:
        if not self.history_file.exists():
            return []
        out = []
        for line in self.history_file.read_text().splitlines():
            line = line.strip()
            if line:
                out.append(json.loads(line))
        return out

    # ---------- write ----------
    def _atomic(self, path: Path, data) -> None:
        tmp = path.with_suffix(path.suffix + f".{os.getpid()}.tmp")
        tmp.write_text(json.dumps(data, indent=2, sort_keys=False) + "\n")
        os.replace(tmp, path)

    def append_history(self, entry: dict) -> None:
        entry = {"at": _now(), **entry}
        with self.history_file.open("a") as fh:
            fh.write(json.dumps(entry, sort_keys=True) + "\n")

    def commit(self, record: dict, verdict: dict, reason: str = "") -> dict:
        """Write a new champion. Only PROMOTE / FORCED get here."""
        if verdict.get("verdict") not in ("PROMOTE", "FORCED"):
            raise ValueError(f"refusing to commit a {verdict.get('verdict')} challenger")
        problems = validate(record.get("metrics") or {}, M.present_axes(record.get("metrics") or {}))
        if problems:
            raise ValueError("refusing to commit an invalid record: " + "; ".join(problems))

        previous = self.load()
        record = dict(record)
        record["promoted_at"] = _now()
        record["previous_champion"] = previous.get("id") if previous else None
        record["verdict"] = verdict
        if reason:
            record["reason"] = reason
        self._atomic(self.record_file, record)
        self.append_history({
            "kind": "promotion", "champion": record.get("id"),
            "previous": record["previous_champion"],
            "verdict": verdict.get("verdict"), "reason": reason or None,
            "config_hash": record.get("config_hash"),
            "metrics": record.get("metrics"),
        })
        self.rebuild_leaderboard()
        return record

    def rebuild_leaderboard(self) -> list[dict]:
        rows = []
        for entry in self.history():
            if entry.get("kind") not in ("run", "promotion"):
                continue
            rows.append({
                "at": entry.get("at"), "kind": entry.get("kind"),
                "id": entry.get("run") or entry.get("champion"),
                "pipeline": entry.get("pipeline"), "mode": entry.get("mode"),
                "verdict": entry.get("verdict"), "synthetic": entry.get("synthetic", False),
                "metrics": entry.get("metrics"),
            })
        self._atomic(self.leaderboard_file, rows)
        return rows


def evaluate_promotion(champion: dict | None, challenger: dict, policy: dict | None = None) -> dict:
    """Decide whether a challenger takes the belt.

    Returns {verdict, gates, wins, reason}. Verdict is one of PROMOTE, HOLD, REJECT.
    """
    p = dict(DEFAULT_POLICY)
    p.update(policy or {})
    cm = (challenger or {}).get("metrics") or {}

    problems = validate(cm, M.present_axes(cm))
    if problems:
        return {"verdict": "REJECT", "gates": [], "wins": [],
                "reason": "invalid challenger metrics: " + "; ".join(problems)}

    if not champion:
        return {"verdict": "PROMOTE", "gates": [{"name": "first record", "ok": True,
                "detail": "no champion yet"}], "wins": [],
                "reason": "no champion on file: first valid run takes the belt"}

    am = champion.get("metrics") or {}
    problems = validate(am, M.present_axes(am))
    if problems:
        return {"verdict": "REJECT", "gates": [], "wins": [],
                "reason": "champion record is invalid: " + "; ".join(problems)}

    gates = []

    vram_cap = am["peak_vram_gb"] * (1 + p["vram_ceiling_pct"] / 100.0)
    gates.append({
        "name": "VRAM ceiling",
        "ok": cm["peak_vram_gb"] <= vram_cap + 1e-9,
        "detail": f"{cm['peak_vram_gb']:.2f} GB vs cap {vram_cap:.2f} GB",
    })

    lat_cap = am["clip_latency_sec"] * (1 + p["latency_tolerance_pct"] / 100.0)
    gates.append({
        "name": "Latency budget",
        "ok": cm["clip_latency_sec"] <= lat_cap + 1e-9,
        "detail": f"{cm['clip_latency_sec']:.2f} s vs cap {lat_cap:.2f} s",
    })

    for key, tol_key in (("realism_score", "realism_tolerance"),
                         ("lip_sync_score", "lip_sync_tolerance"),
                         ("prompt_alignment_score", "prompt_tolerance")):
        floor = am[key] - p[tol_key]
        gates.append({
            "name": f"{key} floor",
            "ok": cm[key] >= floor - 1e-9,
            "detail": f"{cm[key]:.2f} vs floor {floor:.2f}",
        })

    # optional axes (cli, connectivity): compared only when both corners report them
    extra_keys = [k for k in M.OPTIONAL if k in cm and k in am]
    for k in extra_keys:
        axis = M.axis_of(k)
        tol = p["cli_tolerance_pct"] if axis == "cli" else p["net_tolerance_pct"]
        a = am[k]
        if M.DIRECTION[k] < 0:
            cap = a * (1 + tol / 100.0)
            gates.append({"name": f"{k} budget", "ok": cm[k] <= cap + 1e-9,
                          "detail": f"{cm[k]:.2f} vs cap {cap:.2f}"})
        else:
            floor = a * (1 - tol / 100.0)
            gates.append({"name": f"{k} floor", "ok": cm[k] >= floor - 1e-9,
                          "detail": f"{cm[k]:.2f} vs floor {floor:.2f}"})

    realism_gain = cm["realism_score"] - am["realism_score"]
    latency_gain_pct = ((am["clip_latency_sec"] - cm["clip_latency_sec"]) / am["clip_latency_sec"] * 100.0) if am["clip_latency_sec"] else 0.0
    lip_gain = cm["lip_sync_score"] - am["lip_sync_score"]

    wins = []
    if realism_gain >= p["min_realism_gain"]:
        wins.append(f"realism +{realism_gain:.2f}")
    if latency_gain_pct >= p["min_latency_gain_pct"]:
        wins.append(f"latency -{latency_gain_pct:.1f}%")
    if lip_gain > 0:
        wins.append(f"lip sync +{lip_gain:.2f}")
    for k in extra_keys:
        if M.better(k, am[k], cm[k]):
            pct = ((cm[k] - am[k]) / am[k] * 100.0) if am[k] else 0.0
            wins.append(f"{M.LABELS[k]} {pct:+.1f}%")
    gates.append({
        "name": "Earns the belt",
        "ok": bool(wins),
        "detail": ", ".join(wins) if wins else "no metric beat the policy thresholds",
    })

    failed = [g for g in gates if not g["ok"] and g["name"] != "Earns the belt"]
    if failed:
        verdict, reason = "REJECT", "failed: " + ", ".join(g["name"] for g in failed)
    elif wins:
        verdict, reason = "PROMOTE", "beat the record on " + ", ".join(wins)
    else:
        verdict, reason = "HOLD", "within tolerance but no threshold was beaten"

    return {"verdict": verdict, "gates": gates, "wins": wins, "reason": reason,
            "deltas": deltas(am, cm, [k for k in (tuple(M.REQUIRED) + tuple(extra_keys)) if k in am and k in cm])}


def force_verdict(reason: str) -> dict:
    if not reason or not reason.strip():
        raise ValueError("a forced promotion needs a reason")
    return {"verdict": "FORCED", "gates": [{"name": "forced", "ok": True, "detail": reason}],
            "wins": [], "reason": reason}
