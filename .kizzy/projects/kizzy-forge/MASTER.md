---
project: kizzy-forge
workdir: apps/kizzy-forge
owner: TJ
boss: Ashley
builder: DeepSeek (delegated through Ashley, each send approved)
written: 2026-12-01 15:38 CST
---
# Kizzy Forge: the master prompt (Test Project 1 of Kizzy Harness v1)

## Why this exists
Kizzy Forge is the shop where the Highclere family is made. It takes any open-weight causal language model, large or
small, and does four things: removes refusal behavior that blocks local work (the Heretic method, done our way), trains
models from scratch (the MiniMind method, generalized to any size), fine-tunes them, and ships them as GGUF onto The
Shelf with a signed record of every change. It must also make new specialists fast enough to enter any market the
week it opens: film studios, voice companions, trading desks.

## Credit and licenses (read before writing a line)
- **Heretic** by Philipp Emanuel Weidmann (github.com/p-e-w/heretic) is AGPL-3.0. We do not copy its code. We implement
  directional ablation clean-room from the paper "Refusal in Language Models Is Mediated by a Single Direction"
  (Arditi et al., 2024) and credit Heretic in NOTICE.md as the tool that proved automatic tuning works.
- **MiniMind** by Jingyao Gong (github.com/jingyaogong/minimind, TJ's fork tyronne-os/minimind-Kizzy) is Apache-2.0. We
  may reuse its code with its license and a line in NOTICE.md.
- Models made by the Forge keep the license of their base model. The Forge Ledger records it.

## House rules (Ashley rejects any work that breaks one)
- Nothing points at Hugging Face. No hub downloads, no hub URLs. Models come from local folders and drives (Llama Cargo).
- No GPU until TJ says. Every test runs on this computer: 6 GB RAM, CPU, no local GPU. A GPU path may exist in code,
  switched off, and it runs only after TJ approves the price.
- No adapter training (LoRA) on GPU. Adapters run on CPU only.
- llama.cpp is the runtime for anything that serves or ships. GGUF is the shipping format.
- Never the two-letter word in code, docs, help text or output.
- Tests build their own tiny models (a few million parameters, random or trained in seconds). No downloads in tests.
- Read every file in full before changing it, and prove it with READ lines. Ashley checks the hashes.

## The master prompt (sent to DeepSeek one work order at a time, with the work order attached)
You are the lead engineer on Kizzy Forge, building on TJ's computer under Ashley, who runs every check herself and
ejects agents that guess. Build a Python 3.12 package `forge` in `apps/kizzy-forge/` with its own `.venv` (torch CPU,
safetensors, numpy, optuna, gguf, pytest). It must:

1. **Intake any model.** Load a causal model from a local safetensors folder (Llama, Qwen, Mistral, Gemma, Phi and
   MiniMind layouts) on CPU, map its layers (residual stream, attention out, MLP down projections), and stream layers
   from disk so a model larger than RAM can still be probed one layer at a time.
2. **Probe it.** Run two local prompt sets (prompts the model refuses, prompts it answers) and capture the residual
   activation at the last token of every layer. Store them as small .npy files with a manifest.
3. **Find and remove refusal.** Compute the refusal direction per layer (difference of means, normalized), choose the
   layer and strength with an Optuna search that minimizes refusals on the refuse set while keeping KL divergence on
   the answer set under a set limit, and orthogonalize the weights against that direction. Write the new weights; never
   overwrite the base.
4. **Trait Dials (upgrade 1).** Use the same direction finder for any trait from two contrast prompt sets (warm vs
   cold, Kizzy's voice vs plain, New Orleans speech vs neutral, brief vs wordy). Save each as a llama.cpp control
   vector so a persona is dialed at load time (`--control-vector-scaled`) with no training and no new weights. A
   Highclere family member becomes one base model plus a stack of dials.
5. **Train from scratch and fine-tune.** Generalize MiniMind: one config file sets width, depth, heads, vocabulary and
   context, from 1 million to 7 billion parameters; stages pretrain, supervised fine-tune and DPO; resume from a
   checkpoint; CPU path proven on a tiny model; GPU path present but switched off until TJ approves.
6. **Export and ship.** Convert to GGUF with llama.cpp's converter, quantize (Q8_0, Q4_K_M), load the result with
   llama-cpp-python to prove it answers, and register it on The Shelf (`POST /api/library/<slot>` on
   127.0.0.1:8099, only when that server is up and only with --shelf).
7. **Forge Ledger (upgrade 2).** Every forged model ships with `forge.ledger.json`: base model hash and license, every
   operation with its parameters and the hash of the weights after it, eval scores, and an ed25519 signature made with
   a key kept on this computer. `forge verify` proves a GGUF matches its ledger; `forge replay` rebuilds it from the
   base and the ledger bit for bit. Studios and trading desks buy provenance.
8. **Proof bench.** One command scores a model: refusal rate on the refuse set, KL divergence and perplexity on the
   answer set, tokens per second and peak memory on this machine. It writes a one-page report card.
9. **Breed, not train (upgrade 3).** Make specialists without training: evolve merge recipes (per-layer linear, SLERP
   and TIES weights across Shelf models of one architecture) with the proof bench as the fitness, and score speed on
   the target hardware in the same fitness. The answer to "can it run on the trading desk's box at 40 tokens per
   second and still pass" comes from the search, not a guess.
10. **One command line.** `forge intake | probe | ablate | dial | train | export | bench | breed | verify | replay`,
    each with `--help` that teaches what it does and what it refuses.

Work only on the work order you are given. Report with READ, CHANGED and ITEM lines. Ashley runs every check again.

## Master Index
| ID | Deliverable | Work order |
|---|---|---|
| M1 | Model intake: load local safetensors models of six layouts on CPU, layer map, layer-by-layer streaming | WO-1 |
| M2 | Probe sets and activation capture: two local prompt sets, last-token residuals per layer saved as .npy with a manifest | WO-1 |
| M3 | Refusal direction finder and weight orthogonalization with Optuna search under a KL limit, base never overwritten | WO-2 |
| M4 | Trait Dials: contrast-set directions saved as llama.cpp control vectors, loaded at runtime | WO-2 |
| M5 | From-scratch trainer: one config from 1M to 7B parameters, pretrain, supervised fine-tune and DPO stages, resume | WO-3 |
| M6 | Fine-tune any intake model: full fine-tune and CPU-only adapters, GPU path switched off until TJ approves | WO-3 |
| M7 | GGUF export, Q8_0 and Q4_K_M quantization, llama-cpp-python load proof, optional Shelf registration | WO-4 |
| M8 | Forge Ledger: signed record of base, license, every operation and weight hash; verify and replay | WO-4 |
| M9 | Proof bench: refusal rate, KL divergence, perplexity, tokens per second, peak memory, one-page report card | WO-5 |
| M10 | Breed: evolutionary merge search with quality and target-hardware speed in one fitness | WO-5 |
| M11 | The forge command line with teaching help on every subcommand | WO-5 |

## Work orders
- WO-1 Intake and probe (M1, M2)
- WO-2 Ablation and Trait Dials (M3, M4)
- WO-3 Trainer and fine-tune (M5, M6)
- WO-4 Export and Forge Ledger (M7, M8)
- WO-5 Proof bench, Breed and the command line (M9, M10, M11)
