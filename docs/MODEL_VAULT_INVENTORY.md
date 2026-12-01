# Model vault inventory: 26 models for Vultr Object Storage

Compiled 2026-11-30 20:23 CST from three research passes. No source is Hugging Face. Every source page was checked on 2026-11-30, and nothing has been downloaded or created.

## A. Small and medium, GGUF (llama.cpp / Ollama): 61.6 GB
Source: the Ollama registry (`registry.ollama.ai`); each model is one GGUF blob.

| # | Model | Size | Quant | GB | License | Job |
|---|---|---|---|---|---|---|
| A1 | qwen3.5:9b | 9B | Q4_K_M | 6.6 | Apache-2.0 | Fast JSON writer |
| A2 | gemma4:12b-it | 12B | Q4_K_M | 8.0 | Apache-2.0 (from news coverage; verify) | Local Art Director (vision) |
| A3 | phi4-mini-reasoning:3.8b | 3.8B | Q4_K_M | 3.2 | MIT | Small reasoning |
| A4 | nemotron-3-nano:4b | 4B | Q8_0 | 4.2 | NVIDIA Open | Local Stylist |
| A5 | qwen3-embedding:4b | 4B | Q8_0 | 4.3 | Apache-2.0 | Memory and reference search |
| A6 | embeddinggemma:300m | 0.3B | Q8_0 | 0.34 | Gemma Terms | Fast embeddings |
| A7 | qwen3.5:0.8b | 0.8B | Q8_0 | 1.0 | Apache-2.0 | Router and classifier |
| A8 | qwen3-coder:30b-a3b | 30B / 3B active | Q4_K_M | 19 | Apache-2.0 | Coding helper |
| A9 | mistral-small3.2:24b | 24B | Q4_K_M | 15 | Apache-2.0 | Long-form creative writer |

## B. Large and mixture-of-experts, vLLM (full weights): 2,143 GB
Source: ModelScope (`modelscope.cn`).

| # | Model | Total / active | GB | Min GPU | License | Job |
|---|---|---|---|---|---|---|
| B1 | DeepSeek-V4-Pro | 1.6T / 49B | 864.7 | 8×H200 | MIT | Flagship Director |
| B2 | Qwen3.6-27B | 27B | 55.6 | 1×H200 or RTX PRO 6000 | Apache-2.0 | Mid writer, Stylist |
| B3 | Qwen3-VL-32B-Instruct | 32B | 66.7 | 1×H200 | Apache-2.0 | Art Director (vision) |
| B4 | Qwen3.5-397B-A17B-FP8 | 397B / 17B | 406.2 | 4×H200 | Apache-2.0 | Reasoning, planning |
| B5 | DeepSeek-V4-Flash | 284B / 13B | 159.6 | 2×H200 | MIT | 1M-token context: memory, scripts |
| B6 | Qwen3.6-35B-A3B | 35B / 3B | 71.9 | 1×H200 or RTX PRO 6000 | Apache-2.0 | Fast drafts, routing |
| B7 | Qwen3-Coder-Next | 80B / 3B | 159.4 | 2×H200 | Apache-2.0 | Harness code |
| B8 | Nemotron-3-Super-120B-A12B-FP8 | 120B / 12B | 128.4 | 1–2×H200 | NVIDIA Open | Governance judge |
| B9 | MiniMax-M2.7 | ~230B / ~10B | 230.2 | 2–4×H200 | Custom; read before commercial use | Private Open Claw workers |

## C. Specialists (image, video, 3D, voice, retrieval): 301 GB (285 GB stored deduplicated)
Source: ModelScope.

| # | Model | GB | GPU | License | Job |
|---|---|---|---|---|---|
| C1 | Qwen-Image-Edit-2511 (20B) | 57.7 | 80 GB; 24 GB with FP8 | Apache-2.0 | **Photo repair before intake** (Art Director gate) |
| C2 | Qwen-Image-2512 (20B) | 57.7 | as C1 | Apache-2.0 | Highclere stills |
| C3 | Wan2.2-I2V-A14B | 126.2 | 80 GB | Apache-2.0 | Image to video |
| C4 | TRELLIS.2-4B | 16.2 | 24 GB | MIT | 3D from one image (Phase 3) |
| C5 | Qwen3-TTS-12Hz-1.7B-Base | 4.5 | 8 GB | Apache-2.0 | Voice with cloning |
| C6 | Qwen3-ASR-1.7B | 4.7 | 8 GB | Apache-2.0 | Speech to text |
| C7 | Qwen3-VL-Embedding-8B | 16.3 | 24 GB | Apache-2.0 | Text and image embeddings for the reference library |
| C8 | Qwen3-VL-Reranker-8B | 17.6 | 24 GB | Apache-2.0 | Reranking |

C1 and C2 share a text encoder and a VAE, so storing them once saves about 16 GB.

## Totals and cost
| Plan | Contents | Size | Storage per month* |
|---|---|---|---|
| Full | A + B + C | ≈ 2.49 TB | ≈ $45 |
| Without the flagship | Everything except B1 | ≈ 1.63 TB | ≈ $29 |
| Working set | A + B2, B3, B6, B8 + C | ≈ 0.67 TB | ≈ $18 (base tier) |

*Vultr Standard object storage tier: $18 a month base and $0.018 per GB, read from the Vultr API today. Whether the base includes 1 TB is not confirmed; check it on the order page. Outbound bandwidth is $0.01 per GB.

## How the transfer would run (not started)
1. Create one Standard bucket. New Jersey (ewr) is closest to New Orleans; pick the same region as the GPUs you rent.
2. Rent a small CPU server in that region for a few hours. It pulls from ModelScope and the Ollama registry and pushes straight into the bucket, so nothing goes through your home line.
3. Destroy the server, then check a checksum and size manifest of the bucket.

## Rules for serving (no Hugging Face at runtime)
- Serve from local paths copied from the bucket, with `HF_HUB_OFFLINE=1` set.
- TRELLIS.2, diffusers and ComfyUI configs can fetch helper models (DINO, background removal, encoders) from Hugging Face by default. Point them at the bucket before first use.
- The Kimi and MiniMax license links on their cards go to huggingface.co. Read the LICENSE file inside the ModelScope repo instead.
- ModelScope did not resolve from one research run here (a DNS failure), but it worked for the other two. Retest it from the transfer server.

## Left out (with reasons)
- **Too big for 8×H200:** Kimi-K3 (1,561 GB) and GLM-5.1 (1,508 GB).
- **Huge, with "other" or custom licenses:** HunyuanVideo-1.5 (372 GB) and LTX-2 (314 GB).
- **Closed, API only:** Qwen-Image-2.0 and Qwen-Image-Edit-Max.
- **Lighter alternates (checked):**
  - Wan2.2-TI2V-5B, 34 GB.
  - Qwen3-Embedding and Reranker 4B, about 8 GB each.
  - Hunyuan3D-2.1, 15 GB, license "other".
