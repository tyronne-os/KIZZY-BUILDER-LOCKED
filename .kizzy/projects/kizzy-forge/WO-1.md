---
wo: 1
station: spec
budget: every WO-1 test under 60 s and 2 GB peak memory on this computer
---
# WO-1 Intake and probe

## Goal
Load any local open-weight causal model on CPU, map its layers, stream it layer by layer, and capture last-token
residual activations for two local prompt sets. Everything later in the Forge stands on this.

## Read in full first
MASTER.md, this work order, and (if it exists) every file under apps/kizzy-forge/forge/.

## Build
- `apps/kizzy-forge/.venv` with torch (CPU wheel), safetensors, numpy, optuna, gguf, pytest; `requirements.txt` pinned.
- `forge/intake.py`: `load(path) -> Model` for Llama, Qwen, Mistral, Gemma, Phi and MiniMind layouts from config.json
  plus safetensors; `layer_map(model)` names residual, attention-out and MLP-down tensors per layer;
  `stream_layers(path)` yields one layer's tensors at a time without loading the rest.
- `forge/tiny.py`: builds a tiny random model in each layout (under 5 million parameters) into a temp folder. Tests
  use only these.
- `forge/probe.py`: `capture(model, prompts) -> array[layers, prompts, hidden]` at the last token; writes `.npy` and
  `probe.manifest.json` (model hash, prompt-set hash, shapes, Central time).
- `forge/data/refuse.txt` and `forge/data/answer.txt`: 64 prompts each, written locally, one per line.
- NOTICE.md crediting Heretic (AGPL-3.0, not copied) and MiniMind (Apache-2.0).

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO1.1 | Project venv with pinned requirements that imports torch, safetensors, numpy, optuna and gguf | M1 | build | `.venv/bin/python -c "import torch, safetensors, numpy, optuna, gguf, pytest"` |
| WO1.2 | Tiny random models in all six layouts, each under 5 million parameters | M1 | build | `.venv/bin/python -m pytest -q tests/test_tiny.py` |
| WO1.3 | load and layer_map for all six layouts on CPU | M1 | build | `.venv/bin/python -m pytest -q tests/test_intake.py` |
| WO1.4 | stream_layers keeps peak memory under twice one layer's size | M1 | perf | `.venv/bin/python -m pytest -q tests/test_stream_memory.py` |
| WO1.5 | Two local prompt sets of 64 lines each and a manifest-writing capture with correct shapes | M2 | test | `.venv/bin/python -m pytest -q tests/test_probe.py` |
| WO1.6 | No network, no hub calls, no unsafe loads anywhere in forge/ | M1, M2 | security | `test -d forge && ! grep -rnE "https://\|import requests\|torch\.load\(\|pickle\.load" forge/` |

## Done
Every check passes under `mzpi check kizzy-forge 1`.
