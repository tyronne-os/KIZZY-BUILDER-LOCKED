# Vultr, NVIDIA, Hugging Face and the Kizzy Harness
2026-11-29 07:10 CST. Read-only review: nothing was deployed, created, bought or changed.

## Index
1. [Answer](#1-answer)
2. [What replaces what](#2-what-replaces-what)
3. [Free tiers](#3-free-tiers)
4. [NVIDIA](#4-nvidia)
5. [Kizzy Harness](#5-kizzy-harness)
6. [Privacy, storage, deployment](#6-privacy-storage-deployment)
7. [Order of work](#7-order-of-work)
8. [Not verified](#8-not-verified)

## 1. Answer
Vultr can replace the paid parts of Hugging Face that Kizzy uses for text models and rented GPUs. It cannot replace free
ZeroGPU Spaces or the model hub. Keep the free Hugging Face account either way.

## 2. What replaces what
| Kizzy uses today | Vultr replacement | Verdict |
|---|---|---|
| Hugging Face router (models) | Serverless Inference: DeepSeek V4.1 Flash 1017, free tier and $0.15 in / $0.60 out per million | Ready, wired; needs a subscription |
| Live voice Space (`kizzy-live-voice`) | Serverless speech models (voxtral realtime, whisper, qwen3-tts), paid per use; TJ mode stays local | Needs code |
| Lite video Space (`beryl-lite`) | GPU instance by the hour | No free equivalent |
| HF Jobs (Highclere hosted) | GPU instance by the hour (Highclere server path already exists) | Ready |
| Model weight downloads | none | Stay on the free hub |
| 1 TB private storage | Object Storage, from $6 a month; Container Registry 10 GB free | Cheaper only for small amounts |

PRO is $9 a month and includes $2 of inference credit, 8x ZeroGPU quota and hosting of ZeroGPU Spaces. Before cancelling,
check whether your two Spaces run on ZeroGPU: they may stop without PRO.

## 3. Free tiers
| Offer | What you get | Catch |
|---|---|---|
| Vultr Serverless `deepseek-v4.1-flash-1017:free` | DeepSeek at no listed price | Limits not published |
| [Vultr Free Tier server](https://www.vultr.com/free-tier-program/) | 1 vCPU, 512 MB, 10 GB; Miami, Seattle, Frankfurt | Apply; not guaranteed. Add-ons can bill |
| Vultr Container Registry "Start Up" | 10 GB | Pushes stop when full |
| NVIDIA Developer Program | Free hosted endpoints (Kimi K3.1 Pro, Mistral Large 4 and others listed) | Rate limited, about 40 requests a minute (third-party figure); for development |
| GitHub Free | Private repos, 2,000 Actions minutes, 120 Codespaces core hours a month | Third-party figures |
| Hugging Face Free | Hub downloads, public repos | Little or no inference credit |

Marketplace apps marked "Free" have free software; the server under them bills by the hour. Useful ones: Coolify (one-click
deployment), Forgejo (own Git), Supabase (database, sign-in, files), MinIO, Nextcloud, Uptime Kuma, WireGuard, MLDev
(browser IDE). None runs on the 512 MB free server comfortably except small ones such as WireGuard or Uptime Kuma.

## 4. NVIDIA
- The organisation shows three **NVIDIA Developer Program** subscriptions and no NVIDIA AI Enterprise subscription.
  The key Kizzy calls "NVIDIA Enterprise" therefore has developer access. Production use of NIM needs an Enterprise licence.
- The hosted catalogue has no DeepSeek model: V4.1 Flash is retired; downloads only.

## 5. Kizzy Harness
Build it as plugins on [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (`dsh`) instead of from scratch:
official DeepSeek repository, MIT, public preview, "everything is a plugin", web and desktop interface, custom
providers, subagents and skills. This computer's Node (26.13.1) meets its requirement. Try it first: `npx @deepseek-ai/dsh web`
(it downloads and runs code; not yet installed or tested here).

Plugins to write, from what already exists: relay routes (`server/relay.mjs`), spec flow (`kizzy-spec`), versioning and docs
(`kizzy-version`, `kizzy-docs`), standard check (`kizzy-standard`), voice input, Neocortex sync.

Alternative if the trial disappoints: [OpenCode](https://github.com/anomalyco/opencode) or
[OpenHands](https://github.com/OpenHands/OpenHands), both MIT and active. One third-party benchmark post ranked `dsh`
far below OpenCode on the same tasks, so judge it on your own work.

**Privacy settings required before any real work in `dsh`:**
- `DSH_TELEMETRY_DISABLED=1`. By default it is in feedback-only mode with a DeepSeek-hosted collector.
- Connect Vultr as a **custom OpenAI-compatible provider**, not as the DeepSeek route: the DeepSeek adapter can attach
  session logs, working directory and plugin names to requests sent to its base address.

## 6. Privacy, storage, deployment
- Vultr's inference FAQ states only that data is encrypted in transit. No retention period was found. Ask Vultr support in
  writing about retention and training before sending anything sensitive. Keep TJ mode local.
- **Adult content:** not settled. The Vultr use policy (as quoted by search) bars "obscene" material and keeps broad
  discretion. Get written confirmation before hosting Lulu White there.
- Storage: private Git on GitHub for code; Object Storage for media and weights; never put keys or `data/` in either.
- Deployment: Coolify on a 2 vCPU / 4 GB server is the least-effort route, about $20 a month. Not tested.

## 7. Order of work
1. In the Vultr console, allow this computer's current address for the API (Account, API, Access Control). It is blocked
   now, so Kizzy cannot list or destroy servers.
2. Create the Serverless Inference subscription (none exists), then run `bash tools/kizzy-go.sh` and paste its key.
3. Ask Vultr in writing about adult content and data retention.
4. Trial `dsh` on a small task with telemetry off.
5. Move live voice off the Space; only then decide on Hugging Face PRO.

## 8. Not verified
Free-tier limits of the DeepSeek free model; whether the account credit pays for inference; Vultr data retention; the
current Vultr use policy text read directly; NVIDIA rate limits; GitHub quotas; `dsh` itself.
