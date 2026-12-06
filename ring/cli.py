#!/usr/bin/env python3
"""THE RING — command line.

  ring test  <config.json>        test any pipeline, no promotion, no belt
  ring duel                       house pipeline+CLI vs staff pipeline+CLI
  ring stage [--config ...]      measure the reigning champion
  ring practitioner <config>     A/B a challenger against the champion
  ring promote [--run ID]        apply the policy verdict to the champion record
  ring status                    champion, recent runs, spend
  ring probe                     measure the composer route, key stays out of the record
  ring verify                    lockfile pins, runtime doctrine, gate check
  ring pipelines                 adapters declared in ring/pipelines.json
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

import composer as C
import identity as ID
import metrics as M
from budget import CAP_USD_PER_HOUR, CostMeter, RateAboveCap
from registry import ChampionRegistry, evaluate_promotion, force_verdict
from runner import ABHarnessRunner, CommandBackend, DryRunBackend, HttpBackend

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
DEFAULT_ROOT = REPO / "benchmarks"


def colour(ok: bool | None, text: str) -> str:
    if not sys.stdout.isatty():
        return text
    code = "\x1b[32m" if ok else "\x1b[31m" if ok is False else "\x1b[2m"
    return f"{code}{text}\x1b[0m"


def load_json(path: str | Path) -> dict:
    return json.loads(Path(path).read_text())


def backend_from(args):
    if args.backend == "dryrun":
        return DryRunBackend()
    if args.backend == "command":
        if not args.cmd:
            raise SystemExit("--backend command needs --cmd")
        return CommandBackend(args.cmd)
    if args.backend == "http":
        if not args.url:
            raise SystemExit("--backend http needs --url")
        return HttpBackend(args.url)
    raise SystemExit(f"unknown backend {args.backend}")


def runner_from(args) -> ABHarnessRunner:
    conn = None
    if getattr(args, "connectivity", None):
        probe = load_json(args.connectivity)
        conn = probe.get("metrics") or {}
        if not probe.get("measured"):
            print(colour(False, f"warning: {args.connectivity} contains a failed probe"), file=sys.stderr)
    return ABHarnessRunner(backend_from(args), root=args.root,
                           rate_per_hour=args.rate, max_usd=args.max_usd,
                           allow_over_cap=args.allow_over_cap, connectivity=conn)


def fmt(v) -> str:
    if v is None:
        return "—"
    if isinstance(v, float):
        return f"{v:.2f}".rstrip("0").rstrip(".")
    return str(v)


def print_metrics(metrics: dict, indent: str = "  ") -> None:
    for k in M.REQUIRED:
        print(f"{indent}{M.LABELS[k]:<10} {fmt(metrics.get(k))}{M.UNITS[k]}")


def print_record(rec: dict) -> None:
    tag = " SYNTHETIC" if rec.get("synthetic") else ""
    print(f"\n{colour(None, rec['id'])}  {rec['pipeline']}  [{rec['mode']}{tag}]")
    print_metrics(rec["metrics"])
    cost = rec.get("cost") or {}
    if cost.get("rate_per_hour"):
        print(f"  {'spend':<10} ${cost['usd']:.4f} at ${cost['rate_per_hour']:.2f}/hr"
              f" ({cost['seconds']:.1f}s)")
    if rec.get("synthetic"):
        print(colour(False, "  these numbers were generated, not measured"))


def print_verdict(v: dict) -> None:
    verdict = v["verdict"]
    mark = {"PROMOTE": True, "FORCED": True, "HOLD": None, "REJECT": False}[verdict]
    print(f"\n{colour(mark, verdict)}  {v.get('reason', '')}\n")
    for g in v.get("gates", []):
        print(f"  {colour(g['ok'], 'PASS' if g['ok'] else 'FAIL')}  {g['name']:<18} {g['detail']}")
    if v.get("deltas"):
        print()
        for d in v["deltas"]:
            arrow = "=" if d["flat"] else ("▲" if d["delta"] > 0 else "▼")
            print(f"  {d['label']:<10} {fmt(d['champion']):>8} → {fmt(d['challenger']):>8}"
                  f"  {arrow} {d['delta']:+g} ({d['pct']:+.1f}%)")


# ---------------- commands ----------------

def cmd_test(args):
    cfg = load_json(args.config)
    runner = runner_from(args)
    rec = runner.run(cfg, "test")
    print_record(rec)
    print(colour(None, "\nlogged to the ledger. no champion was touched."))


def cmd_stage(args):
    runner = runner_from(args)
    champ = runner.registry.load()
    cfg = load_json(args.config) if args.config else (champ or {}).get("config")
    if not cfg:
        raise SystemExit("no --config and no champion on file")
    rec = runner.run(cfg, "stage")
    print_record(rec)
    if not champ:
        verdict = {"verdict": "PROMOTE", "gates": [{"name": "first record", "ok": True,
                   "detail": "no champion yet"}], "wins": [], "reason": "first valid stage run"}
        runner.registry.commit(rec, verdict)
        print(colour(True, "\nfirst champion on file."))
    elif rec["config_hash"] == champ["config_hash"]:
        print(colour(None, "\nsame config as the champion — record refreshed, belt unchanged."))
    else:
        print(colour(None, "\nconfig differs from the champion. use `ring practitioner` to contest it."))


def cmd_practitioner(args):
    runner = runner_from(args)
    cfg = load_json(args.config)
    comp = runner.practitioner(cfg)
    print(colour(None, f"\nSTAGE      {comp['champion']['id']}"))
    print_metrics(comp["champion"]["metrics"])
    print(colour(None, f"\nCHALLENGER {comp['challenger']['id']}"))
    print_metrics(comp["challenger"]["metrics"])
    print_verdict(comp["verdict"])
    print(colour(None, f"\nreport: benchmarks/comparisons/{comp['id']}.json"))
    if comp["verdict"]["verdict"] in ("PROMOTE", "FORCED"):
        print(colour(True, f"promote with: ring promote --run {comp['id']}"))


def cmd_duel(args):
    runner = runner_from(args)
    house = load_json(args.house)
    staff = load_json(args.staff)
    duel = runner.duel(house, staff)

    print(colour(None, f"\nPRIMA_DONNA {duel['prima_donna'][:19]}…  immutable for both corners"))
    for side, label in (("house", "HOUSE"), ("staff", "STAFF")):
        c = duel[side]
        print(f"\n{colour(None, label)}  {c['team']} · {c['pipeline']}  {c['id']}")
        print_metrics(c["metrics"])

    print(colour(None, "\naxes"))
    for axis, row in duel["axes"].items():
        h = ", ".join(row["house"]) or "—"
        st = ", ".join(row["staff"]) or "—"
        print(f"  {row['label']:<13} house: {h:<34} staff: {st}")

    print_verdict(duel["verdict"])
    if duel["verdict"]["verdict"] in ("PROMOTE", "FORCED"):
        print(colour(True, "\nthe staff corner beat the house. promote it to Stage with TJ's word."))
    else:
        print(colour(None, "\nthe house holds. the staff corner has not earned Stage."))
    print(colour(None, "report: benchmarks/duel.json"))


def cmd_probe(args):
    rec = C.probe(args.url, args.model, env_name=args.env, prompt=args.prompt,
                  attempts=args.attempts, timeout=args.timeout)
    ok = rec["metrics"]["api_success_pct"] > 0
    print(f"\n{colour(ok, 'MEASURED' if ok else 'NO REPLY')}  {rec['url']}")
    print(f"  model      {rec['model']}")
    print(f"  key        from ${rec['key_env']} — never stored, never printed")
    print(f"  latency    {fmt(rec['metrics']['api_latency_ms'])} ms (median of {len(rec['attempts'])})")
    print(f"  success    {fmt(rec['metrics']['api_success_pct'])}%")
    for a in rec["attempts"]:
        print(f"    {colour(a['ok'], 'ok ' if a['ok'] else 'err')} {a['status']:>4}  {a['ms']:>8.1f} ms"
              + (f"  {a['detail'][:70]}" if not a["ok"] else ""))
    if args.write:
        out = Path(args.write)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(rec, indent=2) + "\n")
        print(colour(ok, f"\nwrote {out}"))
        print(colour(None, f"feed it to a duel with: --connectivity {out}"))
    return 0 if ok else 1


def cmd_identity(args):
    print(ID.summary())
    ok, why = ID.check({"prima_donna": ID.identity_hash()})
    print(colour(ok, f"\n{why}"))


def cmd_promote(args):
    reg = ChampionRegistry(args.root)
    if args.run:
        rec_path = Path(args.root) / "runs" / args.run / "record.json"
        comp_path = Path(args.root) / "comparisons" / f"{args.run}.json"
    else:
        comp_path = Path(args.root) / "comparison.json"
        rec_path = None
        if comp_path.exists():
            rec_path = Path(args.root) / "runs" / json.loads(comp_path.read_text())["challenger"]["id"] / "record.json"
    if not comp_path.exists():
        raise SystemExit(f"no comparison at {comp_path}")

    comp = json.loads(comp_path.read_text())
    challenger_id = comp["challenger"]["id"]
    rec_path = rec_path or (Path(args.root) / "runs" / challenger_id / "record.json")
    rec = json.loads(rec_path.read_text())
    champion = reg.load()

    if args.force:
        verdict = force_verdict(args.reason or "")
        print(colour(None, f"forcing promotion: {args.reason}"))
    else:
        if not champion:
            raise SystemExit("no champion on file")
        policy = comp.get("policy") or M.policy_of(rec.get("config") or {})
        verdict = evaluate_promotion(champion, rec, policy)
        print_verdict(verdict)
        if verdict["verdict"] != "PROMOTE":
            print(colour(False, "\nnot promoted. the belt stays where it is."))
            return 1

    reg.commit(rec, verdict, reason=args.reason if args.force else "")
    print(colour(True, f"\nchampion is now {challenger_id}"))
    return 0


def cmd_status(args):
    reg = ChampionRegistry(args.root)
    champ = reg.load()
    if not champ:
        print(colour(False, "no champion on file. seed it with: ring stage --config configs/stage.json"))
    else:
        print(f"\n{colour(None, 'CHAMPION')} {champ['id']}  {champ.get('pipeline')}")
        print(colour(None, f"  config {champ['config_hash'][:19]}… since {champ.get('promoted_at')}"))
        print_metrics(champ["metrics"])
        if champ.get("synthetic"):
            print(colour(False, "  SYNTHETIC — not a measured record"))

    runs = [e for e in reg.history() if e.get("kind") == "run"]
    promos = [e for e in reg.history() if e.get("kind") == "promotion"]
    print(f"\n{len(runs)} runs, {len(promos)} promotions on record")
    for e in runs[-5:]:
        print(f"  {e.get('at')}  {e.get('mode'):<13} {e.get('run')}  {e.get('pipeline')}")
    spent = sum((e.get("cost") or {}).get("usd", 0) for e in runs)
    if spent:
        print(f"\nspend on record: ${spent:.4f}  (cap ${CAP_USD_PER_HOUR:.2f}/hr)")
    print(colour(None, f"\nlockfile: {'pinned' if verify_pins(verbose=False) else 'UNPINNED'}"))


def verify_pins(verbose: bool = True) -> bool:
    lockfile = ROOT / "lockfile.json"
    lock = json.loads(lockfile.read_text())
    ok = True
    for name, entry in lock.get("models", {}).items():
        rev = entry.get("revision")
        pinned = isinstance(rev, str) and len(rev) == 40 and all(c in "0123456789abcdef" for c in rev.lower())
        if not pinned:
            ok = False
            if verbose:
                print(f"  {colour(False, 'UNPINNED')} {name}  ({entry.get('repo')})")
        elif verbose:
            print(f"  {colour(True, 'PINNED')}   {name}  {rev[:12]}…")
    if verbose and not ok:
        print(colour(None, "\nfill the revisions on the GPU box before any real run. the gate fails closed."))
    return ok


def cmd_verify(args):
    print(colour(None, "lockfile"))
    pins_ok = verify_pins(True)

    print(colour(None, "\nruntime doctrine"))
    offenders = []
    for p in ROOT.rglob("*"):
        if p.is_file() and p.suffix in (".py", ".json", ".md", ".sh"):
            text = p.read_text(errors="ignore")
            if "docker-compose" in text and p.name not in ("SPEC.md", "cli.py"):
                offenders.append(str(p.relative_to(REPO)))
    print(f"  {colour(not offenders, 'PASS' if not offenders else 'FAIL')}  "
          f"{'no compose file: Podman is the runtime' if not offenders else 'docker references: ' + ', '.join(offenders)}")

    champ = ChampionRegistry(args.root).load()
    print(colour(None, "\nchampion"))
    if not champ:
        print(f"  {colour(None, '—')}  none on file yet")
    elif champ.get("synthetic"):
        print(f"  {colour(False, 'WARN')}  champion is a synthetic dry run: no measured record yet")
    else:
        print(f"  {colour(True, 'PASS')}  {champ['id']} is a measured record")
    return 0 if pins_ok else 1


def cmd_pipelines(args):
    data = json.loads((ROOT / "pipelines.json").read_text())
    print(colour(None, data.get("note", "")))
    for name, p in data["pipelines"].items():
        state = "ready" if p.get("enabled") else "template"
        print(f"\n  {name}  [{state}]")
        print(f"    {p.get('what', '')}")
        print(f"    {colour(None, p.get('how', ''))}")


def cmd_snapshot(args):
    """Write the static bundle the viewer page reads, so no server restart is needed."""
    reg = ChampionRegistry(args.root)
    comp_path = Path(args.root) / "comparison.json"
    bundle = {
        "generated_at": time.strftime("%Y-%m-%d %H:%M %Z"),
        "cap_per_hour": CAP_USD_PER_HOUR,
        "champion": reg.load(),
        "comparison": json.loads(comp_path.read_text()) if comp_path.exists() else None,
        "duel": json.loads((Path(args.root) / "duel.json").read_text())
        if (Path(args.root) / "duel.json").exists() else None,
        "leaderboard": json.loads((Path(args.root) / "leaderboard.json").read_text())
        if (Path(args.root) / "leaderboard.json").exists() else [],
    }
    out = REPO / "web" / "ring.json"
    out.write_text(json.dumps(bundle, indent=2) + "\n")
    print(colour(True, f"wrote {out.relative_to(REPO)}"))


def _time():
    return time.strftime("%Y-%m-%d %H:%M %Z")


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="ring", description="Stage Mode vs Practitioner Mode A/B harness")
    ap.add_argument("--root", default=str(DEFAULT_ROOT), help="benchmark ledger directory")
    sub = ap.add_subparsers(dest="cmd", required=True)

    def common(p):
        p.add_argument("--backend", default="dryrun", choices=["dryrun", "command", "http"])
        p.add_argument("--cmd", help="shell command for the command backend")
        p.add_argument("--url", help="endpoint for the http backend")
        p.add_argument("--rate", type=float, default=None, help="rented GPU $/hr (cap 2.80)")
        p.add_argument("--max-usd", type=float, default=None, help="stop before spending past this")
        p.add_argument("--allow-over-cap", action="store_true")
        p.add_argument("--connectivity", help="probe record to use as the connectivity axis")

    p = sub.add_parser("test", help="test any pipeline, no promotion")
    p.add_argument("config")
    common(p)
    p.set_defaults(fn=cmd_test)

    p = sub.add_parser("stage", help="measure the champion")
    p.add_argument("--config")
    common(p)
    p.set_defaults(fn=cmd_stage)

    p = sub.add_parser("practitioner", help="A/B a challenger")
    p.add_argument("config")
    common(p)
    p.set_defaults(fn=cmd_practitioner)

    p = sub.add_parser("promote", help="apply the verdict")
    p.add_argument("--run")
    p.add_argument("--force", action="store_true")
    p.add_argument("--reason")
    p.set_defaults(fn=cmd_promote, backend="dryrun", cmd=None, url=None,
                   rate=None, max_usd=None, allow_over_cap=False, config=None)

    p = sub.add_parser("status", help="champion and ledger")
    p.set_defaults(fn=cmd_status, backend="dryrun", cmd=None, url=None,
                   rate=None, max_usd=None, allow_over_cap=False)

    p = sub.add_parser("verify", help="lockfile and gates")
    p.set_defaults(fn=cmd_verify, backend="dryrun", cmd=None, url=None,
                   rate=None, max_usd=None, allow_over_cap=False)

    p = sub.add_parser("duel", help="2 v 2: house pipeline+CLI vs staff pipeline+CLI")
    p.add_argument("--house", default=str(ROOT / "configs" / "stage.json"))
    p.add_argument("--staff", default=str(ROOT / "configs" / "staff_01.json"))
    common(p)
    p.set_defaults(fn=cmd_duel)

    p = sub.add_parser("probe", help="measure the composer route (never the key)")
    p.add_argument("--url", default=os.environ.get("RING_PROBE_URL", ""),
                   help="chat completions endpoint")
    p.add_argument("--model", default=os.environ.get("RING_PROBE_MODEL", ""))
    p.add_argument("--env", default=C.DEFAULT_ENV, help="environment variable holding the key")
    p.add_argument("--prompt", default=C.DEFAULT_PROMPT)
    p.add_argument("--attempts", type=int, default=3)
    p.add_argument("--timeout", type=float, default=30.0)
    p.add_argument("--write", default=str(DEFAULT_ROOT / "connectivity.json"))
    p.set_defaults(fn=cmd_probe, backend="dryrun", cmd=None, connectivity=None,
                   rate=None, max_usd=None, allow_over_cap=False)

    p = sub.add_parser("identity", help="the immutable PRIMA_DONNA spec")
    p.set_defaults(fn=cmd_identity, backend="dryrun", cmd=None, url=None,
                   rate=None, max_usd=None, allow_over_cap=False)

    p = sub.add_parser("pipelines", help="declared adapters")
    p.set_defaults(fn=cmd_pipelines, backend="dryrun", cmd=None, url=None,
                   rate=None, max_usd=None, allow_over_cap=False)

    p = sub.add_parser("snapshot", help="write web/ring.json for the viewer")
    p.set_defaults(fn=cmd_snapshot, backend="dryrun", cmd=None, url=None,
                   rate=None, max_usd=None, allow_over_cap=False)

    args = ap.parse_args(argv)
    try:
        return args.fn(args) or 0
    except RateAboveCap as e:
        print(colour(False, str(e)), file=sys.stderr)
        return 2
    except (ValueError, RuntimeError, FileNotFoundError) as e:
        print(colour(False, str(e)), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
