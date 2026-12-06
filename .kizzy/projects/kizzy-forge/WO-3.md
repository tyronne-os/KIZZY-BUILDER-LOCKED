---
wo: 3
station: spec
budget: tiny pretrain plus fine-tune under 4 minutes and 3 GB peak memory
---
# WO-3 Trainer and fine-tune

## Goal
One trainer for every size: MiniMind's method generalized, config driven, resumable, proven on CPU with a tiny model.
The GPU path exists and stays off until TJ approves the price.

## Read in full first
MASTER.md, this work order, every file in forge/ from WO-1 and WO-2, and the MiniMind training scripts in TJ's fork
(tyronne-os/minimind-Kizzy) if cloned locally. Reuse is allowed under Apache-2.0 with a line in NOTICE.md.

## Build
- `forge/config.py`: one dataclass and YAML loader for width, depth, heads, kv heads, vocabulary, context, rope base;
  `params(config)` returns the exact parameter count; presets 1m, 26m, 104m, 1b, 7b.
- `forge/tokenizer.py`: train a byte-level BPE tokenizer on a local text file (no download).
- `forge/train.py`: stages `pretrain`, `sft`, `dpo`; checkpoint every N steps with optimizer state; `--resume`.
- `forge/finetune.py`: full fine-tune of any WO-1 intake model; `--adapter` trains low-rank adapters on CPU only and
  refuses `--device cuda` with the house-rule message; `--device cuda` for full fine-tune refuses unless
  `FORGE_GPU_APPROVED=TJ` is set.
- `forge/data/corpus.txt`: a small local corpus for the tests.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO3.1 | Config presets whose computed parameter counts match the built models exactly | M5 | build | `.venv/bin/python -m pytest -q tests/test_config.py` |
| WO3.2 | Local byte-level BPE tokenizer trained from corpus.txt | M5 | build | `.venv/bin/python -m pytest -q tests/test_tokenizer.py` |
| WO3.3 | Pretrain, SFT and DPO stages lower their loss on the tiny preset, and resume continues the same run | M5 | test | `.venv/bin/python -m pytest -q tests/test_train.py` |
| WO3.4 | Full fine-tune and CPU-only adapters on an intake model; GPU refused without TJ's approval variable | M6 | test | `.venv/bin/python -m pytest -q tests/test_finetune.py` |
| WO3.5 | Tiny pretrain plus fine-tune finishes under 4 minutes and 3 GB | M5, M6 | perf | `timeout 240 /usr/bin/time -f "%e s %M KB" .venv/bin/python -m forge.train --preset 1m --stage pretrain --steps 200 --out /tmp/forge-perf` |
| WO3.6 | Checkpoints load with weights_only and refuse files from outside the run folder | M5, M6 | security | `.venv/bin/python -m pytest -q tests/test_checkpoint_safety.py` |

## Done
Every check passes under `mzpi check kizzy-forge 3`.
