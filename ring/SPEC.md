# THE RING — dual-mode A/B evaluation harness

2026-12-04. Owner: TJ. Status: Phase 0-3 core built and tested on this machine, model execution deferred to the NVIDIA box.

## 1. Concept

One harness, two modes, one scoreboard. The duel is **2 v 2**: a pipeline *and* the command line
that drives it, in each corner.

| Mode | Role | Rule |
|---|---|---|
| **Stage** (`--mode stage`) | The reigning champion. Permanent resident config, the current official record. | Immutable during normal runs. Production default. |
| **Practitioner** (`--mode practitioner`) | Continuous R&D. Swaps guidance params, compiler rules, quantisation, merges. | Runs side by side against Stage on identical seeds and prompts, then asks the registry whether it earned promotion. |

### The two corners

| Corner | Composition |
|---|---|
| **House** | TJ's pipeline + TJ's command line |
| **Staff** | the pipeline and CLI the staff/harness generated |

`ring duel` measures both corners fresh, on the same cases, through the same backends.

### What may not change

**PRIMA_DONNA is immutable.** The star is pinned in `ring/identity/prima_donna.json` and hashed.
Both configs must declare `prima_donna: <hash>`; a mismatch is refused before any case runs, and
only TJ's word re-blesses the identity. A challenger may change the machinery. It may not change her.

Promotion is the only way a challenger becomes Stage. It is a policy evaluation, not a vote.

## 2. What this machine can and cannot do

**Cannot.** There is no GPU here: no `nvidia-smi`, no `torch`, no `diffusers`. Kandinsky 6.0 and
Wan 2.2 cannot be executed in this folder. Any number produced here by the stand-in backend is
**synthetic and labelled as such**; it is never written into a champion record as a result.

**Can.** Everything that makes the harness a harness: the champion ledger, the promotion math,
the A/B runner contract, telemetry collection, the comparison report, the gates. All of it is
testable today with `DryRunBackend`, and the real backend plugs in through one protocol.

**Budget.** TJ's cap is **$2.80 per hour** of rented GPU. The harness never rents anything;
`budget.py` refuses a rate above the cap unless `--allow-over-cap` is passed with a new
instruction, and every run records `rate_per_hour`, `seconds`, `usd`. `--max-usd` stops a run
before it spends past a number you set.

**Standing rule.** Nothing on this computer points at Hugging Face. `ring/lockfile.json` is inert
data: repo ids and revision slots. `ring verify` refuses to run a real backend until every
revision is a 40-character commit SHA, which TJ fills on the NVIDIA box. No HF client is imported
in this repository. That keeps the CVE lock honest — a pin that was never filled cannot protect
anything, so the gate fails closed.

## 3. Layout

```
ring/
  SPEC.md              this file
  lockfile.json        model revisions (null until TJ pins them)
  configs/stage.json   the resident champion config
  configs/exp_01.json  example challenger
  configs/staff_01.json the staff-generated corner
  pipelines.json       the adapters the ring can drive (one entry per pipeline)
  registry.py          ChampionRegistry, evaluate_promotion, config_hash
  metrics.py           metric directions, tolerances, validation, deltas
  budget.py            the $2.80/hr cap and per-run spend
  runner.py            ABHarnessRunner, Backend protocol, DryRun/Command/Http backends
  identity.py          the immutable PRIMA_DONNA spec and its hash
  composer.py          connectivity probe: measures the route, never the key
  identity/prima_donna.json  what may not change
  cli.py               test | duel | stage | practitioner | promote | status | verify | probe | identity | pipelines | snapshot
  tests/test_ring.py   the gates
benchmarks/
  champion_record.json the current Stage record
  history.jsonl        append-only, one line per run
  leaderboard.json     rolled-up view the web page reads
web/ring.html          the A/B viewer
web/ring.json          the bundle the viewer reads (`ring snapshot`)
```

## 4. Metrics

Four axes:

| Axis | Metrics | Direction |
|---|---|---|
| `render` | realism, lip sync, prompt / peak VRAM, clip latency, s per step | quality up, cost down |
| `cli` | `cli_latency_sec`, `cli_steps`, `cli_error_rate` | all lower |
| `connectivity` | `api_latency_ms`, `api_success_pct` | latency down, success up |
| cost | dollars, in `budget.py` | capped at $2.80/hr |

The render axis is mandatory. `cli` and `connectivity` are compared only when both corners report
them; half an axis is a failed run, not a free pass. An old record with only render metrics still
validates, so nothing on disk has to be rewritten.

## 5. Promotion policy

Default policy (`configs/stage.json` → `policy`):

```json
{
  "vram_ceiling_pct": 0,        "latency_tolerance_pct": 5,
  "realism_tolerance": 0.5,     "lip_sync_tolerance": 1.0,
  "prompt_tolerance": 1.0,      "min_realism_gain": 1.0,
  "min_latency_gain_pct": 8
}
```

Optional axes use the same shape with `cli_tolerance_pct` and `net_tolerance_pct` (10% each), and
a win on any axis counts toward earning the belt.

A challenger is promoted only when **all** hold:

1. `peak_vram_gb <= champion * (1 + vram_ceiling_pct/100)` — no VRAM creep.
2. `clip_latency_sec <= champion * (1 + latency_tolerance_pct/100)` — no latency blowout.
3. Each quality score is within its tolerance below the champion — no silent quality regression.
4. It wins something real: realism gain `>= min_realism_gain` **or** latency gain
   `>= min_latency_gain_pct` **or** lip-sync gain `> 0` with no other regression.

Ties do not promote. A tie is a tie; the champion keeps the belt.

`--force-promote --reason "..."` overrides the policy and writes the reason into `history.jsonl`.
No reason, no promotion.

## 6. Testing any pipeline

The ring is not tied to diffusion. A pipeline is anything that answers one question: given a
config and one case, what were its metrics? Add an entry to `pipelines.json` and pick a backend.

| Backend | How it talks | Use for |
|---|---|---|
| `dryrun` | built in, deterministic, labels itself synthetic | proving the harness |
| `command` | runs a shell command, reads one JSON object from its last stdout line | the Kizzy cluster, a Python adapter, a ComfyUI script |
| `http` | POSTs `{config, case}` and reads JSON | a warm service, a remote GPU box |

Contract:

```json
{"metrics": {"realism_score": 0, "lip_sync_score": 0, "prompt_alignment_score": 0,
             "peak_vram_gb": 0, "clip_latency_sec": 0, "sec_per_step": 0},
 "artifacts": ["/abs/path/out.mp4"]}
```

`ring test <config>` scores any pipeline and logs it without touching the belt. That is the
"does this thing actually work" tool: one command, one record, no promotion.

### The composer route

```bash
export NVIDIA_API_KEY=...            # stays in this shell only
python3 ring/cli.py probe --url https://.../v1/chat/completions --model <name>
python3 ring/cli.py duel --connectivity benchmarks/connectivity.json
```

`probe` sends one tiny completion three times and records `api_latency_ms` (median) and
`api_success_pct`. The key is read from an environment variable, held in one local, never
printed and never written: every string that reaches the record is scrubbed against it first.
A probed route replaces a generated one on the connectivity axis, and the record states which
was used. A failed probe exits 1 rather than reporting a comfortable zero.

## 7. Phases and gates

- **Phase 0 (done).** `SPEC.md`, layout, lockfile schema, dry-run backend contract.
  *Gate 0:* `ring verify` fails closed on unpinned revisions and reports exactly which.
- **Phase 1 (deferred to the GPU box).** Compiler, guidance modules, hybrid router, model loading.
  Nothing here imports them; `runner.py` reaches them only through `Backend`.
  *Gate 1:* unit tests for the compiler schema, guidance tensor shapes, `model_index.json` load.
- **Phase 2 (done).** `ChampionRegistry` over `benchmarks/champion_record.json` + `history.jsonl`.
  *Gate 2:* superior / tied / regressed / VRAM-breach challengers each get the right verdict.
- **Phase 3 (done, stand-in backend).** `ABHarnessRunner`, identical seeds, per-run telemetry,
  `comparison.json`, leaderboard roll-up.
  *Gate 3:* an end-to-end A/B dry run writes both outputs and logs the leaderboard.
- **Phase 4 (deferred).** Hardware profiles and container packaging. Podman, not Docker, per
  `docs/ZKIZZY_V2.md` §3 — the spec's `docker-compose.yml` becomes `ring/ring.container` and
  `podman play kube`.
- **Cost gate (done).** A rate above $2.80/hr is refused; spend is recorded per run.
- **Phase 5 (deferred).** Real benchmark suite: close-up portrait, rapid dialogue lip-sync,
  multi-shot foley, I2V photo animation — on the GPU box with the pinned revisions.

## 8. Verdict vocabulary

`PROMOTE` · `HOLD` (within policy but no real win) · `REJECT` (a gate failed) · `FORCED`.
The registry only ever writes a new champion on `PROMOTE` or `FORCED`.
