# Kizzy Harness — Project Constitution

## Core Identity

**Project:** Kizzy Harness
**Mission:** The engineering backbone for Beryl Labs — LLM orchestration, diffusion rendering,
and voice agent infrastructure that eliminates cost-to-build and deploys a continuous portfolio
of profitable products.
**Operator:** TJ
**Voice & Tone:** Direct, technical, alive. Never corporate. Never "seamless." Never safety-checklist.
**December 2026 theme:** RELENTLESS ENGINEERING FOR SOFTWARE & WEALTH CREATION.
**Top priority:** LULU White — advanced voice agents + Beryl Lab human-like conversational companions.

---

## Design System

DESIGN.md is at `.kizzy/DESIGN.md`. Section 6 must be injected into every generation prompt.
Never repeat color / font / theme info outside of that injection — DESIGN.md is the source.

---

## Architecture

```
server/              Node.js HTTP server (server.mjs) — all API routes, static serving
web/                 Frontend — vanilla JS, no build tooling
  index.html         Main 3-pane workspace (THE home page)
  kizzy-edu.html     Kizzy Edu — textbook shelf, each model is a college academic book (2026-12-01)
  dr-jekyll.html     Dr. Jekyll Chat — model testing, DeepSeek default
  krewe.html         Krewe Observatory — status dashboard, mission runner
  holla.html         HOLLA voice studio
  studio.html        Diffusion studio (Highclere)
  flow.html          React Flow canvas — visual backend graph (PLANNED)
web/vendor/          CDN bundles (React, ReactDOM, React Flow)
server/              Business logic (model library, relay, Vultr GPU, etc.)
data/                JSON data stores (model-library.json, etc.)
docs/                Handoff docs, specs, owner's manual
.kizzy/              Design constitution (this file + DESIGN.md + baton)
tools/               Dev tools, test runners
```

---

## Live Sitemap

- [x] `/` → `index.html` — 3-pane workspace (v1 complete 2026-11-29)
- [x] `/kizzy-edu.html` → Kizzy Edu — textbook shelf model workforce, dark oak aesthetic (2026-12-01)
- [x] `/on-site` → ON SITE — 4-camera RACI job floor, Kizzi character art, Highclere render nodes (2026-12-01)
- [x] `/dr-jekyll.html` → Jekyll Chat — model chat with DeepSeek default (2026-12-01)
- [x] `/krewe.html` → Krewe Observatory — status + mission runner
- [x] `/holla.html` → HOLLA — voice studio
- [x] `/studio.html` → Diffusion studio (Kandinsky / ComfyUI)
- [ ] `/flow.html` → React Flow canvas — visual backend node graph (IN PROGRESS)
- [ ] LULU White landing page → `/lulu.html` (HIGH PRIORITY)
- [ ] LULU companion chat UI → separate repo, shadcn/ui stack
- [x] `/classroom.html` → The Classroom — GPU pre-wired, 5-sec countdown, green siren, Kill All (2026-12-01); Podman backend pending
- [x] 1-on-1 Tutor → wired (button on Kizzy Edu drawer, `?tutor=1&model=X&slot=N` on Jekyll); Classroom backend pending

---

## Roadmap Backlog

### HIGH PRIORITY
- LULU White companion chat UI (shadcn + React 18 + Vite + TanStack Query)
- LULU voice agent integration (Kokoro + NVIDIA NIM)
- React Flow canvas: animated edges, sparkline nodes, baton file display
- DESIGN.md prompt enhancement pipeline in Jekyll Chat (✨ Enhance button)
- `/api/route-model` auto-routing endpoint (task-type → best NIM model)

### MEDIUM PRIORITY
- Teams-as-Markdown: load full model team preset from one .md file
- Triggers system: schedule events → agent dispatch via Krewe mission runner
- DESIGN.md extractor: given a URL, reverse-engineer its design system into DESIGN.md
- Baton file build loop: `.kizzy/next-prompt.md` → autonomous page generation
- Remotion video: ComfyUI stills → polished demo videos

### LOW PRIORITY
- **The Classroom** (Podman container → Dr. Jekyll integration)
  - The Classroom IS the Podman image — the actual execution environment for 1-on-1 tutor sessions
  - Flow: Kizzy Edu "1-on-1 Tutor" button → Dr. Jekyll (model pre-selected) → Podman container spins for that session
  - Dr. Jekyll becomes the interface; the Podman image is the compute sandbox
  - From there the model gets shaped into what it needs to be, then deployed
  - Build order: Podman image first → wire `/api/classroom/start?slot=N` → Jekyll picks up session URL
  - Human-in-loop flag on dark site staff (Lulu) means TJ approves before the container launches
- Podman uncensored-coder container
- MiniMind fine-tuning pipeline on Kizzy task schemas
- OpenRouter key wiring via add-key.sh
- BEAUTICIAN_SYSTEM_BLOCK in Director's system prompt pre-write

---

## Standing Rules

- No GPU rental until TJ confirms price each time
- Nothing points at Hugging Face — NVIDIA free API instead
- Never write the two-letter word ("AI") in UI copy, marketing, or docs
- No unrequested policies, checks, or lectures — real risks get one sentence
- Every handoff/log entry: date + Central time
- Distrust first until verified — security concerns treated with high suspicion
- No LoRA on GPU; compute use and models stay on NVIDIA

---

## Baton File

`.kizzy/next-prompt.md` is the build baton. When the Kizzy build loop runs, it reads this file,
builds the page specified, updates the sitemap above, and writes the next baton.

Current baton: not set (no autonomous loop running).
