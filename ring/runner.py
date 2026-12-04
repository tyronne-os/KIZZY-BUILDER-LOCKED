"""Dual-mode A/B runner. Pipeline-agnostic.

A pipeline is anything that answers one question: given a config and one benchmark
case, what were its metrics? Three backends ship here:

  dryrun   deterministic synthetic numbers, for testing the harness itself
  command  runs any shell command and reads one JSON object from stdout
  http     POSTs the case to an endpoint and reads JSON back

The real Kandinsky/Wan adapters and the Kizzy cluster adapters are just more
backends; nothing in the registry or the promotion math changes.
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from typing import Protocol

import identity as ID
import metrics as M
from budget import CostMeter
from registry import ChampionRegistry, config_hash, evaluate_promotion

CASES = [
    {"id": "portrait", "seed": 41001, "prompt": "close-up human portrait, 35mm, available light, visible skin texture"},
    {"id": "dialogue", "seed": 41002, "prompt": "rapid two-line dialogue, tight lip sync, no background music"},
    {"id": "foley", "seed": 41003, "prompt": "multi-shot scene, footsteps and cloth on a wooden floor"},
    {"id": "i2v", "seed": 41004, "prompt": "animate this photograph, handheld drift, keep the face stable"},
]


def _now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S%z")


def _run_id(config: dict, mode: str) -> str:
    """Unique per run: two runs in the same second must not overwrite each other."""
    stamp = time.strftime("%Y%m%d-%H%M%S")
    salt = hashlib.sha256(f"{time.time_ns()}".encode()).hexdigest()[:4]
    return f"{stamp}-{mode}-{config_hash(config)[7:15]}-{salt}"


class Backend(Protocol):
    name: str
    synthetic: bool

    def run(self, config: dict, case: dict, timeout: int = 1800) -> dict:
        """Return {metrics: {...}, artifacts: [...], note?: str}."""


class DryRunBackend:
    """Synthetic, deterministic, labelled. Never a substitute for a measurement."""

    name = "dryrun"
    synthetic = True

    def run(self, config: dict, case: dict, timeout: int = 1800) -> dict:
        h = hashlib.sha256(f"{config_hash(config)}|{case['id']}|{case['seed']}".encode()).digest()
        u = [b / 255.0 for b in h[:16]]
        metrics = {
            "realism_score": round(62 + u[0] * 33, 2),
            "lip_sync_score": round(70 + u[1] * 28, 2),
            "prompt_alignment_score": round(65 + u[2] * 30, 2),
            "peak_vram_gb": round(8 + u[3] * 24, 2),
            "clip_latency_sec": round(6 + u[4] * 42, 2),
            "sec_per_step": round(0.06 + u[5] * 0.5, 4),
        }
        if (config or {}).get("cli"):
            metrics.update({
                "cli_latency_sec": round(0.2 + u[6] * 3.2, 3),
                "cli_steps": int(1 + u[7] * 8),
                "cli_error_rate": round(u[8] * 12, 2),
            })
        if (config or {}).get("connectivity"):
            metrics.update({
                "api_latency_ms": round(80 + u[9] * 1400, 1),
                "api_success_pct": round(88 + u[10] * 12, 2),
            })
        return {
            "metrics": metrics,
            "artifacts": [],
            "note": "synthetic dry-run: this number was generated, not measured",
        }


class CommandBackend:
    """Runs any pipeline command. It receives the case on stdin and env.

    The command must print one JSON object on its last line:
      {"metrics": {...}, "artifacts": ["/path/out.mp4"]}
    """

    synthetic = False

    def __init__(self, cmd: str, name: str = "command"):
        self.cmd = cmd
        self.name = name

    def run(self, config: dict, case: dict, timeout: int = 1800) -> dict:
        payload = json.dumps({"config": config, "case": case})
        env = dict(os.environ, RING_CASE=json.dumps(case), RING_CONFIG=json.dumps(config))
        proc = subprocess.run(self.cmd, shell=True, input=payload, capture_output=True,
                              text=True, timeout=timeout, env=env)
        if proc.returncode != 0:
            raise RuntimeError(f"pipeline command failed ({proc.returncode}): {proc.stderr.strip()[:400]}")
        for line in reversed(proc.stdout.strip().splitlines()):
            line = line.strip()
            if line.startswith("{"):
                out = json.loads(line)
                out.setdefault("artifacts", [])
                return out
        raise RuntimeError("pipeline command printed no JSON object")


class HttpBackend:
    synthetic = False

    def __init__(self, url: str, name: str = "http"):
        self.url = url
        self.name = name

    def run(self, config: dict, case: dict, timeout: int = 1800) -> dict:
        body = json.dumps({"config": config, "case": case}).encode()
        req = urllib.request.Request(self.url, data=body,
                                     headers={"content-type": "application/json", "user-agent": "kizzy-ring/1"})
        with urllib.request.urlopen(req, timeout=timeout) as res:
            out = json.loads(res.read())
        out.setdefault("artifacts", [])
        return out


class ABHarnessRunner:
    def __init__(self, backend: Backend, root: str | Path = "benchmarks", cases: list[dict] | None = None,
                 rate_per_hour: float | None = None, max_usd: float | None = None,
                 allow_over_cap: bool = False, connectivity: dict | None = None):
        self.backend = backend
        self.root = Path(root)
        self.registry = ChampionRegistry(self.root)
        self.cases = cases or CASES
        self.meter = CostMeter(rate_per_hour, max_usd, allow_over_cap)
        # a measured route beats a generated one: probe.py writes {api_latency_ms, api_success_pct}
        self.connectivity = dict(connectivity or {})

    # ---------- one pipeline, one mode ----------
    def run(self, config: dict, mode: str, cases: list[dict] | None = None) -> dict:
        must_name_the_star = mode in ("stage", "practitioner", "duel")
        ok, why = ID.check(config, require=must_name_the_star)
        if not ok:
            raise ValueError(why)
        cases = cases or self.cases
        run_id = _run_id(config, mode)
        run_dir = self.root / "runs" / run_id
        run_dir.mkdir(parents=True, exist_ok=True)

        per_case, artifacts = [], []
        started = time.time()
        meter = CostMeter(self.meter.rate, self.meter.max_usd).start()
        for case in cases:
            if meter.would_exceed():
                break
            out = self.backend.run(config, case)
            cm = out.get("metrics") or {}
            if self.connectivity and (config or {}).get("connectivity"):
                cm.update({k: v for k, v in self.connectivity.items()
                           if k in M.NET and isinstance(v, (int, float))})
            problems = M.validate(cm, M.present_axes(cm))
            if problems:
                raise ValueError(f"case {case['id']}: " + "; ".join(problems))
            row = {"case": case["id"], "seed": case["seed"], "metrics": cm,
                   "artifacts": out.get("artifacts") or [], "note": out.get("note")}
            per_case.append(row)
            (run_dir / f"{case['id']}.json").write_text(json.dumps(row, indent=2) + "\n")
            artifacts.extend(row["artifacts"])
        meter.stop()

        if not per_case:
            raise RuntimeError("budget stopped the run before the first case finished: no record written")
        record = {
            "id": run_id, "mode": mode, "pipeline": config.get("pipeline", "unnamed"),
            "config_hash": config_hash(config), "config": config,
            "backend": self.backend.name, "synthetic": bool(getattr(self.backend, "synthetic", False)),
            "team": config.get("team"),
            "connectivity": (self.connectivity if (self.connectivity and (config or {}).get("connectivity"))
                             else None),
            "prima_donna": config.get("prima_donna"),
            "created": _now(), "wall_sec": round(time.time() - started, 2),
            "cost": meter.summary(),
            "metrics": M.mean_of([r["metrics"] for r in per_case]),
            "cases": per_case, "artifacts": artifacts,
        }
        (run_dir / "record.json").write_text(json.dumps(record, indent=2) + "\n")
        self.registry.append_history({
            "kind": "run", "run": run_id, "mode": mode,
            "pipeline": record["pipeline"], "backend": record["backend"],
            "synthetic": record["synthetic"], "config_hash": record["config_hash"],
            "metrics": record["metrics"],
        })
        self.registry.rebuild_leaderboard()
        return record

    # ---------- champion ----------
    def stage(self, config: dict | None = None) -> dict:
        champ = self.registry.load()
        if config is None:
            if not champ:
                raise SystemExit("no champion on file yet: run `ring stage --config configs/stage.json` first")
            config = champ["config"]
        return self.run(config, "stage")

    # ---------- A/B ----------
    def practitioner(self, challenger_config: dict) -> dict:
        champion = self.registry.load()
        if not champion:
            raise SystemExit("no champion on file: seed Stage Mode before running a challenger")

        stage_rec = self.run(champion["config"], "stage")
        chal_rec = self.run(challenger_config, "practitioner")

        policy = M.policy_of(challenger_config or {}, M.policy_of(champion.get("config") or {}))
        verdict = evaluate_promotion(champion, chal_rec, policy)

        comp = {
            "id": chal_rec["id"], "created": _now(),
            "champion": {"id": champion["id"], "config_hash": champion["config_hash"],
                         "pipeline": champion.get("pipeline"), "metrics": champion["metrics"]},
            "challenger": {"id": chal_rec["id"], "config_hash": chal_rec["config_hash"],
                           "pipeline": chal_rec.get("pipeline"), "metrics": chal_rec["metrics"],
                           "config": chal_rec["config"]},
            "stage_run": stage_rec["id"], "synthetic": chal_rec["synthetic"],
            "policy": policy, "verdict": verdict,
        }
        (self.root / "comparisons").mkdir(parents=True, exist_ok=True)
        (self.root / "comparisons" / f"{chal_rec['id']}.json").write_text(json.dumps(comp, indent=2) + "\n")
        (self.root / "comparison.json").write_text(json.dumps(comp, indent=2) + "\n")
        return comp

    # ---------- 2 v 2 ----------
    def duel(self, house_config: dict, staff_config: dict) -> dict:
        """House pipeline + house CLI vs staff-generated pipeline + staff CLI.

        Both corners are measured fresh on the same cases. The PRIMA_DONNA identity is
        enforced for both, so the only thing that differs is machinery.
        """
        house = self.run(house_config, "duel")
        staff = self.run(staff_config, "duel")

        policy = M.policy_of(staff_config or {}, M.policy_of(house_config or {}))
        verdict = evaluate_promotion(house, staff, policy)

        axes = {}
        for axis in M.present_axes(house["metrics"], staff["metrics"]):
            keys = [k for k in M.AXES[axis] if k in house["metrics"] and k in staff["metrics"]]
            won = [M.LABELS[k] for k in keys if M.better(k, house["metrics"][k], staff["metrics"][k])]
            lost = [M.LABELS[k] for k in keys if M.better(k, staff["metrics"][k], house["metrics"][k])]
            axes[axis] = {"label": M.AXIS_LABEL[axis], "house": won, "staff": lost,
                          "tie": [M.LABELS[k] for k in keys
                                  if not M.better(k, house["metrics"][k], staff["metrics"][k])
                                  and not M.better(k, staff["metrics"][k], house["metrics"][k])]}

        out = {
            "id": staff["id"], "created": _now(),
            "kind": "duel",
            "house": {"id": house["id"], "team": house.get("team") or "house",
                      "pipeline": house.get("pipeline"), "metrics": house["metrics"],
                      "config_hash": house["config_hash"]},
            "staff": {"id": staff["id"], "team": staff.get("team") or "staff",
                      "pipeline": staff.get("pipeline"), "metrics": staff["metrics"],
                      "config_hash": staff["config_hash"]},
            "prima_donna": ID.identity_hash(),
            "synthetic": house["synthetic"] or staff["synthetic"],
            "axes": axes, "policy": policy, "verdict": verdict,
        }
        (self.root).mkdir(parents=True, exist_ok=True)
        (self.root / "duel.json").write_text(json.dumps(out, indent=2) + "\n")
        return out
