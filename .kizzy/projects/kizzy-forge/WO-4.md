---
wo: 4
station: spec
budget: export and quantize a tiny model under 90 s
---
# WO-4 Export and Forge Ledger

## Goal
Ship every forged model as GGUF that llama.cpp runs, with a signed ledger that proves where it came from and can
rebuild it bit for bit.

## Read in full first
MASTER.md, this work order, every file in forge/.

## Build
- `forge/export.py`: safetensors folder to GGUF (f16) with the gguf package or llama.cpp's converter; quantize to Q8_0
  and Q4_K_M; load each with llama-cpp-python and generate 8 tokens as proof.
- `forge/shelf.py`: `register(gguf, slot)` posts to http://127.0.0.1:8099/api/library/<slot> only with `--shelf` and
  only when that server answers; otherwise prints what it would send.
- `forge/ledger.py`: `forge.ledger.json` with base hash, base license, each operation (name, parameters, seed, hash of
  weights after it), eval scores, Central time; ed25519 signature with a key in ~/.config/kizzy/forge-signing.key
  (created on first use, mode 600, never printed, never committed).
- `forge verify <gguf>` checks file hash and signature; `forge replay <ledger>` rebuilds from the base and compares.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO4.1 | GGUF export of a tiny model that llama-cpp-python loads and generates 8 tokens from | M7 | build | `.venv/bin/python -m pytest -q tests/test_export.py` |
| WO4.2 | Q8_0 and Q4_K_M quantized files that load and answer | M7 | test | `.venv/bin/python -m pytest -q tests/test_quantize.py` |
| WO4.3 | Shelf registration that only posts with --shelf to 127.0.0.1:8099 | M7 | security | `.venv/bin/python -m pytest -q tests/test_shelf.py` |
| WO4.4 | Signed ledger with base hash, license, every operation and weight hash | M8 | build | `.venv/bin/python -m pytest -q tests/test_ledger.py` |
| WO4.5 | verify catches a one-byte change; replay rebuilds a tiny ablated model bit for bit | M8 | test | `.venv/bin/python -m pytest -q tests/test_replay.py` |
| WO4.6 | Signing key created with mode 600, never printed, never inside the repository | M8 | security | `.venv/bin/python -m pytest -q tests/test_key_safety.py` |

## Done
Every check passes under `mzpi check kizzy-forge 4`.
