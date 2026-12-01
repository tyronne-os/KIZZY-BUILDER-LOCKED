---
wo: 5
station: spec
budget: bench of a tiny model under 60 s; an 8-candidate breed under 5 minutes and 3 GB
---
# WO-5 Proof bench, Breed and the command line

## Goal
Score any model the same way every time, breed specialists without training using that score plus real speed on the
target machine, and put the whole Forge behind one teaching command line.

## Read in full first
MASTER.md, this work order, every file in forge/.

## Build
- `forge/bench.py`: refusal rate (refuse.txt with refusal_markers.txt), KL divergence against a reference model and
  perplexity on answer.txt, tokens per second and peak memory through llama-cpp-python; `report.md` one page plus
  `report.json`.
- `forge/breed.py`: evolutionary search over merge recipes (per-layer weights for linear, SLERP and TIES) across two to
  eight parents of one architecture; fitness = bench quality times a speed term against `--target-tps` measured on
  this machine; seeded; best recipe written to the ledger as an operation so replay can rebuild it.
- `forge/cli.py` and a `forge` entry point: intake, probe, ablate, dial, train, export, bench, breed, verify, replay.
  Each `--help` says what it does, what it refuses (downloads, GPU without approval, writes outside the output folder)
  and one example.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO5.1 | Bench with refusal rate, KL, perplexity, tokens per second, peak memory, report.md and report.json | M9 | build | `.venv/bin/python -m pytest -q tests/test_bench.py` |
| WO5.2 | Bench scores move the right way after ablation on a tiny model | M9 | test | `.venv/bin/python -m pytest -q tests/test_bench_ablation.py` |
| WO5.3 | Seeded breed over tiny parents whose best child beats both parents on the fitness | M10 | test | `.venv/bin/python -m pytest -q tests/test_breed.py` |
| WO5.4 | An 8-candidate breed under 5 minutes and 3 GB on this computer | M10 | perf | `timeout 300 /usr/bin/time -f "%e s %M KB" .venv/bin/python -m forge.cli breed --tiny --candidates 8 --seed 1` |
| WO5.5 | forge command line with ten subcommands, each with teaching help | M11 | build | `.venv/bin/python -m pytest -q tests/test_cli.py` |
| WO5.6 | Every subcommand refuses downloads, unapproved GPU and writes outside its output folder | M11 | security | `.venv/bin/python -m pytest -q tests/test_cli_refusals.py` |

## Done
Every check passes under `mzpi check kizzy-forge 5`, then `mzpi board kizzy-forge` shows all five shipped.
