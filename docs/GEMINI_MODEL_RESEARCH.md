# Models from your three Gemini chats

Compiled 2026-11-30 CST. Chats: "Beating Block's Viral Dessa Voice Agent" (A), "Building Live Conversational Avatars" (B), "Real-Time 3D Avatars Breakthroughs" (C). Each model is listed once, at first mention.

**Sizes and downloads are from ModelScope** (read 2026-11-30), not Hugging Face. Size is the whole repository; a single GGUF quantisation is much smaller. A dash means not published there or not checked.

## 1. Live conversation and digital humans

| Model | Chat | Size GB | Downloads (ModelScope) | License | Use |
|---|---|---|---|---|---|
| Dessa (Block) | A | - | - | closed, no weights | Benchmark voice agent |
| PersonaPlex-7B-v1 (NVIDIA) | A | 17.1 | 1,291 | "other" (NVIDIA) | Full-duplex voice with persona |
| Moshi (Kyutai) | A | 15.8 | 1,447 | CC-BY-4.0 | Full-duplex voice |
| Ultravox v0.5 | A | 1.4 | 954 | MIT | Speech-in language model |
| Mimi (Kyutai) | A | 0.4 | 1,452 | CC-BY-4.0 | Voice codec |
| Grok Voice (xAI) | A | - | - | closed | Task-following voice |
| Qwen2.5-VL-7B-Instruct | A | 16.6 | 5,315,537 | Apache-2.0 | Sees the screen (computer use) |
| Qwen3-VL | A | - | - | - | Newer screen vision |
| Audio2Face / Audio2Face-2D (NVIDIA NIM) | B | - | - | NVIDIA | One portrait to talking face |
| Riva ASR and TTS NIM | B | - | - | NVIDIA | Speech in and out |
| Nemotron 70B instruct (and Llama 3, Mistral) | B | - | - | NVIDIA / Meta / varies | The talking brain |
| Tokkio / ACE (NVIDIA platform, not a model) | B | - | - | NVIDIA | Digital-human workflow |
| Gemini 3.8 Live with Live Avatar | C | - | - | closed | Live avatar service |
| HumanNOVA, AudioAvatar, LiveTalk, OmniForcing | C | - | - | research papers | 3D and streaming methods |
| Whisper-large-v3 | C | 24.7 | 194,279 | Apache-2.0 | Speech to text and lip timing |
| wav2vec2-base-960h | C | 1.1 | 11,230 | Apache-2.0 | Audio features for lips |
| LongCat-Video-Avatar-1.5 | C | 74.9 | 13,737 | MIT | Audio-driven avatar video (Gemini's top pick) |
| Wan2.2-S2V-14B | C | 49.1 | 431,300 | Apache-2.0 | Speech to video |
| wan-s2v-gguf | C | 248 (all quants) | 893 | Apache-2.0 | GGUF form of the above |
| StableAvatar | C | 28.1 | 786 | MIT | Long avatar video without drift |
| OmniAvatar-14B | C | 1.2 (add-on weights) | 182 | Apache-2.0 | Avatar on top of Wan |
| SkyReels-V3-A2V-19B | C | 56.0 | 530 | "other" | Multi-person avatar video |
| EMO2, kandinsky-s2v-10, CyberHost-Avatar, TaoAvatar-3DGS | C | - | - | **not found on ModelScope; unverified** | Avatar variants |

## 2. Image and video (not live conversation)

| Model | Chat | Size GB | Downloads (ModelScope) | License | Use |
|---|---|---|---|---|---|
| HunyuanVideo | C | 39.8 | 2,551 | "other" | Cinematic video |
| Wan2.2-T2V-A14B-GGUF | C | 250 (all quants) | 29,550 | Apache-2.0 | Text to video |
| Wan2.2-TI2V-5B | C | 34.2 | 8,028,429 | Apache-2.0 | Photo or text to video on 24 GB |
| LongCat-Video | C | 83.3 | 17,073 | MIT | Long video base |
| LTX2.3-10Eros-GGUF | C | 179 (all quants) | 1,171 | none stated | Uncensored image to video |
| Qwen-Image-2.1-Uncensored-GGUF | C | - | not on ModelScope | - | Uncensored stills |
| Motif-Video-2B-GGUF | C | 16.0 | 348 | Apache-2.0 | Small video model |
| stable-diffusion-v2-1-turbo-GGUF | C | 9.3 | 5,694 | none stated | Fast small images |
| Segmind-Vega, LCM-SSD-1B-GGUF, segmind/tiny-sd | C | - | not on ModelScope | - | Tiny image models (about 750M to 1B) |

## 3. About GGUF
llama.cpp and Ollama run GGUF **language** models. The avatar, video and image models above do not run in them: some have GGUF files for ComfyUI-GGUF, and most avatar models (PersonaPlex, LongCat, StableAvatar) run only from their original weights. Convert language models; leave the rest as they are.

## 4. Fast transfer to your cloud storage
Do not route it through your laptop. Rent a small CPU server in the bucket's region, pull there, push, destroy it.

```bash
pip install modelscope
# whole model
modelscope download --model Wan-AI/Wan2.2-TI2V-5B --local_dir ./m/wan22-ti2v-5b
# only one quantisation from a GGUF repo
modelscope download --model QuantStack/Wan2.2-T2V-A14B-GGUF --include '*Q4_K_M*' --local_dir ./m/wan22-t2v-q4
# push to Vultr Object Storage (S3), many files in parallel
s5cmd --endpoint-url https://ewr1.vultrobjects.com cp './m/*' s3://YOUR-BUCKET/models/
```

Convert a language model you downloaded to GGUF (works on any local folder):

```bash
python llama.cpp/convert_hf_to_gguf.py ./m/MODEL --outfile model-f16.gguf --outtype f16
llama.cpp/build/bin/llama-quantize model-f16.gguf model-Q4_K_M.gguf Q4_K_M
```

Order: language and voice first (small, live product), avatar next, video last. Taking one quantisation from each GGUF repo avoids most of the bulk.

## Cautions
- The claims in chats A and C (Dessa's release, speed and ranking numbers) are Gemini's and are not verified here.
- PersonaPlex's NVIDIA terms bar sexual content; Moshi is the alternative for Lulu.
