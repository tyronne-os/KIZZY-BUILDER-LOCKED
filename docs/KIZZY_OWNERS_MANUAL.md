# Kizzy owner's manual: how Kizzy keeps the show going

**Kizzy Framework** (web app plus agentic engineering setup) · Owner: TJ · Revision: 2026-11-29 06:46 CST
Kizzy reads the first 160 lines of this file, the first 70 lines of `beryl-vanity/HANDOFF.md`, her log and Git before every build task.

## How to use this manual

- **Builders:** read "Builder briefing" below, then jump from the Index. The newest state is in the handoff under "Pick up here".
- Sections are numbered `chapter.section.subsection`. Most say what the thing is, when to use it, the steps, the result, the cost and what to do when it fails.
- **Not yet tested** means the code exists but no run on the real thing is recorded. "Tested with a fake" means a unit test or pretend server only.
- Prices are those recorded in the code and documents on the dates shown. Check the provider before spending.
- Commands run from `~/KIZZY-BUILDER-LOCKED` unless said otherwise.

## Builder briefing

- **Server:** `node server/server.mjs`, http://127.0.0.1:8099, log `logs/kizzy.log`. Start `./start.sh`. Easiest cold start: `bash tools/kizzy-go.sh`.
- **Code:** pages in `web/` (plain HTML, CSS, JS; React in `web/vendor`), server modules in `server/`, tools in `tools/`, tests in `tools/tests/*.test.mjs` (run each with `node`). Code graph in `graphify-out/` (`graphify query "..."`).
- **Video studio:** Kizzy Highclere, shown as Kizzy Diffusion (`web/studio.*`). Estates: Kizzy Loft, Kizzy Château, Kizzy Highclere (`beryl-vanity/`).
- **Words:** *Deployment* means Kizzy and the Krewe finish TJ's task on TJ's computer; it does not mean publishing to the web. *The lab* is this computer.
- **Rules:** never use or market the two-letter abbreviation for artificial intelligence; never use the browser's built-in text-to-speech; Podman, not Docker; short reports that say what was checked and what was not; ask, do not add policies or checks nobody asked for.
- **Every entry** in the handoff, docs or logs starts with date and Central time: `TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z'`.
- **Needs TJ:** publishing, renting or destroying servers, keys and passwords, restarting the Kizzy server. Write the exact command instead. TJ's order is enough for `git push` and deleting inside the project.
- **Private:** keys, `data/`, memory, chats and voices are never read into a hosted brain.
- **Money:** rented servers bill until destroyed. Stop everything: `node tools/bye.mjs`.
- **After the work:** log to `docs/KIZZY_LEAD_LOG.md`; when behaviour changes, update this manual or the handoff.
- **"Carry on"** means: read the handoff and the log, take the first open item that needs no approval, do it, check it.

## Index

- **[1. Introduction and ground rules](#1-introduction-and-ground-rules)**: what Kizzy is and who may do what
  - [1.1 What Kizzy is](#11-what-kizzy-is): the product in one paragraph
  - [1.2 Words used here](#12-words-used-here): deployment, lab, estate, Hi Bebe
  - [1.3 Who does what](#13-who-does-what): Claude Code, Kizzy and the Krewe
  - [1.4 Rules for the work](#14-rules-for-the-work): standing rules TJ has set
  - [1.5 What needs TJ](#15-what-needs-tj): actions that wait for approval
  - [1.6 Private data](#16-private-data): what never leaves this computer
  - [1.7 Look and reach rules for new screens](#17-look-and-reach-rules-for-new-screens): colour scheme and section registry
- **[2. Starting, stopping and looking after the workspace](#2-starting-stopping-and-looking-after-the-workspace)**: from cold to running, and back
  - [2.1 Kizzy Go (the one command from cold to talking)](#21-kizzy-go-the-one-command-from-cold-to-talking): test, ask two questions, start
  - [2.2 start.sh](#22-startsh): full local stack with integrity gate
  - [2.3 Hi Baby](#23-hi-baby): light start: chat model, voice, app
  - [2.4 Desktop Hi Bebe and Bye Bebe](#24-desktop-hi-bebe-and-bye-bebe): rent her server; shut everything down
  - [2.5 Providers and keys](#25-providers-and-keys): connect accounts without exposing keys
  - [2.6 Health checks, logs and tests](#26-health-checks-logs-and-tests): where to look when something is wrong
  - [2.7 Backups and mirrors](#27-backups-and-mirrors): GitHub, Hugging Face, vault, snapshots
- **[3. Pages and the home screen](#3-pages-and-the-home-screen)**: every screen and how to reach it
  - [3.1 Page list](#31-page-list): addresses of all pages
  - [3.2 The home composer](#32-the-home-composer): chat box, creation settings, references
  - [3.3 Preview area: Directors View, Browser, Files, Builder](#33-preview-area-directors-view-browser-files-builder): the work side of the home screen
  - [3.4 Chats and projects](#34-chats-and-projects): saved conversations and project pages
  - [3.5 Her panel follows TJ](#35-her-panel-follows-tj): same conversation on every page
  - [3.6 Utilities, usage meter and invoices](#36-utilities-usage-meter-and-invoices): what is on, what it has cost
  - [3.7 Going places by voice](#37-going-places-by-voice): spoken navigation
- **[4. Talking to Kizzy: modes, voice and eyes](#4-talking-to-kizzy-modes-voice-and-eyes)**: TASK and TJ modes and everything spoken
  - [4.1 TASK mode and TJ mode](#41-task-mode-and-tj-mode): which brain answers
  - [4.2 Her GPU server for TJ mode](#42-her-gpu-server-for-tj-mode): Gemma on our own A16
  - [4.3 The sirens](#43-the-sirens): what the lights mean
  - [4.4 Rhythm: the schedule](#44-rhythm-the-schedule): automatic mode by the clock, render queue
  - [4.5 Her voice](#45-her-voice): Magpie for tasks, local voice otherwise
  - [4.6 Floating Kizzy and spoken commands](#46-floating-kizzy-and-spoken-commands): dictation and hands-free words
  - [4.7 TJ mode live call (our own machines)](#47-tj-mode-live-call-our-own-machines): talk over her, no rented server needed
  - [4.8 Kizzy Live on hosted or rented GPUs](#48-kizzy-live-on-hosted-or-rented-gpus): the other call routes
  - [4.9 Her eyes](#49-her-eyes): screenshot her own app and read it
  - [4.10 Master prompts](#410-master-prompts): your own templates with swappable parts
- **[5. Her mind and company](#5-her-mind-and-company)**: memory, personality and operations knowledge
  - [5.1 Neocortex](#51-neocortex): trees of memory and privacy levels
  - [5.2 Instant Injection](#52-instant-injection): the model changes, Kizzy does not
  - [5.3 2N-NUT MEDIA company node](#53-2n-nut-media-company-node): company tree, private
  - [5.4 Operations memory](#54-operations-memory): which manuals she can search
- **[6. Getting the best results from the three diffusion estates](#6-getting-the-best-results-from-the-three-diffusion-estates)**: Loft, Château and Highclere: choose, set up, write, pay, stop
  - [6.1 What the estates are](#61-what-the-estates-are): engines, servers and state
  - [6.2 Which one to choose](#62-which-one-to-choose): decision table
  - [6.3 Costs](#63-costs): hosted and own-server prices
  - [6.4 Rendering on your own server, step by step](#64-rendering-on-your-own-server-step-by-step): estate bar from Hi Bebe to Enter
  - [6.5 The Lab and the gold node](#65-the-lab-and-the-gold-node): node cluster front and back mirror
  - [6.6 The left Render button and the hosted routes](#66-the-left-render-button-and-the-hosted-routes): free Spaces and paid jobs
  - [6.7 Settings that matter](#67-settings-that-matter): what each control does, per estate
  - [6.8 Prompt craft](#68-prompt-craft): how to write shots that work ([6.8.1 The shape of every shot](#681-the-shape-of-every-shot) · [6.8.2 Loft](#682-loft) · [6.8.3 Château](#683-château) · [6.8.4 Highclere](#684-highclere) · [6.8.5 Films longer than 5 seconds](#685-films-longer-than-5-seconds) · [6.8.6 Testing a change](#686-testing-a-change))
  - [6.9 The master picture](#69-the-master-picture): reference images decide the result
  - [6.10 Render time](#610-render-time): measured numbers only
  - [6.11 Stopping servers so billing ends](#611-stopping-servers-so-billing-ends): destroy, confirm, check
  - [6.12 Voice and terminal control](#612-voice-and-terminal-control): spoken studio commands
  - [6.13 Troubleshooting the estates](#613-troubleshooting-the-estates): symptom and remedy
- **[7. Rented servers and money](#7-rented-servers-and-money)**: every server type and every way to stop
  - [7.1 Money rules](#71-money-rules): confirm, one server, destroy
  - [7.2 Server types](#72-server-types): what each rents and when it ends
  - [7.3 Bye Bebe](#73-bye-bebe): one word destroys everything
  - [7.4 GPU strategist and audit](#74-gpu-strategist-and-audit): quotes, budget, waste check
  - [7.5 Factory (self-hosting)](#75-factory-self-hosting): relay and claw servers
  - [7.6 KIZZY STEALTH](#76-kizzy-stealth): leave nothing on a rented server
  - [7.7 Storyville vault](#77-storyville-vault): approve before publish
- **[8. HOLLA KIZZY voice studio](#8-holla-kizzy-voice-studio)**: audiobooks, narration, commercials
  - [8.1 What HOLLA is](#81-what-holla-is): pages and parts
  - [8.2 Making her speak new words](#82-making-her-speak-new-words): Qwen3-TTS on our own A16
  - [8.3 Sound desk and mixing room](#83-sound-desk-and-mixing-room): effects, presets, export
  - [8.4 Voices and permissions](#84-voices-and-permissions): consent boxes and erotic clearance
  - [8.5 Import, booth and transplant](#85-import-booth-and-transplant): bring in a voice, give it a mind
- **[9. Teams and agents](#9-teams-and-agents)**: builders, crews and who can touch what
  - [9.1 Kizzy Lead](#91-kizzy-lead): the builder in this folder
  - [9.2 Builder crew and Pilot](#92-builder-crew-and-pilot): build apps in ~/Projects
  - [9.3 Team planner](#93-team-planner): plan then go
  - [9.4 The Krewe](#94-the-krewe): sealed OpenClaw container
  - [9.5 Krewe missions](#95-krewe-missions): one goal, orders until done
  - [9.6 Computer use](#96-computer-use): say it, she does it on screen
  - [9.7 TJ's Studio Krewe](#97-tjs-studio-krewe): TJ's own writing and planning team
  - [9.8 Staff](#98-staff): specialists that learn approved lessons
  - [9.9 Audit trail](#99-audit-trail): who was asked to do what
- **[10. Engineering tools](#10-engineering-tools)**: relay, spec, graph, versioning and standard
  - [10.1 kizzy-relay](#101-kizzy-relay): keep building on other model routes
  - [10.2 Automatic takeover](#102-automatic-takeover): starts by itself at a Claude limit
  - [10.3 kizzy-spec](#103-kizzy-spec): spec first, then build task by task
  - [10.4 The NVIDIA connector](#104-the-nvidia-connector): look up hosted NVIDIA models and NGC
  - [10.5 graphify code graph](#105-graphify-code-graph): ask the codebase questions
  - [10.6 Plugin advisor](#106-plugin-advisor): suggests an installed skill
  - [10.7 kizzy-version](#107-kizzy-version): automatic version commits
  - [10.8 kizzy-docs](#108-kizzy-docs): change notes and Neocortex sync
  - [10.9 kizzy-standard](#109-kizzy-standard): report against the engineering standard
- **[11. Models in use](#11-models-in-use)**: which model does which job and where
  - [11.1 Model table](#111-model-table): job, model, place
  - [11.2 Hosted model facts to remember](#112-hosted-model-facts-to-remember): retirements and limits
- **[12. Troubleshooting](#12-troubleshooting)**: common failures across the workspace
  - [12.1 Symptom table](#121-symptom-table): first things to try
- **[13. Open items and not yet tested](#13-open-items-and-not-yet-tested)**: what is left
  - [13.1 Open items](#131-open-items): the work queue
  - [13.2 Not yet tested](#132-not-yet-tested): built but unproven
- **[Appendix A. Change record](#appendix-a-change-record)**: dated entries kept as written
  - [A.1 2026-11-29 06:46 CST: manual reorganised](#a1-2026-11-29-0646-cst-manual-reorganised): this revision
  - [A.2 2026-11-29 06:17 CST: Kizzy Go](#a2-2026-11-29-0617-cst-kizzy-go): as written
  - [A.3 2026-11-29 06:10 CST: DeepSeek moves to Vultr Inference](#a3-2026-11-29-0610-cst-deepseek-moves-to-vultr-inference): as written
  - [A.4 2026-11-29 06:10 CST: TJ mode live call](#a4-2026-11-29-0610-cst-tj-mode-live-call): as written
  - [A.5 2026-11-29 06:03 CST: kizzy-spec, team change](#a5-2026-11-29-0603-cst-kizzy-spec-team-change): as written
  - [A.6 2026-11-29 05:50 CST: automatic takeover, DeepSeek first](#a6-2026-11-29-0550-cst-automatic-takeover-deepseek-first): as written, partly superseded
  - [A.7 2026-11-29 05:40 CST: Kizzy Relay and NVIDIA connector](#a7-2026-11-29-0540-cst-kizzy-relay-and-nvidia-connector): as written
  - [A.8 2026-11-28 12:58 CST: Master prompts](#a8-2026-11-28-1258-cst-master-prompts): as written
  - [A.9 2026-11-28 12:50 CST: Latest at that time](#a9-2026-11-28-1250-cst-latest-at-that-time): as written
- **[Appendix B. Related documents](#appendix-b-related-documents)**: where else to read
  - [B.1 Document list](#b1-document-list): other files

## 1. Introduction and ground rules

### 1.1 What Kizzy is

Kizzy is a private workspace that runs on TJ's laptop: a chat and voice companion, a builder that works in this project folder, a video studio, a voice studio (HOLLA), teams of agents, and tools that rent graphics servers for short sessions and destroy them again. The web app listens only on this computer. Hosted services are used for specific jobs, listed in chapter 11.

The laptop (measured 2026-11-27) has 8 processor threads, about 6 to 7 GB of memory and no CUDA graphics card. It can run one small model at a time. Anything that makes video needs a hosted service or a rented server.

### 1.2 Words used here

| Word | Meaning |
|---|---|
| Deployment | Kizzy and the Krewe take TJ's orders and finish the task on TJ's computer. It does not mean publishing to the web. Hosting apps or models on Vultr is a later project. |
| The lab | This computer. The Krewe leaves it only to reach GitHub, Hugging Face and NVIDIA. (THE LAB in Highclere is a screen, see 6.5.) |
| Estate | One of the three video tiers: Loft, Château, Highclere. |
| Hi Bebe / Bye Bebe | Rent a server and wake her / destroy every rented server. Several buttons carry these words; see 7.3. |
| TASK / TJ mode | Work mode on hosted NVIDIA-class models / private mode on our own machines only. |
| Hosted | Runs on someone else's computers. Our own means this laptop, or a server we rent reached through a private tunnel. |

Older internal names remain in code and folders: Kizzy Highclere is Kizzy Highclere; floor, mid, top and lite, standard, flagship are Loft, Château, Highclere; "storyville" is the tag of the live-voice server.

### 1.3 Who does what

| Who | Does |
|---|---|
| Claude Code in the terminal | Most of the model logistics: models, GPUs, Vultr, Hugging Face, NVIDIA. |
| Kizzy | Builds in the IDE, and picks the work up from the handoff when Claude Code is out. |
| Kizzy Relay | Carries a build task on TJ's other model routes when Claude hits its limit (10.1, 10.2). |
| Krewe | Sealed helper crew under Kizzy's orders (9.4). |
| TJ | Decides. Confirms spending, publishing, keys and restarts. |

### 1.4 Rules for the work

1. Never use or market the two-letter abbreviation for artificial intelligence in the product or its documents.
2. Never use the browser's built-in text-to-speech.
3. Podman, not Docker.
4. Short reports. Say what was checked and what was not.
5. Every handoff, document and log entry starts with the date and Central time.
6. Helper models only hand off. They never choose the video model or rewrite the prompt.
7. Computer use and chat models stay on NVIDIA. Rented graphics cards are for voice, video and TJ's own models. No LoRA training on rented cards.
8. Deleting means deleting everywhere: commit deletions and keep the mirrors in step (2.7).
9. Do not add policies, checks or checklists TJ did not ask for. Ask first.

### 1.5 What needs TJ

Kizzy builds, tests, fixes and commits on her own authority. TJ's own words in the order allow `git push` and deleting inside the project ("push it", "delete that folder"). Publishing, renting or destroying servers, keys and passwords, and restarting the Kizzy server stay with TJ: she writes the exact command instead of running it. `server/lead.mjs` enforces this with a command filter; a blocked command is reported as `NOT RUN`.

### 1.6 Private data

Keys, `data/`, memory, chats and voices are never read into Kizzy's hosted brain, and are excluded from Git by `.gitignore`. Provider keys live in `~/.config/kizzy/providers.json` and the git-ignored `data/settings.json`. TJ-mode words are never sent along with a Task request.

### 1.7 Look and reach rules for new screens

Every page uses the Highclere dark purple scheme: link `/style.css` and use its variables. Every new section is added to `SECTIONS` in `web/kizzy-agent.js` so Kizzy and her team can open it by name. Add `web/kizzy-follow.js` to any new page so her panel follows TJ.

## 2. Starting, stopping and looking after the workspace

### 2.1 Kizzy Go (the one command from cold to talking)

**What:** `tools/kizzy-go.sh` checks the computer, runs four quick tests (tjcall, tjlock, relay, spec), asks for the Vultr Inference key and call speed (Enter skips each), restarts Kizzy and opens the page. No `sudo`: running it as root is refused.

```bash
bash tools/kizzy-go.sh            # run it
bash tools/kizzy-go.sh --check    # look only: changes and starts nothing
```

**Expected:** "Kizzy is up at http://127.0.0.1:8099". Then choose TJ, press Hi Bebe in the Kizzy Live panel (free) and allow the microphone.
**Cost:** nothing to start. Saving a key sends one small test request to DeepSeek.
**If it fails:** a failed test stops the script and names the test. "An older Kizzy is still running": click Bye Bebe or restart the computer, then run again. Log: `logs/kizzy.log`. **Not yet tested** from a cold boot in any record.

### 2.2 start.sh

`./start.sh` runs the model integrity check, starts the LocalAI engine (:8080), the Kokoro voice service (:8096) and the app (:8099), then takes a snapshot backup. `./start.sh status` shows what is up; `./start.sh stop` stops what it started.
**If the integrity check fails** the engine is not started and the failing model file is moved to `~/.local/state/kizzy/quarantine`. A warning "no verified model in models/" means local chat may fail until a model is pinned (open, not investigated).

### 2.3 Hi Baby

`./hi-baby.sh` starts the app (without Kaggle auto-start), Ollama and the local voice, restores `phi-4-mini-heretic` if missing, and opens the browser. It reports if GitHub or Hugging Face need signing in. `./hi-baby.sh stop` turns off voice and app.

### 2.4 Desktop Hi Bebe and Bye Bebe

`./hi-bebe.sh` keeps the computer awake, switches to TJ mode, **rents the A16 server ($0.47 an hour, 2 hours at most; this spends money without a further question)** and greets in her own voice. Wait for the green light, about 5 minutes.
`./bye-bebe.sh` destroys every rented server, stops a running Kaggle session, checks Vultr, turns off the app, voice and local models and lets the computer sleep. `BEBE_DRY_RUN=1 ./bye-bebe.sh` only says what it would do. A warning window containing "STILL" or "Could not" means check the provider console.
If `logs/ears-off` exists, Hi Bebe opens with the microphone off; remove the file to talk again.

### 2.5 Providers and keys

Add keys on the Providers screen, or from a terminal with the app running: `./add-key.sh nvidia-enterprise` (also `nvidia-nim`, `runway`, `huggingface`, `opencode-go`, `opencode-zen`, `anthropic`, `vultr`, `vultr-inference`). The key is typed hidden and checked before saving. **Vultr Inference** (hosted models, console.vultr.com, Serverless, Inference) and **Vultr GPU** (account API key; allow this computer's address there) are different keys. Live voice on a server also needs a read-only Hugging Face token: `tools/set-voice-key.sh` saves it in `~/.config/kizzy/hf-readonly`.

### 2.6 Health checks, logs and tests

```bash
./start.sh status
node tools/tests/<name>.test.mjs                  # one test
for t in tools/tests/*.test.mjs; do node "$t" || echo "FAILED $t"; done
node tools/stealth-check.mjs                      # read only
./mic-test.sh                                     # 5 s recording, loudness verdict, then deleted
```

Logs: `logs/kizzy.log`, `voice.log`, `localai.log`, `mission.log`, `backup.log`, `integrity.log`; relay: `~/.local/state/kizzy-relay/resume.log`. On 2026-11-29 06:38 CST the 29 test files then present all passed; that run does not cover tools added after it.

### 2.7 Backups and mirrors

- `origin` (GitHub, private) is the main mirror. `./sync-mirrors.sh` pushes `main` and uploads to a Hugging Face Space; the handoff records that the Space this points to was deleted, so treat that half as broken. `docs/REPO_MIRROR.md` has the intent.
- `tools/vault_backup.py` copies renders, `studio.json` and the prompt index to the private vault. A studio Trash also removes the file from the vault on the next backup; a file that is merely missing is left alone.
- `tools/kizzy-backup.mjs` takes trailing 12-hour snapshots (a USB target that is not writable gives `EACCES`, see `logs/backup.log`). `tools/memory_backup.py` uploads memory to a private dataset; `--restore DIR` brings a copy back.

## 3. Pages and the home screen

### 3.1 Page list

| Page | Address | What it is |
|---|---|---|
| Home | `/` | Chat with Kizzy, TJ MODE siren, Directors View, KREWE, UTILITIES |
| Highclere (Kizzy Diffusion) | `/studio.html` | The studio: controls, big screen, estate bar |
| The Lab | THE LAB button in Highclere (`/vanity-backend.html`) | The node cluster and its gold intake node |
| HOLLA KIZZY | `/holla.html` | Voice studio from TJ's design, with the Library of Vices |
| Mixing room | `/holla-mix.html` | Tabs: voice, equaliser, modulators, effects, in/out, synthesizers |
| HOLLA tools | `/holla-tools.html` | Bring in a voice from a file or link, mic booth, synthesizers |
| Krewe | `/krewe.html` | Observatory, audit trail, mission box |
| TJ's Studio Krewe | `/tj-team.html` | The studio team: portraits, one-to-one talk, jobs |
| Utilities | `/#utilities` | Kaggle and Vultr power, usage meter |
| Job hunt, Report | `/job-hunt-live.html`, `/report.html` | Older single-purpose pages |

Menu on the studio pages: Home · Highclere · Holla · Krewe · Utilities.

### 3.2 The home composer

The card under the chat has a Chat / Image / Video switch, model, ratio, realism and length settings, **Show Me** (paste a link or video address), **Ref Images** (up to 10, drag to reorder) and positive and negative **Keywords**. Sections fold away. The model chip, Create Video and the project tools work from here. Image and video requests render into the preview. A spoken video request never starts a paid engine. The older local ComfyUI routes need Storyville (Kaggle) running, which has never reached a recorded green state in the handoff; the Kandinsky and Wan routes are chapter 6.

### 3.3 Preview area: Directors View, Browser, Files, Builder

The preview stays hidden until there is work. Tabs: **Directors View** (also hosts other pages inside the app), **Browser** (loopback addresses only unless external access is enabled), **Files**, **Builder** (permissions, desktop bridge, tool runs, audit in `data/builder-audit.jsonl`), outputs, voice studio and voice chat. Settings and admin hold **Chat**, **Workplace**, **Voice suite** and **TJ mode (Companion)** panels. Permissions are `computer`, `shell`, `write`, `browser`, `external`; Kizzy Lead and missions need `write` and `shell` switched on.

### 3.4 Chats and projects

The "chats" button opens the manager: create, resume, rename and delete chats and projects. "+ new" starts a chat in the current project. A new project gets its own page with private knowledge files (`data/projects/`, never committed). Say "new chat" to start one by voice. Her name drops the chat to a flat line (chalk board mode) and brings it back; "show the chat", "hide the chat", "hands free" and "show everything" do the same for buttons.

### 3.5 Her panel follows TJ

Every page besides the main one has her panel (`web/kizzy-follow.js`): the same conversation as the main page, kept through refresh and page changes. Click her face to fold it away. She is told which page TJ is on. In TJ mode, "Show her" sends the picture or video frame on screen to her own server. In Task mode only the page's name goes along.

### 3.6 Utilities, usage meter and invoices

**Utilities** is read-only: Kaggle and Vultr power, live voice, usage meter and history. Anything unreadable shows UNKNOWN, never green. The **Invoices** tab in Highclere shows real usage per project and session; a dollar figure appears only where TJ saved a confirmed rate or marked a free trial (ledger `data/usage.jsonl`, private). The VULTR button runs a read-only preflight (account, credit, stray servers, key, firewall, stock).

### 3.7 Going places by voice

"open vanity", "open holla", "open utilities", "go to invoices", "go to the mixing room", "open studio team", "open krewe dashboard", "go home", "open the neocortex". The full list is `SECTIONS` in `web/kizzy-agent.js`.

## 4. Talking to Kizzy: modes, voice and eyes

### 4.1 TASK mode and TJ mode

Type in the chat box; she answers aloud. Click the TASK / TJ badge under her face to switch.
- **TASK:** Kizzy Lead on hosted models, voice Mia.
- **TJ:** local model or our own server, her own voice. Locked to our own machines (`server/tjlock.mjs`): this computer or the tunnel to our server; no hosted voice server and no hosted picture or video renders from TJ chat. Commands such as "Krewe, ..." or "lead, ..." still go to NVIDIA. TJ mode is the mode TJ uses to discuss and build Lulu content.
- Typed TJ chat applies the same block on sexual content involving minors as the voice and image routes.

| Where | Say or type | What happens |
|---|---|---|
| IDE, TASK mode | any task | Kizzy Lead works in this folder |
| By voice | "carry on" or "lead, fix ..." | the same |
| Terminal | `node tools/lead.mjs "carry on"` (`--help` prints usage) | the same, printed step by step |

### 4.2 Her GPU server for TJ mode

**What:** Gemma 3 12B (unfiltered, sees attached pictures) on our own A16 16 GB, $0.47 an hour, 2 hours at most, destroyed after 20 quiet minutes while Kizzy is running.
**Steps:** click or say "hi bebe" (or "hi baby") as the whole message; wait for the green light (about 4 to 5 minutes). "bye bebe" destroys it.
**Result:** replies are spoken sentence by sentence, with the voice made on the laptop. On her server she gets her whole self (5.1, 5.2) with a 24K-token model memory; the laptop fallback gets a short version. A five-turn test gave 2.5 to 4 s to first words. On a 12-core processor-only server the same job was too slow (65 s to first words, 7 tokens a second, 2026-11-28).
**Other brains (`brain` on `/api/tj-cpu`):** `"small"` = Huihui Qwen3.5 9B: ready in 4 minutes, first words 1 to 9 s, full reply 8 to 42 s, rambled and repeated; not recommended. `"big"` = Huihui Qwen3.5 27B on an A40 ($1.71 an hour, capped at $1.80): never run, Vultr refused the card (monthly limit).
**Not wired:** a streamed cloned-voice server (`server/tjtalk.mjs`, TJTALK in `server/vultr-live.mjs`) is written but not connected to the chat box and never booted.

### 4.3 The sirens

One siren in the top bar follows the mode on screen. Green = connected, amber = starting, red = off. In TJ mode it shows her rented server (time up, cost, time left); in TASK mode, time used today, and her server's cost if it is still billing. The estate bar has the same style of light for the selected estate. **If the TASK siren says her server is still billing, say "bye bebe".**

### 4.4 Rhythm: the schedule

**What:** `server/rhythm.mjs` picks TASK or TJ by the clock (defaults: work days Monday to Friday 09:00 to 17:30, home 19:00, prep 45 minutes before). Say "I'll be home at 8:30", "switch to TJ mode", or "back to the schedule". In the prep window it can warm Storyville (Kaggle) and run a queue of pictures and clips on free engines, never a paid one. The Lulu White queue is held until 2026-12-15. Settings and queue are in the floating panel; state in `data/rhythm.json`.

### 4.5 Her voice

TASK mode: NVIDIA Magpie, voice Mia (`server/magpie.mjs`); only the words she is about to say go to NVIDIA. Set `taskVoice` in settings to another Magpie voice, or `local` to turn it off. Every other mode, and whenever Magpie fails: her own local voice (Kokoro on :8096). Hearing is local faster-whisper on :8097; audio stays on this machine. Voices can be cloned and kept in Admin, Voice suite.

### 4.6 Floating Kizzy and spoken commands

The floating voice agent listens locally and takes typed notes with silent replies. Say:

| Say | Effect |
|---|---|
| "stop" / "hush" | Stops speaking, screen work, crew, team and Krewe task |
| "brb" / "kizzy come back" | Rest / wake |
| "mute", "unmute", "stop listening" | Sound and ears |
| "dictation mode", "send it", "scratch that", "clear the box", "read it back", "stop dictating" | Dictation; dictated words are never treated as commands |
| "new chat", "read that" | Chat control |
| "animate her: ..." | Free Wan clip from a picture you added, or Kizzy's portrait |

Nothing in this table has a recorded test by real voice unless noted elsewhere.

### 4.7 TJ mode live call (our own machines)

**What:** the Kizzy Live panel in TJ mode calls `server/tjcall.mjs`: ears and voice on this laptop, her model on this laptop, or on her rented server when its light is green. No hosted GPU is woken. Nothing needs renting.
**Steps:** restart Kizzy once and reload the page; choose TJ; press **Hi Bebe in the Kizzy Live panel** (free; the Hi Bebe in the top bar rents the server); allow the microphone; headphones help. Talk over her to cut in. Saying "bye bebe" destroys the rented server and ends the call.
**Result:** measured on this laptop with neutral sentences: ready in about 30 s, 5.6 to 11 s from the end of your sentence to her first sound, cut-in in 0.3 s. On the laptop she carries a short version of herself. Voice is her ready-made studio voice; copied voices need the rented voice server. `tools/kizzy-go.sh` can pick a faster small call model (about twice as soon, simpler replies; stored in `data/tj-call-model`).
**If it fails:** memory is tight, close heavy apps. "her ears/voice is not running": see `logs/voice.log`. Test: `node tools/tests/tjcall.test.mjs`. **Not yet tested** with a real microphone and speakers.

### 4.8 Kizzy Live on hosted or rented GPUs

In modes other than TJ the panel uses the private hosted voice Space (about $0.40 an hour on a T4 small; pauses when idle; `docs/PICK_UP_HERE.md` records it paused). A Vultr route (PersonaPlex on an A16, "start kizzy live" then "confirm", destroyed after 15 quiet minutes, 4 hours at most) is written and **not yet tested** on a real server; it needs the Hugging Face token of 2.5 and the model licence accepted.

### 4.9 Her eyes

In Task mode say or type what is wrong on screen. She screenshots her own app in a separate headless Chrome (`server/look.mjs`), reads it with a vision model on NVIDIA, fixes the code and looks again. Chat words, pictures and videos are blanked first (`?shot=1`). Screenshots are kept in `~/vault/shots/`.

### 4.10 Master prompts

**What:** in TJ mode (or with an estate server up) the Highclere bar has **✦ Prompt**: pick a template or "Surprise me" and a finished prompt lands in the box. **My templates**: first line is the name, the rest the template, `{this|or that}` picks one, `---` on its own line separates templates. Up to 200 templates, saved in `data/tj-prompt/` on this computer only.
**Install once:** `pip install --target pylibs-prompts dynamicprompts` (MIT engine; only variants and weights are used; nothing is fetched at run time).
**Starters:** "Close portrait", "Room entrance", "Talking to camera" show the shape (subject, action, camera, light, sound).
**If it fails:** "check the brackets in this template" means an unclosed `{`. Code `server/tjprompt.mjs`, `web/tj-prompt.js`, `tools/tj-prompt.py`; test `node tools/tests/tjprompt.test.mjs`. Not yet tested with TJ's own examples.

## 4.11 Prompt Master Flash

**The Strategy:** "Prompt Master Flash" is the re-imagined prompt architecture where natural words are format-accorded to the director's first node (the one who converts the prompt into the inventory sheet of equipment requirements for the set). This node determines when to use what to get the best out of the model — currently midels guess at the perfect output. If you help lock this down, then every video is render in max human realism. To assure that the models in the pipeline did not cut in the corners or skim to the bottom instead of reading to the bottom — an included at the end of each section of the prompt GraphQL which SQL created by Facebook back in 2008 it is famous for group attach section itemizing — so it is in the prompt the model are required to read the prompt and that query — which a compressed state of the natural words — just the facts.

**The Three-Phase Pipeline:**
1. **Node #1 Generator** — Takes natural words → generates equipment inventory sheet of requirements for the set
2. **Director Formatting** — Reforms natural words according to director's logical structure
3. **GraphQL Appendix** — Appends "GROUP ATTACH SECTION ITEMIZING" at end of each prompt section; model must read both the natural prompt AND the GraphQL query (compressed state of natural words, just the facts) to produce consistent output

**The JEV Reflective Scoring** — Step 1: Read then score. Step 2: Read the prompt then score. Step 1 and Step 2 are reflective properties — what is done on one side is reflective on the other unless something is missing or forgotten. This is how passing and failing is determined.

**The 0-Variance Data Lake** — All lens manuals converted to data lake with standard deviation = 0. Every lens specification is deterministic — no variance, no guessing, exactly repeatable specs for consistent output.

**Empirical Validation** — Tested across Gemini and Grok AI models with before/after comparison images showing measurable improvement in output quality when the full architecture is engaged.

**Art as Science** — The render is treated as a scientific output: measurable thesis, documented criteria, and verifyable results rather than subjective "creative" generation.

---

## 5. Her mind and company

### 5.1 Neocortex

The Neocortex (say "open the neocortex") holds trees of memory. Each leaf has text, emotion, weight 1 to 5, privacy and links. "open" leaves are injected, "asked" leaves surface only through recall, "secret" and "off" never go to a model. Each node accepts uploads (txt, books, subtitles) and "Your Context Ref" links; everything stays on disk. A weekly journal is written by her and filed into trees; a small local vision model (Moondream) remembers pictures; saved edits apply on the next reply. Audio, video and YouTube uploads are saved but not transcribed.

### 5.2 Instant Injection

**What:** whatever model is plugged in is handed Kizzy herself. Who Am I goes in the moment her server is ready; 7 more layers follow about every two minutes (15 in all; setting `mindMinutes`), only after 20 quiet seconds. The siren shows "mind 3/8". Full design: `docs/KIZZY_INSTANT_INJECTION.md`; code `server/mind.mjs`.
**Steps:** say "hi bebe", talk from the first layer on; check "What reaches her" in the Neocortex.
**Limits:** this is not training; a message typed while a layer is being read waits. A hosted model receives only her professional self.
**State:** built and unit-tested; **not yet tested** on a live server in any record.

### 5.3 2N-NUT MEDIA company node

A Neocortex node for the company, with Kizzy as its CEO (46 leaves from TJ's staff papers, local memory only). Open lines are in her own-server mind; director detail is recalled by name or role in TJ mode only; none of it goes to a hosted model. Backup made before it was added: `data/secrets/neocortex-before-company.json`.

### 5.4 Operations memory

`server/opsbrain.mjs` searches the manuals during chat and seeds an OPERATIONS node: this manual, Instant Injection, the private Highclere guide, Highclere models, Krewe, Factory, STEALTH, Storyville security, the Highclere quick card and the handoff. Add a new manual to `MANUALS` and a new layer to `LAYERS`. A separate **KIZZY FRAMEWORK V1** node receives the summaries of the Framework and the Protocol and Standard (10.8).

## 6. Getting the best results from the three diffusion estates

### 6.1 What the estates are

| Estate | Model | Own server (Hi Bebe) | Sound | State |
|---|---|---|---|---|
| **Kizzy Loft** (floor, lite) | Kandinsky 6.0 Lite distill (3B) | A16 16 GB, $0.47/h | yes, 44.1 kHz | Wired; ready in about 4 minutes on 2026-11-28; one 5 s clip finished in about 18 minutes (an earlier run, not through the estate bar) |
| **Kizzy Château** (mid, standard) | Wan 2.2 image-to-video A14B | none yet | no | Free hosted Space only; INT8 Kandinsky Pro is the planned successor and is not built |
| **Kizzy Highclere** (top, flagship) | Kandinsky 6.0 Pro distill + VSR 2.0 upscaler | A100 80 GB, $2.40/h | yes, 44.1 kHz | Wired; Vultr refuses the card until the monthly limit is raised. **Not yet tested** on this server |

Every shot is 5 seconds (121 frames at 24 frames a second). Longer films are 5-second shots joined together.

Model ids: Loft `kandinskylab/Kandinsky-6.0-Lite-distill-5s-Diffusers` at `4c487e8`; Château `Wan-AI/Wan2.2-I2V-A14B-Diffusers`; Highclere `kandinskylab/Kandinsky-6.0-Pro-distill-5s-Diffusers` (`80d5e6c7`) plus `Kandinsky-6.0-VSR-2.0-distilled2steps-Diffusers` (`97dec7eb`).

### 6.2 Which one to choose

| You want | Choose | Why |
|---|---|---|
| To find the shot, try wording, draft dialogue | Loft | Cheapest, has sound |
| To move a picture you love and keep the face sharp | Château | In round one it was noticeably sharper and very close to the face |
| A hero shot or close-up at 1080p with sound | Highclere | Largest frame; prove the shot on Loft first |

**Round one (2026-11-28; one portrait, one prompt, one seed, hosted routes):** Loft 56 seconds, softer, kept the gentle smile, gave sound, eyes slightly darker. Château 104 seconds, noticeably sharper and very close to her face, changed the small smile into a broad one, silent. One shot each is a first look, not a verdict. Highclere has not been run on this portrait. Master portrait: `~/vault/masters/kizzy-master.png`.

### 6.3 Costs

| Route | Cost | Notes |
|---|---|---|
| Loft or Château, hosted (left Render, no server up) | Free, Hugging Face ZeroGPU daily allowance (about 40 GPU-minutes a day) | Stops at 30 s per render |
| Loft, own A16 | $0.471/h; a 2-hour session is at most $0.94 | Setup includes a 27 GB download |
| Highclere, own A100 | $2.397/h; a 2-hour session is at most $4.80; owner's cap $3.50/h | Never booted |
| Highclere, hosted job (left Render, no server up) | Hugging Face Job on the flavour in `beryl-vanity/tiers.json` (RTX PRO 6000, $2.75/h), cap $3.50/h; needs prepaid credit | Last recorded: refused with 402, no credit |

Kizzy's meter counts every started hour in full, so assume a 10-minute session costs one hour. Starting a server also requires account credit of at least rate times session hours.

**Watch this:** the voice command and the Lab ask or limit before paid work, but the code of the studio's left **Render** button shows no confirm step for Highclere: with no Highclere server up it launches the paid hosted job. Press Hi Bebe first, or leave Highclere unselected.

### 6.4 Rendering on your own server, step by step

Applies to Loft and Highclere. The estate bar is under the Highclere screen and in The Lab.

1. Open `/studio.html`. Pick the estate in the bar.
2. Press **Hi Bebe** (the price is on the button). It rents for 2 hours at most. The light is red (off), amber (starting), green (ready).
3. Wait for green. Loft took about 4 minutes. If it is not ready in 30 minutes (Highclere 45) it is destroyed automatically.
4. Add a picture with **＋ Picture**, paste or drag it in (optional on Loft and Highclere). A picture needs the tick: a synthetic character you made, or an adult who agreed to explicit use.
5. Set **Aspect ratio** (and Seed if you want repeatability) in Core Parameters.
6. Type the shot in the bar and press **Enter** (Shift+Enter for a new line). The bar sends one 5-second shot.
7. **Expected:** "Rendering on your own server"; the clip lands on the screen above, in the project assets and in `diffusion/outputs/beryl_film_<job>_shot01.mp4`.
8. Press **Bye Bebe** (6.11).

Renders from the bar and the gold node go **only to your own server**, never a hosted one. While that server is up, the left Render button uses it too. If the server disappears mid-film, nothing is sent anywhere else. Vultr's use policy does not allow obscene content: choose a host that does before explicit work.

**State:** tested with a pretend server. No clip has finished through the estate bar; the one real test was stopped after about 8 minutes (2026-11-28, TJ stopped it; credit then $244.54).

### 6.5 The Lab and the gold node

**THE LAB** shows the pipeline as nodes: intake, safety gate, text encoder and retrieval, orchestrator, realness check, the estate, post-process, render. The studio and The Lab mirror each other: picture, words, tick and latest clip are the same on both sides.
**Gold node:** click it, paste prompt and picture, press **Enter**. It renders on your own server only.
- The prompt text goes to NVIDIA for the under-18 check; if the check does not answer, nothing renders. On own-server runs the picture is not sent for scoring and retrieval is skipped.
- The gold node renders 16:9 with sound and a random seed. Use the studio bar when you need another ratio or a fixed seed.
- Name the estate in the prompt to choose it: `[loft]`, `[chateau]`, `[highclere]`, or a line such as `use highclere`. Nothing named means the estate selected in the bar. The naming words are removed; the rest reaches the model unchanged.
- It stops waiting after about 40 minutes.
- On hosted runs (no `own`), the pipeline also retrieves your similar past shots and scores realness 1 to 10.
- Click a node to read what it does. Drag a finished clip onto the gold node to continue from its last frame. A Clear control empties the cluster.

### 6.6 The left Render button and the hosted routes

With no own server up, **Render** uses: Loft on the free Lite Space, Château on the free Wan Space, Highclere on a paid Hugging Face Job (see 6.3). With an own server up, Render uses it for that estate. Free engines stop at 6 shots (30 s) per render, Highclere at 24 shots (2 minutes). **The Length menu defaults to 15 s, which is three shots:** on your own Loft server that is about three times 18 minutes. Set 5 s for tests.

### 6.7 Settings that matter

| Setting | Loft | Château | Highclere |
|---|---|---|---|
| Frame, 16:9 / 9:16 / 1:1 | 864×480 / 480×864 / 640×640 | fits 480 to 832 px; about 480p | renders 480p then 1920×1080 / 1080×1920 / 1440×1440 |
| Steps, guidance | 10, 1.0 fixed | 4-step LoRA; guidance 1.0 | 10 + 2 upscale, 1.0 fixed |
| Picture | optional, sets first frame | **required** | optional |
| Negative prompt | ignored | does nothing at guidance 1.0 | ignored |
| Seed | -1 random; a number repeats | same | same |
| Sound / 1080p boxes | always sound | silent | on your own server sound and upscale are always on; the boxes affect the hosted job only |

Château's **human preset** (on by default) adds motion direction, uses at least 8 steps and interpolates to 24 frames a second; start the prompt with `raw:` to skip it for one clip. **Do not change** steps or guidance on distilled models. **Film: Chain** starts each shot from the previous last frame (flows but drifts; a 15 s test grew extra people and lost a cup). **Cut** starts every shot from the same picture (consistent; looks like film cuts).

### 6.8 Prompt craft

#### 6.8.1 The shape of every shot

`who stays in frame + one action + expression + one light cue + one camera cue + Audio: "spoken words", sounds, ambience. No music.`

- One action per 5 seconds. "turns, walks, sits, laughs and pours" turns to mush.
- Say what must stay: "She is alone. The lamp stays lit behind her. Same jacket."
- Write plain sentences. Tag lists ("8k, ultra, pores") give waxy or over-sharp skin.
- Prompts go to the model word for word (limit 4,000 characters).
- Say she is alone unless the scene needs someone else.

#### 6.8.2 Loft

Draft here. Always write the `Audio:` part; Loft speaks and plays what you write there.

> An adult woman in a grey cardigan sits at a kitchen table, alone. She looks up from a letter and gives a small smile. Soft window light, locked close-up. Audio: her calm voice saying "It arrived this morning.", a clock ticking, rain on the window. No music.

#### 6.8.3 Château

The picture already holds the looks, so describe movement only. It is silent: leave `Audio:` out.

> She slowly turns her head toward the camera and her hair settles. The camera pushes in gently. The background stays still.

#### 6.8.4 Highclere

Send only shots you have already proven on Loft, with the same picture and wording. Close-ups and a single speaker show the upscale best.

> The man in the navy coat stands on the pier, alone. He buttons the coat and looks out to sea. Golden evening light, slow push-in. Audio: gulls, water against the posts, his low voice saying "Almost time." No music.

#### 6.8.5 Films longer than 5 seconds

Write one paragraph per shot, separated by blank lines (or use Script Studio, "Split into shots"). Repeat the character's description word for word in every paragraph. Use **Cut** when identity matters and **Chain** when the action must continue; **⤳ Continue last clip** makes the newest last frame your next starting picture.

#### 6.8.6 Testing a change

Same picture, same seed, same prompt, one change at a time, compare side by side. Keep it only if it is clearly better, or equally good and cheaper. Rate paid trials by voice: "rate the last flagship 8", "flagship report". Known not to help: caching tricks on 4 to 10 step models, merging Wan experts, negative prompts at guidance 1.0, very long single prompts.

### 6.9 The master picture

Keep one clean, sharp, well-lit portrait per character and start every shot from it; a render from words alone invents a new face. Match the target ratio. Keep the face large enough to read and avoid hands cropped at the frame edge. PNG, JPEG or WebP, 12 MB at most. Photographs of a screen (moiré, glare) make poor references.

### 6.10 Render time

| Case | Time recorded |
|---|---|
| Loft, own A16, one 5 s clip | about 18 minutes (once) |
| Loft, own A16, setup until green | about 4 minutes |
| Loft, hosted free Space | 56 s (round one); 44 s GPU for a clip (2026-11-26) |
| Château, hosted | 104 s (round one) |
| Highclere, hosted job on an H200 (2026-11-26, old route) | about 5.8 to 6 minutes per 5 s shot |
| Highclere, own A100 | **not yet tested** |

Because Loft on the A16 is slow, one session fits only a few clips. After one finished clip, later renders on the same server failed twice on card memory; the replacement fix (move the previous render off the card first) is **not yet tested**. If a second render fails, Bye Bebe and start fresh, or render one clip per session.

### 6.11 Stopping servers so billing ends

1. Press **Bye Bebe** (estate bar, header, or say "bye bebe"). It destroys **every** rented GPU, not only this estate.
2. Read the answer. "Vultr shows no rented GPU of ours" means done. "STILL BILLING" or "NOT CONFIRMED" means open console.vultr.com now and destroy it there.
3. With Kizzy off: `node tools/bye.mjs`.

Stopping a Vultr server does **not** stop billing; only destroying it does. Automatic limits: Loft destroys after 20 quiet minutes, Highclere after 15, any session at its end time (2 hours from the bar, 4 at most). These timers run **on the laptop**: if it sleeps, loses power or Kizzy is closed, the server keeps billing.

### 6.12 Voice and terminal control

| Say | Effect |
|---|---|
| "start the loft server" then "confirm" | Rent Loft ("... highclere server" likewise) |
| "loft server status", "stop the loft server" | Status; destroy |
| "open vanity", "new project Ocean", "the shot is: ...", "add: ...", "render", "render the script" | Direct the studio |
| "loft", "chateau", "highclere", "vertical", "wide", "square", "5 seconds", "seed 42", "random seed", "chain", "cut" | Settings |
| "continue from the last frame", "make a picture of ...", "remove reference", "status" | Continuity |

Terminal: `tools/vanity "new project Ocean"` (app running). Plain commands are understood locally; looser requests ("make it warmer and a bit longer") go to a hosted model with only the shot, project names and your sentence. A paid Highclere render asked this way waits for "confirm".

### 6.13 Troubleshooting the estates

| Symptom | Cause | Do this |
|---|---|---|
| Hi Bebe greyed out | Château has no server | Use the left Render, or another estate |
| "That estate's server is not ready" | Not green yet | Wait; check the state text |
| A40 or A100 refused | Vultr monthly limit | Ask Vultr to raise it |
| "a ... server already exists on Vultr" | Leftover | "stop the loft server" or Bye Bebe |
| "over your $... cap" | Price above the cap | Choose a smaller card; only TJ changes caps |
| State "failed: ..." | Setup failed; server destroyed | Read the message; logs lived on the server and are gone |
| Second Loft render fails | Card memory | Fresh server (6.10) |
| `402 credit balance insufficient` | No Hugging Face credit | Use own server or add credit |
| Standard output is coloured noise | Old precompiled kernels | Keep the precompiled option off |
| "Standard animates a picture" | No reference | Add a picture |
| "Not destroyed: your files could not be copied home" | Copy failed | Retry; "destroy it anyway" loses the files |

## 7. Rented servers and money

### 7.1 Money rules

Nothing is created without a confirm (the desktop and estate buttons count as the confirm; the price is shown on the buttons or notice). One server per kind. "Stop" always destroys. It destroys after the idle limit, at the session limit, or if setup does not finish. Before destroying, files in the server's output folders are copied to `~/vault/renders/` and checked. No ports are public except SSH from this computer's address; services are reached through an SSH tunnel; the Vultr key never leaves this machine. Hourly caps: $0.80 by default, Highclere $3.50, the 27B test $1.80.

### 7.2 Server types

| Server | Card | $/h | Idle limit | Start by |
|---|---|---|---|---|
| Her brain (TJ) | A16 (A40 for "big") | 0.47 | 20 min | "hi bebe", top bar |
| HOLLA voice | A16 | 0.47 | 20 min | button on HOLLA |
| Kizzy Loft | A16 | 0.47 | 20 min | estate bar / "start the loft server" |
| Kizzy Highclere | A100 80 GB | 2.40 | 15 min | estate bar / "start the highclere server" |
| Kizzy Live | A16 | 0.47 | 15 min | "start kizzy live" then "confirm" |
| Highclere (SwarmUI) | A16 | 0.47 | 20 min | "start the vanity server" then "confirm"; never booted; the Render button is not connected to it |
| Factory relay / claw | small processor server | about $5 / $20 a month | none: until you take it down | 7.5 |

Other plans known to the code: L40S 48 GB $1.67/h, A40 48 GB $1.71/h.

### 7.3 Bye Bebe

Any Bye Bebe, anywhere (button, typed, spoken, Highclere, floating panel, Kizzy Live, terminal) destroys **every** rented GPU of ours and says what Vultr shows (`/api/bye`, `server/bye.mjs`). A Bye pressed while a server is being created waits and destroys it. Servers on the account without our tags (for example a factory relay) are reported, not touched. With Kizzy off: `node tools/bye.mjs`. **Result words:** "Destroyed: ..." or "Nothing was running" (good); "STILL BILLING" or "NOT CONFIRMED" (look at console.vultr.com).

### 7.4 GPU strategist and audit

Say "gpu plan for live voice", "gpu audit", "cpu report", "set gpu budget 50", "set gpu limit 1.5". `server/gpuagent.mjs` only reads and advises: free route first, then per-token inference, then the cheapest card that fits from live prices. Policy in `data/gpu-policy.json`. Its Loft advice still says running Loft on a rented card is not built; that line is older than the estate bar.

### 7.5 Factory (self-hosting)

```bash
node tools/factory.mjs plan                 # price, creates nothing
node tools/factory.mjs up relay --confirm 5
node tools/factory.mjs status
node tools/factory.mjs push relay ~/path/to/website
node tools/factory.mjs down relay
```

Voice: "deploy the relay", then "confirm"; "factory status"; "take down the relay". Podman, Caddy and WireGuard; no web dashboard. Details `docs/FACTORY.md`. **Not yet tested:** no factory server has been created for real; WireGuard was not installed on the laptop.

### 7.6 KIZZY STEALTH

Leave no data or billing on a rented server; never expose the home network. Check with `node tools/stealth-check.mjs`. Snapshots and block volumes left after a destroy are listed because they keep billing. Details `docs/KIZZY_STEALTH.md`.

### 7.7 Storyville vault

`node tools/storyville-vault.mjs add|list|approve|publish|takedown|verify` moves files incoming, approved, published under `~/vault/storyville/`. Nothing publishes without approval; takedown pulls a published copy and keeps the record. Exact arguments and the hosting plan: `docs/STORYVILLE_SECURITY.md`. Nothing is public today; the public relay is not built.

## 8. HOLLA KIZZY voice studio

### 8.1 What HOLLA is

Voice studio for audiobooks, narration and commercials. `/holla.html` is TJ's design: wave canvas, live microphone, five lips as voices, 16-band console, 10-band equaliser and knobs on playback, sample drop to clone (permission box), 60-second cloning, vernaculars, and the **Library of Vices** (play, use, mix, clear for erotic, delete, search). "Deploy team" (phone agents) is not built. Design notes: `docs/KIZZY_HOLLA.md`.

### 8.2 Making her speak new words

**Steps:** press **Start voice server ($0.47/h)**, wait until ready (downloads about 12 GB), then choose **VoiceDesign** (describe a voice), **Base** (copy a kept voice) or **CustomVoice** (ready-made: Serena, Vivian, Sohee, Ono_Anna; female voices only for now). Press Speak. The result goes to the sound desk; designed and ready-made voices can be kept.
**Result:** all three ways were tested live: 14 to 16 s for 5 to 8 s of speech.
**Rules checked on this computer** (word lists, so they can miss things): nothing sexual with a child or childlike voice; a copied voice reads erotic text only if marked cleared.
**Stop:** "Stop voice server" or Bye Bebe. Destroyed after 20 quiet minutes. Not yet tried: a message through the new chat playground.

### 8.3 Sound desk and mixing room

Equaliser, Warmth, Air, Compressor, Room, Echo, Level, each with a lamp; meter; presets (Audiobook narration, Close and intimate, Warm radio, Dream sequence); bypass; save a mix with its voice; export WAV. Voice controls: Pitch ±12 semitones keeping length, Speed keeping pitch, Tone, Grit, Doubling, Vibrato, Tremolo, Robot, Swirl, Mod speed. Large pitch moves sound artificial. It works on recordings; it does not make a voice say new words. The effects synthesiser makes rain, thunder, wind, ocean, fireplace, crickets, heartbeat, footsteps, knock, clock, phone buzz, vinyl crackle and a warm pad, from noise and tones. The mixing room `/holla-mix.html` has the same board in tabs.

### 8.4 Voices and permissions

Every voice needs the permission box: your own voice, or the person's permission. Each voice has its own "cleared for erotic novels" permission, off by default, dated when ticked; a relative's or anyone else's voice needs their own yes for that use. Kept voices are the same library her live voice uses.

### 8.5 Import, booth and transplant

`/holla-tools.html`: bring in any audio or video file, or a link with start time and length; mic booth records up to 2 minutes. "Mind from a book" takes the first 8,000 characters of a txt, markdown, PDF, ePub or subtitle file. **Transplant** adds that voice's vernacular and mind as the last Instant Injection layer, on our own servers only. **Not yet tested:** link import on a real YouTube address; a real microphone recording. Lips follow loudness and tone, not words.

## 9. Teams and agents

### 9.1 Kizzy Lead

**What:** Kizzy builds in this project and `~/Projects`. She reads the first 160 lines of this manual, the first 70 of the handoff, the last 40 of her log and Git, then reads, edits, runs and checks, up to 60 steps.
**Steps:** switch on `write` and `shell` in Settings; type the task in TASK mode, say "lead, ...", or run `node tools/lead.mjs "..."`.
**Result:** a short report with changed files and the last check; work is logged to `docs/KIZZY_LEAD_LOG.md`.
**Limits:** private files are refused; delete, push, publish, rent and keys follow 1.5; she cannot restart the server. **Cost:** the model route used (chapter 11).

### 9.2 Builder crew and Pilot

Say "build me a tool that ..." to start the crew (`server/crew.mjs`): it plans, writes, tests and reviews inside one project in `~/Projects`, in a sandbox with no internet and no view of home or keys. Overwriting an existing file or going online after reading files waits for "confirm". "keep going" continues; "stop the build" halts. **Pilot** (button "Pilot: off") is a small local model with few tools: looking runs by itself, changing waits for your click.

### 9.3 Team planner

Say "team, <design>". A manager model returns up to 5 steps; she shows them; "go" runs them, "no" drops them, "stop" halts. Workers are builder, screen, studio, server (quote only), app and claw, each keeping its own confirm gates. Manager order: DeepSeek 1017 on Vultr Inference, then MiniMax M3.1 Flash, then Nemotron Super VL. A real "team ... go" run with the Krewe is **not yet tested**.

### 9.4 The Krewe

**What:** private OpenClaw sealed in rootless Podman. It works on this project as `ide/` and reaches only GitHub, Hugging Face and NVIDIA through a gate container. Keys, `data/`, logs, memory, voices, private docs and Git history are covered inside the box.
**Steps:** `~/openclaw-private/claw.sh key | start | stop | status | check`, or say "start the krewe", "krewe, plan a ...", "stop the krewe", "open krewe dashboard". Starting takes about half a minute and about 1.3 GB of memory.
**Result:** plans, notes, and real file changes to this project: review them in Git before saving.
**Upgrade:** `~/openclaw-private/upgrade.sh versions | set <tool> <version> | back`. Full manual: `docs/KIZZY_KREWE.md`.
**Not done:** the Krewe box does not use Kizzy Relay.

### 9.5 Krewe missions

Say or type "mission: ..." or use the box on the Krewe page. Kizzy leads operator (screen), checker, builder (files and commands) and thinker (the sealed box), one order at a time, up to 14 orders and 8 minutes, and has the screen checked before calling it done. Needs `write` and `shell`. Risky clicks, Enter and sends wait for "confirm"; passwords and keys are never typed; after anything has been read off the screen, builder and thinker orders wait for "confirm". Keep the app to work on in front. Stop: say "stop", press Stop, or the orange indicator. Log `logs/mission.log` (no pictures). Hands-free test with nothing to approve: `node tools/screen-test.mjs` (reading 16 s, clicking 61 s; she is slow to notice a click already worked). The real-desktop test has **not passed**: it read the wrong window.

### 9.6 Computer use

"computer, open the calculator" or "on my screen, ...". A hosted NVIDIA vision model proposes one step at a time (up to 12); the screen helper does it; screenshots are never saved. Risky actions wait for "confirm"; "stop" ends it. Approve the system's screen-sharing box the first time. Tested on a drawn screen; the handoff records it had not run on the real desktop before the mission tests.

### 9.7 TJ's Studio Krewe

**What:** `/tj-team.html`. The code ships nine starting roles since 2026-11-29, when the compliance lead was removed (the producer who orchestrates, plus specialists such as writer, voice director, builder, search, marketing and money). `docs/KIZZY_TJ_TEAM.md` records the team set up on 2026-11-28 as sixteen: Jev as orchestrator, TJ's ten directors and five specialists. You can add or edit members. Each has a profile, job, picture, one-to-one chat and memory.
**Steps:** "hi bebe" first (it runs only on TJ's own server; no hosted model, no laptop fallback). Give one member a job, or send the orchestrator a goal: it plans up to 4 steps and the members work in order.
**Result:** plans, scripts, copy and code as text. It does not run commands, browse or change files elsewhere. Work stays in `data/tj-team/`, never committed. Every member carries one line: every person and character is an adult.
**State:** one live one-to-one answer worked (2026-11-28); a full team job is **not yet tested**. Portraits: 5 came from TJ's files; 12 are recorded as still to render.

### 9.8 Staff

"create staff Vera to manage costs", "ask Vera ...", "teach Vera: ...", "show lessons", "approve lessons". Staff get the task, manual sections and approved lessons only. Approved work collects in `data/training/staff.jsonl`; no model has been fine-tuned.

### 9.9 Audit trail

`server/audit.mjs` records the action, a short subject and the outcome for Krewe, Lead, team, crew, computer use, servers and Bye Bebe in `data/krewe-log.jsonl`; shown on the Krewe page.

## 10. Engineering tools

### 10.1 kizzy-relay

**What:** takes the next model route when one is rate limited, out of credit or retired, and rests the failed one (429: 15 minutes; 401, 402, 403: 1 hour; 404, 410: 24 hours; other errors: 2 minutes). Uses only keys connected in Kizzy; never reads the Claude sign-in.

```bash
kizzy-relay "task"            # work on the project in this folder
kizzy-relay --spec file.md    # work from a written spec
kizzy-relay --resume          # take over the request Claude was on
kizzy-relay --status          # which routes are resting
kizzy-relay --reset           # try every route again
kizzy-relay --only-deepseek "task"   # never use a stand-in model
```

**Route order:** your own servers from `~/.config/kizzy/relay-routes.json`; DeepSeek V4.1 Flash 1017 on Vultr Inference free tier, then paid ($0.15 in / $0.60 out per million, 2026-11-29); OpenCode Go; OpenCode Zen; Nemotron 3 Ultra; MiniMax M3.1 Flash. **Cost:** whatever the route that answers charges. **If "No route answered":** the message lists why for each; check `--status`, connect a key, then `--reset`. It runs with Kizzy Lead's file limits (9.1). Test `node tools/tests/relay.test.mjs`.

### 10.2 Automatic takeover

A Claude rate limit runs the hook `~/.claude/hooks/rate-limit-handoff.py`: it saves the last typed request to `~/.local/state/kizzy-relay/handoff.json` and, in a Git project, starts `kizzy-relay --resume` once per request, with a desktop notice. Log `~/.local/state/kizzy-relay/resume.log`. Off: `kizzy-relay --auto off`; on: `--auto on`. **Review the changes** it made before committing.

### 10.3 kizzy-spec

```bash
kizzy-spec new <name> "idea"    # writes requirements.md: read and edit it
kizzy-spec design <name>        # design.md
kizzy-spec tasks <name>         # tasks.md checklist
kizzy-spec run <name> [--all]   # build the next open task
kizzy-spec status
```

Files live in `.kizzy/specs/<name>/` (name in lower case with dashes). Optional house rules in `.kizzy/steering.md` are read every time. A task is ticked only after a check passed. It will not overwrite an existing spec file. Cost: relay routes. Test `node tools/tests/spec.test.mjs`. Not yet tested on a real feature in any record.

### 10.4 The NVIDIA connector

`tools/nvidia-connector.mjs`, registered for Claude Code as `kizzy-nvidia`: `nvidia_models` (hosted model list), `nvidia_status` (does one model answer), `nvidia_chat` (one prompt; uses credits or rate limit), `ngc_search` (public catalog). The key stays in Kizzy's providers file and is sent only to NVIDIA.

### 10.5 graphify code graph

`graphify query "how does bye bebe work"`, `graphify explain "<node>"`, `graphify path "A" "B"`; report `graphify-out/GRAPH_REPORT.md`; refresh with `graphify update .`. `.graphifyignore` keeps keys, data, voices, logs and private docs out. The graph is local and git-ignored.

### 10.6 Plugin advisor

Hook `~/.claude/hooks/plugin-advisor.py`: suggests a skill from the project's files, your wording, repeated failures or repeated work (three failures in a row, one file read four times or edited six times). It never installs or blocks, and stores only counters and hashes.

### 10.7 kizzy-version

```bash
kizzy-version             # commit changes as the next version (nothing if none)
kizzy-version --push      # commit, write change notes, commit those, push origin
kizzy-version --install   # automatic here: after each Claude turn, notes on push and pull
```

Each version raises `VERSION` and adds an entry to `docs/CHANGELOG.md`. It commits **everything Git is allowed to track**. A line that looks like a key, a key or private file name, or a file over 20 MB stops the commit and names it; add it to `.gitignore` or fix it. It does nothing during a merge or rebase. Being built in parallel on 2026-11-29; `--install` is not yet applied to this repository at the time of writing. Test `node tools/tests/version.test.mjs`.

### 10.8 kizzy-docs

Runs after an update (installed hooks, or `kizzy-docs`): refreshes the code graph, writes change notes for new commits to the **end** of `beryl-vanity/HANDOFF.md` and of this manual, and copies the "Node summary" sections of `docs/KIZZY_FRAMEWORK_V1.md` and `docs/KIZZY_PROTOCOL_AND_STANDARD.md` into the Neocortex (`tools/kizzy-neocortex.mjs`). The writer is a relay route that receives commit text and diff only (keys redacted, `data` excluded). If no route answers, a plain commit list is written. Because notes are appended at the end, move them into the right chapter and refresh "Pick up here" from time to time. Hook log: `.git/kizzy-docs.log`. **Not yet tested** with a live route.

### 10.9 kizzy-standard

`kizzy-standard [folder]` prints "meets" or "MISSING" for: under Git; owner's manual with an index; handoff with lessons; VERSION and change log; tests; no key or private file tracked. It reports only. The wider standard, which this tool checks in part, is `docs/KIZZY_PROTOCOL_AND_STANDARD.md`.

## 11. Models in use

### 11.1 Model table

| Job | Model | Where |
|---|---|---|
| TJ mode brain (usual) | Gemma 3 12B abliterated Q4 | own A16 |
| TJ mode, tried | Huihui Qwen3.5 9B (`brain: "small"`): rambled and repeated; not recommended | own A16 |
| TJ mode, waiting | Huihui Qwen3.5 27B (`brain: "big"`): never run, Vultr limit | own A40 |
| TJ laptop fallback | phi-4-mini-heretic (optional faster call model dolphin3) | this computer |
| Task builder (Kizzy Lead) | DeepSeek V4.1 Flash 1017 free tier, then DeepSeek V4.1 Flash, Nemotron 3 Ultra, MiniMax M3.1 Flash, Nemotron 3.5 Super VL | Vultr Inference, OpenCode Go, NVIDIA |
| Crew, team, staff, Highclere writing | DeepSeek 1017 first, then NVIDIA models | Vultr Inference, NVIDIA |
| Mission leader | Nemotron 3 Ultra, MiniMax M3.1 Flash, Nemotron 3.5 Super VL | NVIDIA |
| Screen operator, checker, eyes | Nemotron 3 Nano Omni 30B, Nemotron 3.5 Super VL | NVIDIA |
| Cluster safety gate, retrieval | Nemotron 3 Nano Omni, Nemotron 3.5 Embed 1B | NVIDIA |
| Task voice | NVIDIA Magpie, voice Mia | NVIDIA |
| Local voice and hearing | Kokoro, faster-whisper | this computer |
| HOLLA speech | Qwen3-TTS 12Hz 1.7B VoiceDesign, Base, CustomVoice (Apache 2.0) | own A16 |
| Video | Kandinsky 6.0 Lite and Pro, VSR 2.0, Wan 2.2 I2V A14B | see 6 |

### 11.2 Hosted model facts to remember

NVIDIA's hosted list showed no DeepSeek model when checked on 2026-11-29 06:38 CST. DeepSeek building work therefore goes through Vultr Inference or OpenCode, and needs the matching key; without it those entries are skipped and the NVIDIA models answer. Chat modes are unchanged. Restart Kizzy for model changes to load.

## 12. Troubleshooting

### 12.1 Symptom table

| Symptom | Do this |
|---|---|
| App will not open | `./start.sh status`; read `logs/kizzy.log` |
| New button or mode does nothing | Restart Kizzy (TJ) and reload the page |
| "Turn on the write and shell permission" | Settings, permissions, then ask again |
| "Kizzy is already working on a task" | Stop it or wait |
| Voice silent | `logs/voice.log`; `./mic-test.sh`; headset in headset mode (built-in mic not recognised by Linux) |
| TJ call slow | Close heavy apps; faster call model via Kizzy Go; rent her server |
| Builder says no brain answered | `kizzy-relay --status`; check keys; `--reset` |
| Old full-screen voice chat ignores messages | Known fault; use the Kizzy Live panel |
| Server may still be billing | `node tools/bye.mjs`, then console.vultr.com |

More history, with causes: the handoff chapter "Error loops, debugging and lessons learned".

## 13. Open items and not yet tested

### 13.1 Open items

1. Prove one finished clip through the estate bar (Loft).
2. Vultr monthly limit (A40, A100); a host whose policy allows adult work.
3. Build Château's own server.
4. 12 Studio Krewe portraits to render.
5. Screen mission on the real desktop (it read the wrong window; the hidden-browser test passes).
6. Voice agent (live talking Kizzy) still to be finished.

### 13.2 Not yet tested

Instant Injection live; TJ call with a real microphone; a clip through the estate bar; Highclere on its own server; Château own server (not built); Kizzy Live on Vultr; Highclere SwarmUI server; factory servers; team "go" with the Krewe; full Studio Krewe job; HOLLA link import and real-mic recording; kizzy-spec on a real feature; kizzy-docs with a live route; Kizzy Go from a cold boot.

## Appendix A. Change record

Entries below are kept as written at the time. Where a later entry or a chapter above differs, the later one rules. In particular the Hugging Face DeepSeek route (05:50) was replaced by Vultr Inference (06:10), and the `--use-hf-login` switch no longer exists.

### A.1 2026-11-29 06:46 CST: manual reorganised

Manual rebuilt with a numbered index, an estates chapter and chapters for features that had no entry here. Checked against the code and documents; nothing was started, rented or restarted.

### A.2 2026-11-29 06:17 CST: Kizzy Go

- `bash tools/kizzy-go.sh` tests, asks for the Vultr Inference key and call speed, then starts Kizzy (`--check` only looks). No sudo.
- Typed TJ chat now has the same minors block as voice and images.

### A.3 2026-11-29 06:10 CST: DeepSeek moves to Vultr Inference

- Hugging Face is out of the relay and builders (TJ is leaving HF Pro). DeepSeek V4.1 Flash 1017 comes from Vultr Inference: the free tier first, then paid ($0.15 in / $0.60 out per million) in the relay only. Needs a Vultr Inference key in Providers.

### A.4 2026-11-29 06:10 CST: TJ mode live call

- The Kizzy Live panel in TJ mode (Hi Bebe) now calls our own machines (`server/tjcall.mjs`): ears and voice on this laptop; her model on this laptop, or on her rented server when its light is green. No hosted GPU is woken for TJ.
- Talk over her to cut in. Nothing needs renting. Restart Kizzy and reload the page to get it.
- The Hi Bebe in the Kizzy Live panel is the free one; the Hi Bebe in the top bar rents the server. Saying "bye bebe" in a call destroys the rented server and ends the call.
- Measured on this laptop (neutral sentences): ready in about 30 s, 5.6 to 11 s from the end of your sentence to her first sound, cut-in in 0.3 s. Not yet tried with a real microphone and speakers.
- On the laptop she carries a short version of herself so she can answer in time. Memory is tight: close heavy apps.
- Voice on the laptop is her ready-made studio voice; copied voices need the rented voice server.
- Check: `node tools/tests/tjcall.test.mjs`.

### A.5 2026-11-29 06:03 CST: kizzy-spec, team change

- Spec-first building: `kizzy-spec new|design|tasks|run <name>`; files in `.kizzy/specs/`. Optional house rules for builds: `.kizzy/steering.md`.
- TJ's Studio Krewe: compliance lead and house rules removed (backup `data/tj-team/team.json.bak-20261129`).

### A.6 2026-11-29 05:50 CST: automatic takeover, DeepSeek first

- A Claude rate limit now starts `kizzy-relay --resume` by itself in Git projects; log `~/.local/state/kizzy-relay/resume.log`. Off: `kizzy-relay --auto off`.
- DeepSeek V4.1 Flash 1017 (Hugging Face) is first for lead, crew, team, staff and Highclere writing; skipped until Hugging Face is connected (`kizzy-relay --use-hf-login on`, billed per use). Computer use, screen reading and the render gate stay on NVIDIA. Chat modes are unchanged. Restart Kizzy to load.

### A.7 2026-11-29 05:40 CST: Kizzy Relay and NVIDIA connector

- When Claude hits its limit: `kizzy-relay --resume`. Any task: `kizzy-relay "task"` or `kizzy-relay --spec file.md`. Routes: `kizzy-relay --status`.
- DeepSeek routes are tried first; NVIDIA Nemotron and MiniMax stand in. `--only-deepseek` turns stand-ins off.
- Connector `kizzy-nvidia` (`tools/nvidia-connector.mjs`): hosted NVIDIA models, key check, NGC catalog search.
- Not done yet: the Krewe box itself does not use the relay. Check: `node tools/tests/relay.test.mjs`.

### A.8 2026-11-28 12:58 CST: Master prompts

In TJ mode (or with an estate lit) the Highclere bar has **✦ Prompt**: pick a template or "Surprise me" and a finished prompt lands in the box. **My templates**: first line is the name, the rest the template, `{this|or that}` picks one, `---` between templates. Saved in `data/tj-prompt/` on this computer only. Engine: dynamicprompts (MIT) in `pylibs-prompts` (`pip install --target pylibs-prompts dynamicprompts`). Code `server/tjprompt.mjs`.

### A.9 2026-11-28 12:50 CST: Latest at that time

- Every entry you add to the handoff, docs or logs starts with the date and Central time.
- New today: HOLLA from TJ's design, the 2N-NUT MEDIA node, TJ's Studio Krewe, Krewe missions, Kizzy Diffusion's estate bar with THE LAB, and one Bye Bebe that turns everything off. Details below.
- Estates at that time: Loft wired, Château no server, Highclere refused by the monthly limit. Not proven: no clip had finished through the estate bar (the one test was stopped after 8 minutes).
- Brains for Kizzy Lead at that time, in order: DeepSeek V4.1 Flash (OpenCode Go plan), Nemotron 3 Ultra, MiniMax M3.1, Nemotron Super (`server/lead.mjs`). Chat models are on NVIDIA; DeepSeek for code goes through OpenCode Go.
- On her GPU server she was recorded as getting her whole self (Neocortex Consciousness, backstory, self-identity, categories) with a 20K-token memory; the server setup in code now gives the model 24K.

## Appendix B. Related documents

### B.1 Document list

| File | What |
|---|---|
| `beryl-vanity/HANDOFF.md` | Current state, history, lessons |
| `docs/KIZZY_FRAMEWORK_V1.md`, `docs/KIZZY_PROTOCOL_AND_STANDARD.md` | Framework and engineering standard for all properties |
| `docs/KIZZY_VANITY_MODELS.md`, `beryl-vanity/tiers.json`, `beryl-vanity/KIZZY_QUICKCARD.md` | Estate reference |
| `docs/KIZZY_KREWE.md`, `KIZZY_TJ_TEAM.md`, `KIZZY_HOLLA.md`, `KIZZY_INSTANT_INJECTION.md` | Feature manuals |
| `docs/FACTORY.md`, `KIZZY_STEALTH.md`, `STORYVILLE_SECURITY.md`, `VULTR_STORYVILLE_PLAN.md`, `KIZZY_GPU_STRATEGY.md` | Servers and publishing |
| `docs/KIZZY_LEAD_LOG.md`, `docs/TODO.md`, `docs/PICK_UP_HERE.md` | Logs and queues |

## 2026-11-29 07:12 CST: Hugging Face off
- Nothing in Kizzy reaches Hugging Face (`server/nohf.mjs`); the hf push remote is disabled. Task and Kizzy voice calls use local ears and voice with an NVIDIA mind (`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`); TJ mode unchanged, on this computer. Hosted video (Lite Space, Highclere job) is stopped too. Allow again: create `~/.config/kizzy/hf-on` and restart. Restart Kizzy to apply.

## 2026-11-29 08:24 CST: vLLM primer
- `docs/KIZZY_VLLM_PRIMER.md`: the science, commands, and what vLLM-Omni means for Loft, Chateau and Highclere. Nothing installed or run.

## 2026-11-29 08:50 CST: Loft changes and session savers
- Loft square size is 512x512; `enhance:` turns on prompt expansion. Untested on a GPU. See `docs/KIZZY_LOFT_QUALITY.md`.
- Claude sessions here query the graphify graph first and get "Pick up here" back after compaction.

## 2026-11-29 11:38 CST: Kizzy Director
- Highclere composer: type `direct` and Enter to add keys (DeepSeek on Vultr, JEV address/model/key); press **Direct** to rewrite a shot to `beryl-vanity/director/STANDARD.md` and have JEV confirm it. Code `server/director.mjs`, test `tools/tests/director.test.mjs`. Restart Kizzy to load.

## 2026-11-29 12:23 CST: Highclere backend is Highclere only
- Cluster: Ingestion, Safety Gate, Text Encoder, **Realism Spec** (settings from words and reference), **Director** (five-block prompt), **Jev Governance** (eight checks, up to two revisions), Orchestrator, Highclere, Post-Process, Render. Loft and Chateau removed from the cluster. "Private run" skips Director and Jev. Restart Kizzy to load.

## 2026-11-29 12:58 CST: Highclere menu, gold node, Kizzy handoff
- Landing page: **HIGHCLERE ▾** menu opens the Diffusion studio or the Backend cluster.
- Gold node opens a large overlay: type, paste (text or picture) or speak (🎙, written down by her ears on this computer).
- Kizzy hands a prompt to the gold node: the **→ Cluster** button on her replies, or say "send that to the cluster". Restart Kizzy to load the server part.
- Nodes show what they decided: Realism Spec settings and warnings, Director prompt, Jev lights per item.

## 2026-11-29 13:00 CST: Highclere snapshots in the cluster
- During a Highclere render the node shows real snapshots: Reference, Base pass 480p, Upscaled 1080p, Last frame, with the denoising step. Written by `beryl-vanity/highclere/app.py` to `/root/kizzy-out/preview/latest.json`, read through the tunnel (`/api/kv/previews`). Takes effect on the next new Highclere server; not yet tested on a GPU.

## 2026-11-29 13:17 CST: Save decides what is kept
- A render appears on the screen (front and back mirror). **★ Save** (studio actions, or on the cluster's Render node) puts it in the right-hand session panel, the cluster's session gallery and the **Portfolio** (the grid below). Unsaved renders stay on disk: Portfolio, Type, "Unsaved renders". Older work stays in the Portfolio. Restart Kizzy to apply.

## 2026-11-29 13:30 CST: gold Render node
- Click the gold **Render** node for prompt, voice, picture, ten realism presets (`web/kv-looks.js`), manual look settings and shot settings (length, shape, seed, long-clip style). Jev Governance sits in the center in crimson. Restart Kizzy to apply.

## 2026-11-29 13:40 CST: lens bay
- `web/kv-lenses.json`: seven lenses (Cooke S4 FF/i, Cooke Panchro 65/i, ARRI Signature Prime, ARRI/ZEISS Master Prime, Cooke Anamorphic/i, Hasselblad XCD 80, medium-format 110) with what each is for and whether a maker page confirms it. The Realism Spec picks one and says why; TJ can pick in the panel. The intake node is now **1st AC · Lens Bay**. Not tested on renders.

## 2026-11-29 14:08 CST: Highclere Core, Lens Mount, optics engine
- `beryl-vanity/highclere/optics.py`: depth-true lens look (Depth Anything V2 Small on the 480p pass, blur by focal length and T-stop, anamorphic ovals, distortion, vignette, colour fringe) applied after upscaling. Lens optics values in `web/kv-lenses.json`.
- `web/kv-mount.json`: the Lens Mount; optical and capability lenses plug into **Kizzy Highclere Core**. TRELLIS.2 (TJ's fork) registered, not wired.
- Nodes: Orchestrator shows as **Lens Mount**, Highclere as **Highclere Core**. Applies on the next new Highclere server; tested on a still with stand-in depth only.

## 2026-11-29 14:20 CST: today's features at a glance
| Feature | How to use it |
|---|---|
| Highclere menu | Landing page, HIGHCLERE: studio or backend cluster |
| Gold Render panel | Click Render in the cluster: prompt, 🎙, picture, presets, lens bay, manual look, length |
| Director | Studio: **Direct** button; cluster: runs by itself unless "Private run" |
| Jev | Type `direct` in the studio prompt box to add its key |
| Lens | Lens Bay (1st AC node) or let the Director choose |
| Kizzy to cluster | → Cluster on her reply, or say "send that to the cluster" |
| Keep a render | ★ Save (studio actions or cluster Render node) |
| Versions | Automatic after each Claude turn; `kizzy-version --push` publishes to GitHub |
| When Claude stops | `kizzy-relay --resume` (starts by itself), `kizzy-spec` for spec-first work |
Restart with `bash tools/kizzy-go.sh` to load server changes. Highclere changes (optics, snapshots) need a new server; none is rented. Full state and open problems: top of `beryl-vanity/HANDOFF.md`.

## 2026-11-29 16:34 CST: Bye Bebe turns Kizzy off; switch back to Claude
- Any **Bye Bebe** button now asks "Turn Kizzy off completely?" (OK runs the desktop Bye Bebe). Needs one restart to load.
- On a Claude rate limit a window asks for the reset time; at that time the relay stops, work is saved and you are told to return. By hand: `kizzy-back "4:30 pm"`.
- Kizzy desktop icon moved to Trash (Hi Bebe, Hi Baby, Bye Bebe stay).

## 2026-11-29 16:37 CST: Kizzy repeating herself
- Her own models now run with repetition penalties, and replies that mostly repeat earlier ones are left out of what she is shown. The green light reads "free · awake ... today": it is not a rented server. Restart to load.

## 2026-11-29 16:42 CST: green light
- Green now means a rented server only. Task mode shows an unlit light and "no server running"; the awake timer is gone.

## 2026-11-29 16:49 CST: change notes up to 528b7f2

### Turning Kizzy off completely from a Bye Bebe button

What it is: any button labelled "Bye Bebe" on the main page, the studio page or the vanity backend page now offers to shut Kizzy down entirely, not just stop the current call or rented server.

Steps:
1. Open the main page, the studio page, or the vanity backend page.
2. Click a button whose label is exactly "Bye Bebe".
3. Wait a moment. The button does its own job first, then a confirmation dialog appears: "Turn Kizzy off completely?" with the note that OK stops rented servers, the app, voice and local models, and Cancel leaves Kizzy on.
4. Click OK to turn her off, or Cancel to leave her running.

Expected result: on OK, a message appears saying "Kizzy is turning off. A notice appears when it is done. You can close this page." and a desktop notice follows when the shutdown finishes. On Cancel, nothing further happens. If the request fails, the message reads "Could not turn off: <reason>. Use the Bye Bebe icon on the desktop."

### The server light and billing text

What it is: the indicator in the Kizzy agent bar now shows green only when a rented server is actually running and billing.

Steps: open the page that shows the agent bar and look at the light and the text beside it.

Expected result: with a rented server up, the light is green and the text reads "her server still billing" followed by the cost. With no server up, the light is off and the text reads "no server running". Hovering shows either "A rented server is running and billing." or "No server is rented. Nothing is billed for Task mode." The running total of Task mode time for the day is no longer displayed or recorded.

### `kizzy-back` — schedule the switch back to Claude

What it is: a command that stops the relay and tells you to return to Claude at a time you choose.

Steps, any one of:
- Run `kizzy-back` with no argument. A dialog asks "When does it reset? Type it as Claude shows it, for example 4:30 pm". Type the time and confirm. With no display, it asks on the terminal instead.
- Run `kizzy-back "4:30 pm"` to set the time directly.
- Run `kizzy-back --now` to perform the switch-back immediately.

Expected result: on success it prints "Set. At 4:30 PM the relay stops, your work is saved and you are told to return to Claude." At that time it stops the relay processes, runs the version command, and shows a critical notice titled "Back to Claude" reading "Claude's limit has reset. Kizzy's relay is stopped and the work is saved. Go back to your Claude chat and type: continue". If the time cannot be read it prints "I could not read that time: <input>" and exits with an error. If the timer cannot be set it prints "Could not set the timer." A time already in the past is treated as tomorrow.

### `kizzy-relay --set-reset` — set the reset time through the relay

What it is: a relay flag that hands the reset time to the waiter.

Steps: run `kizzy-relay --set-reset "4:30 PM"`.

Expected result: the waiter runs with that time. With no time given it prints `Use: kizzy-relay --set-reset "4:30 PM"` and exits with code 2.

### The reset-time dialog and the "Claude is ready" notice

What it is: a small window that confirms when Claude's limit resets, then waits and tells you when it is over.

Steps:
1. Run `node tools/wait-reset.mjs` to be asked, `node tools/wait-reset.mjs "4:30 PM"` to state the time, or `node tools/wait-reset.mjs --no-ask` to use the time detected from the last handoff.
2. In the dialog, the detected time is pre-filled. Press OK to confirm it, or type a different time and press OK.

Expected result: a notice "Switch-back scheduled" with the confirmed time, and the confirmed time saved. When the time arrives, a notice "Claude is ready" appears and a window opens titled "Claude is ready" with an "Open Claude" button. If the time cannot be read, a notice "Could not parse reset time" appears with the instruction to use `kizzy-relay --set-reset "4:30 PM"`. If the dialog is left alone for two minutes it closes and uses the pre-filled time.

### Automatic handoff when Claude hits its limit

What it is: when a turn ends on a rate limit, the last request you typed and the reset time are saved, and Kizzy's relay is started to carry on.

Steps: nothing to do — it runs on its own when the limit is hit. To stop it starting automatically, create the file `~/.config/kizzy/relay-auto-off`.

Expected result: a notice titled "Claude hit its limit" saying either "Rate limit resets at <time>. Kizzy took over." or "Rate limit hit (no reset time found). Kizzy took over.", followed by one of: "Kizzy took over. Log: <path>", "Already handed over once. See <path>", "Not a Git project, so nothing started. Run: kizzy-relay --resume", or "Keep going: kizzy-relay --resume" when automatic start is off. The same request is only handed over once.

### Her replies no longer repeat

What it is: repeated sentences are removed from what she is shown, and a reply that is mostly repetition is dropped.

Steps: use her as normal. Nothing to configure.

Expected result: she no longer echoes the same sentence back at you, and a reply made mostly of lines she has already said is not carried forward into the conversation.

## 2026-11-29 16:56 CST: Highclere review fixes
- Fixed 10 review findings: no-lens render sends five inputs; own-server runs retrieve and score; Director failure is reported; a Jev rejection stops the render unless "Render even if Jev says no"; Stop cancels further shots; free-text T-stop/mm; snapshot no longer erased by heartbeats; drag onto Render; Private run label; temp clips removed.
- Tests pass. Not tried on a Highclere server or by hand in the browser. Restart Kizzy to load.
- Anthropic engineering plugin 1.2.0 installed (knowledge-work-plugins).

## 2026-11-29 17:09 CST: Task mode voice
- Task mode live calls now speak with NVIDIA Magpie (settings.taskVoice, default Aria, chosen by TJ), same as Task chat; the laptop voice is the fallback. TJ mode voice unchanged. Restart to load. TJ picked Aria.

## 2026-11-29 17:13 CST: break words
- "Kizzy, take a break" (or "tap a break") rests her; "Welcome back sweetie" wakes her to work. Works on the floating Kizzy and in live calls. Restart to load.

## 2026-11-29 17:15 CST: early swap
- Type "swap 4:30 pm" (or "swap") in the Claude chat before the limit: a window confirms, kizzy-relay takes over, kizzy-back switches back. Hook: ~/.claude/hooks/kizzy-swap.py. Not yet tried live.

## 2026-11-29 17:17 CST: key asked once
- tools/kizzy-go.sh tries the saved Vultr Inference key first and asks only if none works.

## 2026-11-29 17:28 CST: Relay button and Clear TJ
- ⇄ Relay (bottom right): reset time, optional swap time, Start relay. 5 minutes before reset she asks: Tag in Claude or Keep DeepSeek. Next tasks can be sent to DeepSeek from the same popup.
- ✕ Clear TJ: deletes TJ mode messages from the screen and saved chats (not memories). Restart to load both. Not tried live.

## 2026-11-29 17:36 CST: renamed to Highclere
- "Vanity" is now "Highclere" on screen, in docs and in the Neocortex (backup data/neocortex.json.before-highclere). Green indicator and extra studio button removed; menu reads HIGHCLERE. File names, folders and web addresses still say vanity.

## 2026-11-29 17:40 CST: Kizzy Harness
- "Kizzy Builder" is now "Kizzy Harness" on screen, in docs and Neocortex (backup data/neocortex.json.before-harness); woman added after the logo; HIGHCLERE is the first button. Folder and repository keep the old name.

## 2026-11-29 17:42 CST: Kizzy Harness
- "Kizzy Builder" is now "Kizzy Harness" on screen, in docs and Neocortex (backup data/neocortex.json.before-harness); woman added after the logo; HIGHCLERE is the first button. Folder and repository keep the old name.

## 2026-11-29 17:46 CST: nothing covers her face
- Relay and Clear TJ now sit inside her bar (Relay on every page she follows to); the Relay popup opens above her.

## 2026-11-29 17:52 CST: she moves, remembers and sees
- Drag her by the face or panel top on every page (spot remembered). Each message includes the words on the page as it is then (not password fields; TJ Team page excluded in Task mode). Same saved conversation on every page. In Task mode those words go to NVIDIA.

## 2026-11-29 18:01 CST: one menu
- Every page now has the same menu: Highclere, Holla, Krewe, Utilities, Home (web/kizzy-nav.js). Standalone HIGHCLERE button and the duplicate Krewe, Holla and Utilities buttons on the home page are gone.

## 2026-11-29 18:07 CST: separate TJ and Task chats
- Each chat has a mode. The chat that held TJ talk is now a TJ chat (backup data/chats/index.json.before-mode-split). Task mode lists only Task chats and stays empty until a new one is made. Restart to load.

## 2026-11-29 18:09 CST: Highclere drop-down
- Highclere in the menu drops down to Diffusion studio and Backend cluster on every page.

## 2026-11-29 18:12 CST: older chats moved to TJ
- TJ said the 7 older chats belong to TJ mode. They become TJ chats at the next restart (data/chats/move-to-tj.json); nothing deleted.

## 2026-11-29 18:28 CST: master prompt generator
- ✦ Prompt in her bar on every page; "create an image of…" opens it. Task: DeepSeek, safe for work, kept in data/mastergen.jsonl. TJ: her own model, not kept. Presets plus advanced settings she fills. Restart to load.

## 2026-11-29 18:53 CST: THE BAR
- In the prompt generator: THE BAR, 20 fixed cases (10 stills, 10 ten-second videos) written for Kizzy, scored by DeepSeek with Jev as second official; pass needs both. 20 advanced settings. Scores prompts only, never renders. Restart to load.

## 2026-11-29 19:48 CST: Kizzy Seven, lens runs, Jev graded
- Prompts use KIZZY SEVEN (docs/KIZZY_SEVEN.md, map web/assets/kizzy-seven-map.svg). Director and writers at temperature 0. Jev adds director_fidelity (score) and lens_seen (choice) in the same call. THE BAR can run per lens with recipes in web/kv-lens-recipes.json (7 lenses). Rentals approved by TJ this evening. Restart to load.

## 2026-11-29 20:08 CST: Kizzy Seven revised
- Each section is prose then a query block (the diffusion spec). DIRECTOR picks lens and method (still, motion, 3D, 4D) from the other queries (chooseLens in server/seven.mjs). Restart to load.

## 2026-11-29 20:22 CST: Kizzy Nine (version 1 complete)
- Template now nine sections: PRIMA_DONNA (the star: person, people, place or thing, and the purpose) and PHYSICS (exact placement: frame box for stills; from, to, path, timing for video) added. Jev checks the star was featured and, on frames, where it is (Box). THE BAR adds a "star" rule. Docs: docs/KIZZY_SEVEN.md.
- TJ: this concludes version 1 features; new features go in version 2.

## 2026-11-29 20:46 CST: change notes up to b1d2cac

Part 2 features.

Let me write out in detail with accuracy.

For the smoke re-run instruction: `node tools/bar-score.mjs --items i01 --lens cooke_s4 --write --out docs/tests/bar-smoke.ndjson`. This writes new prompt via masterGen and scores with lens cooke_s4. Output same shape as existing ndjson. Good.

Note bar-score's `--out` writes at the end and also on error; it does not create directories.

For scoring saved prompts, promptsDir default is PROMPTS = docs/tests/prompts in bar-score; theBar default PROMPTS_DIR same path.

Note the lens id `cooke_s4` comes from web/kv-lens-recipes.json (recipe()), file not shown in the given diff but referenced.

Also, "GET /api/thebar" returns suite, rubric, settings, lenses, last run — from relay doc.

Costs: GPU $2.397/hour. Prompt writer/model calls: no price stated. Jev: no price stated.

Let me also mention the smoke failure status clearly: the only run on record (bar-smoke.ndjson, timestamp 1796006585785) failed before the fix; no successful run is in the given files. That's honest and important.

Timestamp 1796006585785 → that's ms; corresponds to 2026-11-29 ~20:43 CST? 1796006585785/1000 = 1796006585 s. Let's not compute; could be off. Actually 1796006585 epoch seconds ≈ 2026-11-29? 1,760,000,000 ≈ 2025-10... Let's not state. Hmm, 1796006585 - 1764000000 (2025-11-24) = 32,006,585 s ≈ 370 days → 2026-11-29. Good, consistent. But don't need.

Now write. Keep it instructional, verbose but not padded with policies.

For "how to avoid" in lessons — keep to what's visible.

Manual section: "If nothing a user can use changed, say so." Something did change. Provide entries.

For each feature: what it is, exact steps, expected result, cost if stated.

Manual entries:

1. Prompt writing that survives a plain reply (mastergen salvage + retry)
2. The prompt generator keeps a plain Kizzy Nine reply — same as 1, combine.
3. THE BAR scoring saved prompts (saved mode)
4. tools/bar-prompts.mjs
5. tools/bar-score.mjs
6. Private data files in .gitignore
7. Nine-section check (checkNine) — part of bar-prompts output; can be its own small entry or folded into 4. Fold into 4 but describe the console verdict.

Also maybe the item list as a reference: 20 ids and requests with their kinds. Could be listed briefly in handoff, not manual. I'll list count and format.

Also AGENTS.md entry under manual? It's "read by OpenCode / KIZZY-SEEK" — a feature for the harness user. I'll add a short entry: "Project instructions file". Steps: none to use; the harness reads it from the repo root. Expected: rules apply. Hmm "exact steps to use it" — you edit the file and the harness reads it. I'll include with a note that it's read automatically. It's fine.

Actually the manual is for the owner; AGENTS.md is owner-facing enough (it records owner TJ's rules). I'll include.

Cost note for mastergen retry: "at most two writer calls per request; no price is stated in the given material." Good.

Write the final answer. Use ### headings throughout. Part

---

## 2026-11-30 CST: v1.0.69–71 — Graph conditioning, item numbers, lens-driven framework, context refs

### What shipped

**v1.0.69 — Symbolic knowledge graph injected into all nodes**
- `web/kv-graph-conditioning.json`: the full symbolic graph (9 lanes, invariant nodes, edges ENFORCES_INVARIANT / GOVERNED_BY / ISOLATED_FROM, finetuning_config). Every node now has an item_no.
- `server/graph-conditioning.mjs`: exports `graphConditioningBlock()`, `getItem()`, `getItems()`. Returns typed ROUTING_POLICY, ITEM_CATALOG and GRAPH_EDGES query blocks.
- Injected into: mastergen (SYSTEM prompt), consensus (DIRECTOR_SYSTEM), thebar (judge system prompt).
- `web/kv-master-index.json`: 25 canonical item numbers — KZ-L001–L006 (lenses), KZ-LN01–LN09 (lanes), KZ-INV01–INV10 (invariants).
- `server/thebar.mjs`: `barLaneStandards()` — one test standard per lane with test_brief and pass_requires citing KZ-INV numbers.

**v1.0.70 — Lens-driven framework (upgrade, not a pivot)**
- `server/mastergen.mjs`: `LENS_FIRST` constant — 4 rules injected into the writer's SYSTEM prompt.
  1. Lock the lens first (from CONSENSUS_LOCKED or inventory by generation_type): name, item_no, focal_mm, t_stop.
  2. PRIMA_DONNA's first sentence opens with that lens and what it does to the star.
  3. Every later section is written as seen through that lens.
  4. DIRECTOR repeats the same lens exactly. A prompt whose lens drifts fails.
- `server/server.mjs` (berylFlagship): when `reqBody.lens` is a string ID, the render prompt sent to Highclere is prefixed: `"Shot through [lens name] ([item_no]), [prompt_words]. [prompt]"`.
- Both changes are static (no model call). Restart Kizzy to load.

**v1.0.71 — Context-ref training data (5 lens lakes)**
- `tools/context-ref-collector.mjs`: add ref packs, fetch YouTube transcripts via yt-dlp.
- `tools/context-ref-lake.mjs`: concat packs into `docs/training/lake/` keyed by `"[Lens Name] Context Ref"`.
- `docs/training/context-refs/ref-001.json`: 5 DP breakdown videos + 4 official image galleries.
  - CTX-V01: Deakins on Cooke S4 / lens choice as storytelling intent (StudioBinder)
  - CTX-V02: Why ARRI looks different — far-red physics + REVEAL color science (Wade Films)
  - CTX-V03: The Cooke Look perceptual test — bokeh, mid-tone warmth, contrast roll-off (Nick Salazar)
  - CTX-V04: ARRI ALEXA 35 REVEAL Color Science DP analysis (ARRIChannel)
  - CTX-V05: Hasselblad medium format vs full-frame portraits (James Reader)
- `docs/training/lake/`: 5 entries — Cooke S4 FF/i, Anamorphic/i, Master Prime, Hasselblad XCD 80, MF-110. Each has: lens metadata, video list, image refs, and full concatenated transcript text.
- To add more: `node tools/context-ref-collector.mjs add <pack.json>` then `node tools/context-ref-lake.mjs`.

### Index page (published artifact)
- 25 items in a card grid: lenses → lanes → invariants.
- Each card links to its official manual page and chapter.
- GraphQL query blocks shown per item.
- Published at: https://claude.ai/artifact/Rx9THpsWTYD8mmsfVZnwdf (version 2).

### Restart required
None of v1.0.69–71 touched the running server. After restarting Kizzy, the first master-gen call will use the graph conditioning block and lens-first rules.

---

## 2026-11-30 CST: v1.0.72–83 — Dr. Jekyll Private Lab + THE BEAUTICIAN pipeline node

### What shipped

**v1.0.72–76 — Dr. Jekyll private uncensored model lab**
- `web/dr-jekyll.html`: full clone of `studio.html` with Jekyll overrides. Black background, acid-green brand, isolated from the main Highclere gallery. Not listed in public nav.
- `web/dr-jekyll.js`: all Jekyll behaviour — fetch interceptor (redirects `/api/beryl/gallery` → `/api/jekyll/gallery`, returns empty-but-valid response on 404), session timer, VPN pill, burn button.
- `server/server.mjs`: `/api/jekyll/gallery` (reads `diffusion/jekyll-outputs/`), `/api/jekyll/burn` (wipes that folder), `/diffusion/jekyll-outputs/` static serving with Range headers. **Requires server restart to activate.**
- `tools/jekyll-cage.sh`: drops any file into an air-gapped Podman container (`--network none`, `--read-only`, `--tmpfs /tmp`, file bind ro). Detects .py/.js/.mjs/.sh/.rb by extension. No internet, no host FS, auto-destroyed on exit.
- `tools/jekyll-burn.sh`: wipes `diffusion/jekyll-outputs/`.
- Access: `http://127.0.0.1:8099/dr-jekyll.html` (served by Kizzy, not opened as a file).

**v1.0.77 — studio.json + cage**
- `studio.json`: model picker config for Dr. Jekyll (Qwen3.5-9B + Flux2-klein encoder).

**v1.0.78–80 — Voice orb, composer layout, LAB tool**
- Voice orb: top-right, far from other controls, push-to-talk, reply in large centered floating panel.
- Composer reposition removed (TJ: keep original layout).
- ⚗ LAB tool: paste IP → query Vultr for cheapest GPU → spin up 2-hour air-gapped Podman inference test.

**v1.0.79 — GPU speed meter**
- DOM: `.jk-meter` fixed bottom-right. Displays TPS + bar + label + TTFT.
- First token excluded from TPS (warmup). Clock starts after token 1, updates every 5 tokens.
- 5-tier TJ scale:
  - < 3 tok/s: ⚰️ FUNERAL HOME (grey)
  - < 8: 🚽 GO PISS (orange)
  - < 20: 😐 NOT BAD (green)
  - < 40: ⚡ FAST (blue)
  - 40+: 🔥 HOT PUSSY ENJOY (acid-green glow)

**v1.0.81 — Jekyll Chat tab**
- Full scrollable history, localStorage persistence (`jk_chat_history_v1`, last 200 messages).
- NVIDIA NIM fallback: model picker with Nemotron 3.5 Lightning 30B (default), Nemotron 3 Ultra 550B, Kimi K3.1 Pro, Mistral Large 4 1T, Gemma 3 12B, GLM-5.3 Flash.
- System prompt: direct, technical, no moralizing.

**v1.0.82 — Right panel auto-collapsed**
- Right history panel collapses on load via rAF loop clicking the `hideHist` button, giving more room to the chat area.

**v1.0.83 — THE BEAUTICIAN pipeline node**
- `server/beautician.mjs`: skin/hair/nails realism KB.
  - `SKIN_KB`: base microstructure (pores, vellus hair, sebum sheen), subsurface scattering, surface variation (expression lines, asymmetry), lighting interaction, moisture modes (dewy/matte/natural), ethnicity modulation (east_asian, south_asian, black, caucasian, latina).
  - `HAIR_KB`: individual strands, flyaways, natural roots, scalp visible.
  - `NAILS_KB`: cuticle, ridge, skin around nail bed.
  - `buildBeauticianBlock(context)`: context-aware (shot_type close-up detection). Returns `{positive, negative}`.
  - `beauticianPrompt()`: strips plastic/airbrushed defaults from positive, extends negative.
  - `BEAUTICIAN_SYSTEM_BLOCK`: system prompt text for Director injection.
- `server/kvpipeline.mjs`: BEAUTICIAN fires after Jev Governance, before Orchestrator. Appends positive texture language to DIRECTOR block; extends/creates NEGATIVE section. STAGES entry added for UI.
- `.claude/skills/kizzy-beautician/SKILL.md`: full KB locked as a callable pillar skill (not in git — local only like all skills). Triggers on: skin, hair, nails, pores, SSS, beautician, lived-in, natural skin.
- **Pipeline order:** PRIMA_DONNA → WHO → SETTING → REASON → FACTS → PHYSICS → DIRECTOR → Jev Governance → **THE BEAUTICIAN** → OUTPUT → NEGATIVE.

### Models downloaded to `~/jekyll-models/`
- `qwen3.5-9b/`: manifest + README only — **GGUF not yet downloaded**. Correct repo: `DavidAU/Qwen3.5-9B-The-Defiant-Fable-Uncensored-Heretic-NEO-IMATRIX-MAX-MTP-GGUF`. Download command: `~/llama-env/bin/python3 -c "from huggingface_hub import hf_hub_download; hf_hub_download(repo_id='DavidAU/Qwen3.5-9B-The-Defiant-Fable-Uncensored-Heretic-NEO-IMATRIX-MAX-MTP-GGUF', filename='Qwen3.5-9B-The-Defiant-Fable-Uncensored-Heretic-NEO-IMATRIX-MAX-MTP-Q4_K_M.gguf', local_dir='/home/nola2027/jekyll-models/qwen3.5-9b'); print('done')"`
- `flux2-klein-encoder/`: ✅ 26.2GB, fully downloaded (`ponpoke/flux2-klein-4b-uncensored-text-encoder`).

### Runtime: llama-cpp-python server (for Jekyll local inference)
- Venv at `~/llama-env/` with `llama-cpp-python[server]` installed.
- Launch after GGUF is on disk: `~/llama-env/bin/python3 -m llama_cpp.server --model ~/jekyll-models/qwen3.5-9b/<filename>.gguf --host 127.0.0.1 --port 8000 --n_ctx 4096`
- Jekyll chat routes to `http://127.0.0.1:8000/completion` (stream: true). Speed meter lights up after first token.

### Not yet tested
- Jekyll server endpoints (`/api/jekyll/gallery`, `/api/jekyll/burn`) — server not restarted since commit. **Requires Kizzy restart.**
- Jekyll local inference (no GGUF on disk yet).
- THE BEAUTICIAN in a live pipeline run — logic is in place, no render recorded.
- Voice orb in Dr. Jekyll — wired but not tested on a real push-to-talk session.
- Jekyll cage (`tools/jekyll-cage.sh`) — created and committed; no live Podman run recorded.

### Open items for today
1. Download Qwen GGUF (see command above) — ~5.7GB, ~8 min.
2. Restart Kizzy server to activate Jekyll endpoints.
3. Test Jekyll page end-to-end: gallery, burn, chat (NVIDIA fallback), speed meter.
4. First live Jekyll inference run once GGUF lands.
5. Wire `BEAUTICIAN_SYSTEM_BLOCK` into Director's system prompt (currently only injected post-Jev, not pre-write).
6. Consider moving BEAUTICIAN injection point to after OUTPUT, before NEGATIVE (TJ's preferred order).

## 2026-12-01 10:41 CST: Pick up here — December 1 handoff

**TJ's December goal:** Double November's output. Top revenue priority = **LULU White** (advanced voice agents + Beryl Lab human-like conversational companions). Kizzy Harness continues as the shared engineering foundation for LULU and all future projects.

### What landed 2026-11-30 → 2026-12-01 (v1.0.116–v1.0.122)

| Version | What changed |
|---|---|
| v1.0.116–117 | model-library.mjs, library.html, library.js (front-facing The Shelf UI) |
| v1.0.118 | model-library.json seeded (9 staff: 6 NVIDIA, 3 local; 991 empty) |
| v1.0.119 | app.js Staff tab wired → Shelf preview chips; index.html staff tab rebuilt |
| v1.0.120 | Dr. Jekyll: estate dropdown removed from siren strip; siren moved top-right of panel; 📚 Shelf popup button added to dock |
| v1.0.121 | estate-bar.js cache-bust (?v=120→121); null-guards for #eHint and #eEstate |
| v1.0.122 | estate-bar.js: q() → document.querySelector (stops siren flood for good); DeepSeek R1/R1-0528/V3 pinned at top of Jekyll Chat model picker; stays after catalog loads |

### Dr. Jekyll current state (working as of 2026-12-01)
- **Chat tab**: DeepSeek R1 is the default model (NVIDIA NIM). Catalog loads beneath it without overwriting.
- **Siren strip**: top of right panel; clean (no estate dropdown). Hi Bebe starts Kizzy Loft by default.
- **📚 Shelf button**: in the dock row (next to Full Gallery / Engines). Opens a popup listing occupied Shelf models; click one → routes to Jekyll Chat with that model.
- **Direct button**: wired via director.js addEventListener; calls /api/director/compose then /api/director/confirm SSE.
- **estate-bar.js error flood**: killed. q() now uses document.querySelector globally.

### Podman uncensored-coder container (ready to build, not yet built)
- Two models baked in: `dolphin3-qwen2.5-3b` (1.8G) + `phi-4-mini-heretic` (2.4G)
- Build: `bash tools/podman-coder/build.sh` (needs both blobs in Ollama store)
- Run: `bash tools/podman-coder/run.sh` → port 11435

### Open items
1. Test Jekyll Chat end-to-end with DeepSeek R1 (NVIDIA NIM call, streaming).
2. Build Podman uncensored-coder container when TJ approves.
3. Add Loft estate label to siren strip (TJ removed dropdown — no visual feedback on which estate is active).
4. **LULU White spec**: voice agent architecture, Beryl Lab companion personas, revenue tiers. Start the spec doc.
5. Handpick engineering team for LULU (TJ's request 2026-12-01).
6. Kindle-inspired Shelf v2: real-time model management UI for the growing workforce.

### Standing rules (never change without TJ)
- No GPU rental until TJ says and confirms price.
- Nothing points at Hugging Face. NVIDIA free API instead.
- Never write the two-letter abbreviation.
- No unrequested policies, checks or lectures.
- Every entry: date + Central time.

## 2026-12-01 19:49 CST: change notes up to 44a6560

## Part 2 — Owner's Manual

### The Classroom crew group chat

**What it is.** A panel on the Classroom page where one question goes to three standing crew members at the same time — DeepSeek R1 (reasoning, architecture, weights), Fine-Tune Agent (training, evaluation, pipeline) and Neocortex (memory, context, recall). Each member has its own fixed instructions and its own model, listed in the panel as pills. All three answer every question; there is no way to address just one from this panel.

**How to use it.**

1. Open `/classroom.html`.
2. Scroll to the panel headed THE CREW — ALWAYS IN THIS ROOM, below the existing page content.
3. Confirm the roster shows three chips, each with a colored dot, a name and a role line.
4. Type your question into the box marked "Ask the crew about weights, training, architecture, Neocortex…".
5. Send it either by pressing Ctrl+Enter (Cmd+Enter on a Mac) inside the box, or by clicking the ASK CREW button.
6. Wait. The box clears and is disabled until all three replies are in. Your question appears first, right-aligned, in gold.
7. Read the thread. Replies arrive in fixed order — DeepSeek R1, Fine-Tune Agent, Neocortex — each under a colored name label in its own bubble.
8. To start over, click CLEAR. To ask a follow-up with the conversation kept in view, just type again; the last ten turns are carried into each request.

**Expected result.** One gold bubble containing your question, then three labeled bubbles. If one member fails, that member's bubble reads `(error: …)` with the reason, and the other two still answer in the same pass. If a member returns nothing usable, its bubble reads `(no response)`. The send box becomes editable again and takes focus after the last reply.

**Cost.** No prices are stated anywhere in this change. Each member's request is capped at 600 output tokens.

**On page load.** About half a second after the page opens, a grey CLASSROOM bubble appears in the thread reading that the crew is standing by and that Ctrl+Enter sends.

### The shift handoff generator

**What it is.** A command-line tool, `tools/shift-handoff.mjs`, that writes a single handoff note to `docs/SHIFT_HANDOFF.md`. It fills in four parts from live state — branch, commits ahead of upstream, last commit, and the recent log; the staff pipeline table with per-stage counts; the unchecked items from `.kizzy/SITE.md`; and a timestamp in Central time. The overnight priorities, standing orders and quick-nav table are fixed text in the script, so editing those means editing the script, not the note.

**How to use it.**

1. From the repo root, run `node tools/shift-handoff.mjs`.
2. Read the two lines it prints: the output path, then the first eight lines of the note for a quick check.

**Expected result.** The console prints `Handoff written → …/docs/SHIFT_HANDOFF.md` followed by the head of the note. The file at `docs/SHIFT_HANDOFF.md` is overwritten in full. If `data/model-library.json` cannot be read or parsed, the staff section collapses to the single line `(model-library.json not readable)`. If `.kizzy/SITE.md` has no unchecked items, the open-items section reads `All items checked.` If a git command fails, its field shows `—`.

**Cost.** Nothing stated. Running it makes no network calls.

**Automatic use.** The file header states the tool is wired to the SessionStop hook so a note is written at the end of every session. The hook wiring itself is not in this diff.

### The handoff note as a document

**What it is.** `docs/SHIFT_HANDOFF.md`, the generated note, committed with this version. It opens with the timestamp line and the nurse-to-nurse line, then Branch & Git, Shelf Pipeline — Staff Status, Open Items, Overnight Priorities, Standing Orders and Quick Nav.

**How to use it.** Read it first at the start of a shift, top to bottom. The Branch & Git block gives the branch and any unmerged commits; the pipeline block gives one line per filled slot with stage and, where set, the department it was deployed to; the Open Items block mirrors the unchecked boxes in `.kizzy/SITE.md`.

**Expected result as committed.** Branch `feat/beryl-studio-preview`, 0 commits ahead of main, last commit shown as `c38debc` v1.0.142. Nine staff: 3 deployed, 2 in background check, 1 in orientation, 3 placed. Three open items: the `/flow.html` React Flow canvas, the LULU White landing page, and the LULU companion chat UI in a separate repo. Note that the `Last` line names the commit before the one that contains this file, so a freshly regenerated copy will differ there.


## Ashley's protocol, the tether, RACI and the security work (2026-12-01 23:20 CST)

**What it is.** The rules TJ set on 2026-12-01 for every project, built into Ashley and the Kizzy board. See `docs/PROJECT_PROTOCOL.md` (print: `node tools/mzpi.mjs protocol`), `docs/REPORT_2026-12-02.md` (the investigative report), `docs/NETWORK_DEFENSE_2026-12.md` and `docs/SECURITY_INVESTIGATION_2026-12-02.md`.

**How to use it.**
1. Start a project: `node tools/mzpi.mjs new <project>`. Write the work orders with their checks. Get the spec reviewed (`dispatch <project> <n> --role review --phase spec --send --to deepseek`), then `activate <project> <n>`. Only then does code start.
2. Watch the clock: `node tools/mzpi.mjs clock <project>`; late items go to the project's `OVERDUE.md`. `mzpi eta <project> <ID> <minutes>` changes one time.
3. Finish a section: get the code review, then `node tools/mzpi.mjs close <project> <n>`. Ashley runs every check herself and writes `done/WO-<n>/` with `ASHLEY.md`, `STATE.json`, `checks/` and an exact copy of the code review. `node tools/mzpi.mjs state <project>` shows where each section sits.
4. Hand work to DeepSeek: type `/ds <task>` in the Kizzy composer or use the box on `/on-site.html`; `/ds stop` stops him. The page shows his project, work order, item, open file and steps. Regenerate his briefing with `node tools/deepseek-brief.mjs`.
5. RACI: `/on-site.html`, click any cell to edit; no restrictions. Data: `.kizzy/RACI.json`.
6. Lock down the computer: `bash tools/netdefense/apply-baseline.sh --dry-run`, then follow `tools/netdefense/INSTALL.md` (sudo steps are TJ's).

**Expected result.** `node tools/mzpi.mjs state harness-catchup` lists five work orders with their station on the fixed line; the On-Site page shows RED or GREEN per check and `CLOSED` once a section has its code review copy attached. WO4.7 (all network layers deployed) stays red until TJ has run the sudo steps.

**If it does not work.** Ashley refuses `close` with the missing item named: a failing check, or no `WO-<n>.review.*.md` in the project inbox. A restart of the Kizzy server is needed for new routes; it cuts a running DeepSeek task off, and he continues from the files on disk. Nothing in Ashley blocks a run: if she does, that is a bug.

## 2026-12-01 23:24 CST: change notes up to 98900e4

### Commits
- 98900e4 Handoff and manual updated; security team, network defense, first wall, protocol, RACI, report, DeepSeek tether work from 2026-12-01
- 405fd77 2026-12-01 23:11 CST: v1.0.156: SHIFT_HANDOFF.md, firstwall.mjs, server.mjs and 1 more
- e25cdde Ashley: spec gate, activate, ETAs and clock, mzpi new/protocol, spec-review phase; doctrine and briefing updated
- d922804 2026-12-01 23:10 CST: v1.0.155: ledger.json, DEEPSEEK_BRIEFING.md, SHIFT_HANDOFF.md and 2 more
- 2681e9b 2026-12-01 23:09 CST: v1.0.154: ledger.json, ledger.json, breed.py and 15 more
- 7ea0ae0 Investigative report, security investigation, network defense plan, RACI module, WO-4 and WO-5, review and netdefense agents
- 714dd0a 2026-12-01 23:05 CST: v1.0.153: ledger.json, ledger.json, test_bench_ablation.py and 6 more
- 7974cf0 2026-12-01 23:01 CST: v1.0.152: ledger.json, ledger.json, bench.py and 9 more
- 00c5696 2026-12-01 22:49 CST: v1.0.151: ledger.json, KIZZY_LEAD_LOG.md, SHIFT_HANDOFF.md
- b3c9d9b Ashley: fixed work line with code review after build; close writes done/WO-n with the review copy attached; state command
- e4ec473 2026-12-01 22:46 CST: v1.0.150: ledger.json, ledger.json, cli.py and 7 more
- f0f644a 2026-12-01 22:43 CST: v1.0.149: ledger.json, ledger.json, config.py and 28 more
- bc9a2a3 2026-12-01 22:20 CST: v1.0.148: ledger.json, DEEPSEEK_BRIEFING.md, SHIFT_HANDOFF.md
- 5bedf42 On-Site shows the file DeepSeek has open, live; tether tracks files written by shell steps
- 16818e4 Brief DeepSeek: only TJ can stop him; memory layer first; tether carries on past 60 steps
- 92b6245 2026-12-01 22:11 CST: v1.0.147: SHIFT_HANDOFF.md
- 8d9797b Remove every remaining lock in Ashley: role hash lock, ejection block, approval wait
- 84f62fb 2026-12-01 22:07 CST: v1.0.146: SHIFT_HANDOFF.md
- 14c3124 Remove all project seals on TJ's order; Ashley runs unlocked
- c3d91fa 2026-12-01 22:03 CST: v1.0.145: ledger.json, DEEPSEEK_BRIEFING.md, SHIFT_HANDOFF.md
- 9082624 2026-12-01 21:59 CST: v1.0.144: SHIFT_HANDOFF.md
- e293598 Name the command line kizzy, not forge
- c7ec718 DeepSeek tethered to On-Site; memory work order rewritten around mem0; briefing generator
- 9bf3736 2026-12-01 21:42 CST: v1.0.143: kizzy-forge-agent.md, kizzy-memory-agent.md, kizzy-security-agent.md and 15 more
- d7cae97 2026-12-01 21:23 CST: v1.0.142: NOTICE.md, HANDOFF.md, KIZZY_LEAD_LOG.md and 6 more

## 2026-12-05 05:51 CST: change notes up to 6991fef

### Commits
- 6991fef 2026-12-05 05:50 CST: v1.0.159: HANDOFF.md, KIZZY_OWNERS_MANUAL.md, kernel-metadata.json and 13 more
- 3aecc98 2026-12-05 05:49 CST: v1.0.158: OVERDUE.md, ledger.json, studio.json and 25 more
- c8a44db Remove large green fills; slim green trim
- 7b5470e Clean diffusion: hide bottom clutter until needed
- 49935cd Slim green trim buttons (Direct/Render), no thick solid fill
- 2170ca3 Remove added bottom-left BERYL; keep existing Kizzy Harness one
- 3d08838 Undo last correction: revert #brainDrop restructure
- aa28c3a Collapse entire panel; restore button kept outside
- 57df2c1 Brain pane drop-down toggle
- c93ebab Chat menu drop-down toggle
- f1d4448 Key warning: persistent global dismissal; clarify not SSH
- 4705457 Beryl drop-down bottom-left
- 5e4510c Composer fully flat out of view for full screen; slim restore tab
- 8289d2f Nav: remove The Shelf
- 5a4455d Delete button on the render itself; not just fullscreen/history
- fd40bc9 Composer: fold down/up; videos no longer loop; fullscreen + trash delete
- cf6eb54 Settings: Model & provider section wired to same model + key routes
- b941357 Composer: length 15/30; 30s needs high-value prompt; always max realism
- 79e24f4 SSH restored without sudo; composer connected; read-only security hunt
- bd0d283 Note: Vultr API access re-enabled with IP-allowlisted key; composer format rail
- 2caf7e4 Composer: format rail under the words - shape chips, length, seed, live count, auto-grow
- d813f3b Ring: composer connectivity probe, key never recorded, measured route overrides generated
- ff251c4 Ring 2v2: house vs staff pipeline+CLI, immutable PRIMA_DONNA gate, cli and connectivity axes
- 043f304 THE RING: dual-mode A/B harness, promotion policy, budget cap, any-pipeline backends, viewer
- c1ab18e ZKIZZY Phase 1: design rules + KIZZY FLASH (Podman catalog, page, CLI, tests)
- 016a5e4 Fix reds: restore Kizzy panel on shelf/others; keep words+look when Director fails
- d45e32d Scrub embedded token from Zenodo link in photorealism skill
- 5a005fb 2026-12-02 01:30 CST: v1.0.157: OVERDUE.md, SECTIONS.md, ledger.json and 66 more

## 2026-12-05 06:06 CST: change notes up to 184a2b3

### User-facing features

Nothing a user can use changed in these two commits. The visible work is removal of a 266 MB external research checkout and a correction to an internal document listing external repositories. No command, screen, output, or setting that a user interacts with was added, altered, or removed.

### Documented re-clone procedure

This is an operator procedure recorded in `docs/EXTERNAL_RESEARCH.md`, not a product feature.

What it is: a recorded way to restore the `ai-agents-skills` research checkout at the exact commit it was pinned to before removal.

Steps:
1. Open `docs/EXTERNAL_RESEARCH.md` and find the `skills/research/ai-agents-skills` entry.
2. Run the command on the line beneath it: `git -C skills/research clone https://github.com/hoodini/ai-agents-skills && git -C skills/research/ai-agents-skills checkout a52f5f4`

Expected result: the repository is cloned into `skills/research/ai-agents-skills` and checked out at commit `a52f5f4`. The document records that this checkout is 266 MB; no other cost is stated.

Note on what the entry now says: the line is labelled `(REMOVED 2026-12-05, was 266 MB)` and keeps the upstream URL and pinned commit, so the list still identifies the repository and its version even though the directory is absent.

## 2026-12-05 06:23 CST: change notes up to 75ea929

## Part 2 — Owner's Manual

### Local models in the Dr. Jekyll model menu

**What it is:** The model dropdown on the Dr. Jekyll panel now lists the models that are actually installed on the machine (served by `/api/models`, described in the code comment as Ollama), replacing the menu's built-in list at load time.

**Steps:**
1. Open the Dr. Jekyll page.
2. Wait for the panel to finish setting up.
3. Open the model dropdown.

**Expected result:** The dropdown contains the model ids returned by the server, plus the blank "none" entry if the menu had one. If a model was selected before the page reloaded and it is still installed, it stays selected. The status line next to the menu reads e.g. `3 local`, matching the number of models returned. If the server cannot be reached, the menu stays exactly as it was and no error is shown.

**Cost:** No cost is stated.

### "The Shelf" in the site navigation

**What it is:** A new nav entry labelled `The Shelf` pointing to `/shelf.html`, placed between `Edu` and `Classroom`.

**Steps:**
1. Open any page that loads the shared nav.
2. Look at the nav bar between `Edu` and `Classroom`.

**Expected result:** A `The Shelf` link appears in that position and opens `/shelf.html` when clicked.

**Cost:** No cost is stated.

### Navigation bar on the 2026-12-02 report page

**What it is:** The report page at `/report-2026-12-02.html` now loads the shared nav script and reserves 48px at the top of the body for it.

**Steps:**
1. Open `/report-2026-12-02.html`.

**Expected result:** The shared nav bar appears at the top of the page, the report content starts 48px down, and the nav links work from this page.

**Cost:** No cost is stated.

### Navigation bar on The Shelf page; follow script removed

**What it is:** `/shelf.html` now loads the shared nav script and reserves 48px at the top of the body. The page no longer loads `/kizzy-follow.js`.

**Steps:**
1. Open `/shelf.html`.

**Expected result:** The nav bar appears at the top with `The Shelf` among its entries, and the shelf content starts 48px down. Anything the follow script previously did on this page no longer runs.

**Cost:** No cost is stated.

### Fold and unfold the Studio preview panel

**What it is:** A button in the Studio title bar that collapses and restores the preview panel, and remembers the choice on that browser.

**Steps:**
1. Open `/studio.html`.
2. Find the small `⌄` button to the right of the heading "What are we shooting today?".
3. Click it.

**Expected result:** The preview panel disappears, the heading bar becomes static instead of pinned, and the button changes to `⌃`, rotated, with the tooltip "Unfold the preview panel" and `aria-expanded` set to `false`. Reload the page and the panel stays folded, because `beryl.stageFolded` is set to `'1'` in the browser's localStorage. Click the `⌃` button again and the preview returns, the glyph goes back to `⌄`, `aria-expanded` returns to `true`, and the stored value becomes `'0'`. Clearing that localStorage key restores the unfolded default.

**Cost:** No cost is stated.

## 2026-12-05 06:31 CST: change notes up to 3e9681a

### Navigation: The Shelf entry removed

**What it is.** The site navigation, built from the array in `kizzy-nav.js`, no longer lists "The Shelf". The other entries in the array are unchanged.

**Steps to use it.** Open any page that loads `kizzy-nav.js`. Look at the navigation bar.

**Expected result.** The navigation shows Edu, Classroom, On Site as before, with no "The Shelf" item between Edu and Classroom. The link to `/shelf.html` cannot be reached from the navigation. Typing the address for `/shelf.html` directly is not affected by this change — the page file itself was not modified. No cost is stated.

### Primary button in standard mode: outlined instead of filled

**What it is.** The `.go` button — the main action button styled by `studio.css` — looks different when the page is in standard mode. It was a solid green-filled button with dark text; it is now an outlined button with a transparent middle.

**Steps to use it.** Open a page in standard mode that shows a `.go` button. Look at the button, then move the pointer over it. Do the same on a page not in standard mode to compare.

**Expected result.** In standard mode: at rest the button has no fill, green text and a 1.5px green outline. On hover the middle fills with a faint green tint, the text stays green, and the button does not brighten. Outside standard mode the button is unchanged — gold gradient fill with dark text, brightening slightly on hover. Because the outline is new, the standard-mode button is about 3px wider and taller than the gold one at the same text; inside the generate area, where the button has a minimum width of 150px and larger text, the same size difference applies. No cost is stated.

## 2026-12-05 06:44 CST: change notes up to 97893ed

## Part 2 — Owner's Manual

### Dr. Jekyll chat: decluttered layout

**What it is:** a styling change to the Dr. Jekyll chat page. Nothing about how messages are sent has changed; only what is shown and how it looks.

- The per-chat model picker is hidden. There is one model picker, and it lives in the estate bar.
- The small metadata line under each message is hidden.
- Messages now sit in rounded bubbles: your messages in a dark grey-blue, replies in a dark green, each capped at 74% of the width.
- The message area has more room around it, the text is slightly larger, and the input box now shows a green border and a soft green ring when you click into it.
- The send and enhance buttons are rounder.

**Steps to use it:**

1. Open the Dr. Jekyll chat page.
2. Look at the top bar for the model picker — that is now the only one.
3. Type in the input box and click into it.
4. Send a message and read the reply.

**Expected result:** your message and the reply appear as two differently coloured bubbles with no metadata line beneath either, there is no model picker inside the chat area, and the input box outlines in green while focused. Cost: not stated.

### The ✨ Enhance button

**What it is:** a button that fills the chat input with design guidance before your own text, so the reply is grounded in the Kizzy design system. It fetches that guidance from `/api/design-md` when you click.

**Steps to use it:**

1. Type what you want into the chat input. You can also click Enhance with the box empty.
2. Click the Enhance button.
3. Wait for the button to settle.
4. Read the input box, edit it if you want, then send.

**Expected result:** on success the button briefly shows `✓`, the input box is filled with the line `Using this design system as authoritative context: ` followed by up to 900 characters of the design system text, then a blank line, then whatever you had typed. The cursor is placed in the box. After about 1.2 seconds the button returns to its normal label and can be clicked again.

**If it fails:** the button briefly shows `✕`, the input is left unchanged, and a message beginning `[Enhance]` is written to the browser console. This happens when the design guidance cannot be fetched or the response has no guidance in it. Cost: not stated.

### Local memory backup — `tools/memory_backup.py`

**What it is:** a script that copies the files that make Kizzy herself into a dated folder on this machine. It no longer uploads anywhere and does not use the network. The files it copies are the neocortex, the neocortex sources, the voices gallery, chats, session state, the persona and mode skills, `kizzy-examples.md`, `kizzy_voice/`, and `Kizzy.Modelfile`. Settings and keys are not included.

**Steps to back up:**

1. Run `python3 tools/memory_backup.py`.
2. Read the last line of output.

**Expected result:** a new folder `data/backups/memory/<YYYYMMDD-HHMMSS>/` holding the copied files in their original relative layout, and the line `memory backed up locally: <n> files in data/backups/memory/<stamp>`. Files already present in the run folder with the same size and an equal-or-newer modification time are skipped, so re-running is cheap. Cost: not stated.

**Steps to restore a copy:**

1. Run `python3 tools/memory_backup.py --restore DIR`, replacing `DIR` with the folder you want the copy placed in.
2. Read the output.

**Expected result:** the script takes the newest folder under `data/backups/memory/`, creates `DIR` if it does not exist, and copies the contents of that newest backup into it. It prints `restored to <DIR>`. If there is no local backup yet, it stops with `no local backup to restore` and copies nothing. Note that this copies the newest local backup into `DIR`; it does not download anything. Cost: not stated.

### Local vault mirror — `tools/vault_backup.py`

**What it is:** a script that mirrors everything the IDE has rendered or edited into a local folder instead of a remote vault. It does not use the network, and it no longer needs `hf auth login`.

**Steps to run it:**

1. Run `python3 tools/vault_backup.py`.
2. Read the single line of JSON it prints.

**Expected result:** media files from `diffusion/outputs` are copied into `data/backups/vault/ide/diffusion/outputs/`, and the extra tracked files such as the studio file are copied to their listed paths under `data/backups/vault/`. The printed line looks like `{"ok": true, "uploaded": n, "total": n, "deleted": n}`, where `uploaded` counts files copied this run, `total` counts all files considered, and `deleted` counts files removed from the mirror.

**Deletions:** a file is removed from the mirror only if you deleted it in the studio and it is recorded in `data/vault-deletions.jsonl`. A file that is simply missing from this machine is left alone, so a lost disk cannot empty the mirror. Cost: not stated.

## 2026-12-05 06:52 CST: change notes up to 4a91350

### Edu menu with Kizzy EDU and Classroom

The main navigation’s `Edu` item now holds two child links. `Kizzy EDU` goes to `/kizzy-edu.html`. `Classroom` goes to `/classroom.html`. The top-level `Edu` link itself still goes to `/kizzy-edu.html`.

To use it, open a page that loads `web/kizzy-nav.js`. Find `Edu` in the navigation. Open the `Edu` item to show its child entries. Choose `Kizzy EDU` or `Classroom`. The expected result is that the browser goes to the page for the chosen entry: `/kizzy-edu.html` for `Kizzy EDU`, or `/classroom.html` for `Classroom`. If you select the top-level `Edu` item directly, the expected result is `/kizzy-edu.html`. Cost is not stated in the diff.

### Classroom link location

`Classroom` is no longer a separate top-level navigation item. It is now a child under `Edu`. To reach it, open `Edu` in the navigation and choose `Classroom`. The expected result is that the browser goes to `/classroom.html`. Cost is not stated in the diff.

No other user-facing features are visible in the supplied diff.

## 2026-12-05 06:58 CST: change notes up to 4b88391

### The green rented-GPU siren

This is the indicator on the Studio home that reports whether a GPU server is currently rented and billing. It now lights green whenever the rented-server list is non-empty, whether or not Storyville is answering.

To use it, open the Studio page and leave it open. Nothing needs to be clicked. The first check runs about two seconds after the page loads, and the page then rechecks every eight seconds on its own.

When at least one rented server is listed, the siren switches to its on state. Hovering over it shows a tooltip reading `Charging now:` followed by the names of the servers, separated by commas. At the same time the small Kaggle light beside it turns green, and if the Kaggle wording was showing OFF, FAULT, WARMING or PARTLY it is replaced with `RENTED · CHARGING`. Wording other than those four is left alone. No cost is stated for this feature; it reads the same `/api/bye` list that Bye Bebe uses.

If no server is rented, this change produces no visible effect of its own.

### Active tab underline is now pink

The underline beneath the selected button in the top navigation bar uses a new pink colour instead of the theme accent.

To see it, open the Studio and click any button in the top navigation. The button you selected shows a pink line along its bottom edge. The same pink is used in standard mode, where the underline previously took the green accent colour.

### Job entries have a pink left edge

Each entry in the jobs list now has a pink strip down its left side in place of the accent-coloured strip.

To see it, open the Studio with at least one job listed and look at the jobs area. Each entry is a bordered box with a pink left edge. The rest of the box is unchanged.
