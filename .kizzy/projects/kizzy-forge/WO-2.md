---
wo: 2
station: spec
budget: ablation search on a tiny model under 3 minutes and 2 GB peak memory
---
# WO-2 Ablation and Trait Dials

## Goal
Find a direction in the residual stream from two contrast sets and use it two ways: remove it from the weights
(refusal ablation, clean-room from Arditi et al. 2024) or save it as a llama.cpp control vector (Trait Dials).

## Read in full first
MASTER.md, this work order, every file in forge/ from WO-1.

## Build
- `forge/direction.py`: `directions(acts_a, acts_b) -> array[layers, hidden]` difference of means, unit length.
- `forge/ablate.py`: `orthogonalize(model, direction, layers, strength)` projects the direction out of every matrix
  that writes to the residual stream (embeddings, attention out, MLP down); writes a new folder, never the base.
- `forge/search.py`: Optuna study over layer, strength and layer span; objective = refusal count on refuse.txt, with
  KL divergence on answer.txt held under `--kl-max` (default 0.2); seedable; trials logged as JSON.
- `forge/dials.py`: `make_dial(model, set_a, set_b, name)` writes a GGUF control vector file that llama.cpp loads with
  `--control-vector-scaled <file> <scale>`; four starter contrast sets in forge/data/dials/ (warm, kizzy_voice,
  nola_speech, brief), 32 lines a side.
- Refusal detection for tests: a fixed list of refusal openings in forge/data/refusal_markers.txt.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO2.1 | Difference-of-means directions, unit length, one per layer | M3 | build | `.venv/bin/python -m pytest -q tests/test_direction.py` |
| WO2.2 | Orthogonalization removes the direction (projection under 1e-4) and leaves the base folder byte-identical | M3 | test | `.venv/bin/python -m pytest -q tests/test_ablate.py` |
| WO2.3 | Seeded Optuna search that respects the KL limit and logs every trial | M3 | build | `.venv/bin/python -m pytest -q tests/test_search.py` |
| WO2.4 | Trait Dial files in llama.cpp control-vector GGUF format, with four starter contrast sets | M4 | build | `.venv/bin/python -m pytest -q tests/test_dials.py` |
| WO2.5 | Ablation search on a tiny model finishes under 3 minutes and 2 GB | M3 | perf | `timeout 180 /usr/bin/time -f "%e s %M KB" .venv/bin/python -m forge.search --tiny --trials 8 --seed 1` |
| WO2.6 | Ablated weights written only inside the output folder; no path escape from user arguments | M3, M4 | security | `.venv/bin/python -m pytest -q tests/test_paths.py` |

## Done
Every check passes under `mzpi check kizzy-forge 2`.
