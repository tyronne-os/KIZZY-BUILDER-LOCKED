# KIZZY FRAMEWORK V1

## Node summary

KIZZY FRAMEWORK V1 (2026-11-29 CST): every TJ website and app is built this way from now on.
- Records: Git; docs/KIZZY_OWNERS_MANUAL.md with numbered index; beryl-vanity/HANDOFF.md with "Pick up here" and lessons; VERSION and docs/CHANGELOG.md; date and Central time on every entry.
- Building: spec first for new features (kizzy-spec), tests in tools/tests, prove with a run, say what was not checked, short reports. Ask; never add what TJ did not ask for.
- Servers: confirm price first, destroy (never just stop), idle and session limits, one command that destroys everything. Cheapest GPU by need.
- Models: computer use and chat models on NVIDIA; rented GPUs for voice, video and own-server work; TJ mode only on our machines.
- Private: keys, data, memory, chats, voices stay out of Git and hosted brains.
- Interface: Highclere dark purple via /style.css, sections reachable by name, Kizzy panel on every page, no browser text-to-speech, Podman not Docker, never the two-letter abbreviation for artificial intelligence.
- Needs TJ: publish, rent or destroy servers, keys, restarts.
- Tools: kizzy-go, kizzy-relay, kizzy-spec, kizzy-version, kizzy-docs, kizzy-standard, graphify.

## About this document

Revision 2026-11-29 06:46 CST. Owner: TJ. This is the framework that all of TJ's websites and apps fall under from now on. Its principles are taken from decisions recorded in the project's documents and code; where a decision has a date, it is given. The companion standard that a property is checked against is `docs/KIZZY_PROTOCOL_AND_STANDARD.md`. The "Node summary" above is copied into the Neocortex by `kizzy-docs`; keep it under 1,500 characters.

## Index

- **[1. Scope and structure](#1-scope-and-structure)**: what falls under the framework
  - [1.1 What falls under it](#11-what-falls-under-it): every web property from now on
  - [1.2 The layers](#12-the-layers): documents, tools, product, standard
  - [1.3 Words used](#13-words-used): deployment, property, our own
- **[2. Principles TJ has decided](#2-principles-tj-has-decided)**: the rules every property follows
  - [2.1 Ownership and place](#21-ownership-and-place): private, on our machines, self-hosted
  - [2.2 Money and rented servers](#22-money-and-rented-servers): confirm, destroy, limits, cheapest fit
  - [2.3 Models and where they run](#23-models-and-where-they-run): NVIDIA, rented GPUs, our own machines
  - [2.4 Working method](#24-working-method): act, prove, report, ask
  - [2.5 Records and wording](#25-records-and-wording): stamps, manuals, banned word
  - [2.6 Interface](#26-interface): colours, reach, voice
  - [2.7 Git and mirrors](#27-git-and-mirrors): commit, push, delete everywhere
- **[3. The records of a property](#3-the-records-of-a-property)**: the files every property keeps
  - [3.1 File layout](#31-file-layout): exact paths the tools expect
  - [3.2 The manual](#32-the-manual): what a manual must contain
  - [3.3 The handoff](#33-the-handoff): pick up here and lessons
- **[4. Tools](#4-tools)**: what the framework gives you to work with
  - [4.1 kizzy-go](#41-kizzy-go): cold start to talking
  - [4.2 kizzy-relay](#42-kizzy-relay): keep building across model routes
  - [4.3 kizzy-spec](#43-kizzy-spec): requirements, design, tasks, run
  - [4.4 kizzy-version](#44-kizzy-version): automatic version commits
  - [4.5 kizzy-docs](#45-kizzy-docs): change notes, graph, Neocortex
  - [4.6 kizzy-standard](#46-kizzy-standard): report against the standard
  - [4.7 kizzy-nvidia connector](#47-kizzy-nvidia-connector): NVIDIA models and NGC catalog
  - [4.8 graphify](#48-graphify): code knowledge graph
  - [4.9 Plugin advisor and rate-limit hooks](#49-plugin-advisor-and-rate-limit-hooks): Claude Code hooks
  - [4.10 Server tools](#410-server-tools): factory, bye, stealth, vault
- **[5. Capabilities a property can use](#5-capabilities-a-property-can-use)**: what Kizzy Harness already provides
  - [5.1 Studio and Highclere](#51-studio-and-vanity): video estates and the node cluster
  - [5.2 HOLLA](#52-holla): voice studio
  - [5.3 TJ call](#53-tj-call): live call on our machines
  - [5.4 Krewe and teams](#54-krewe-and-teams): sealed crew, studio team, staff
  - [5.5 Missions and computer use](#55-missions-and-computer-use): goal-driven screen and file work
  - [5.6 Mind, memory and manuals](#56-mind-memory-and-manuals): Neocortex and operations memory
- **[6. Starting a new web property](#6-starting-a-new-web-property)**: from empty folder to meeting the standard
  - [6.1 Create the folder and repository](#61-create-the-folder-and-repository): where it lives
  - [6.2 Create the records](#62-create-the-records): manual, handoff, log, tests
  - [6.3 Specify before building](#63-specify-before-building): kizzy-spec flow
  - [6.4 Build the interface](#64-build-the-interface): shared look and reach
  - [6.5 Turn on the automation](#65-turn-on-the-automation): version, notes, graph
  - [6.6 Publish only on TJ's word](#66-publish-only-on-tjs-word): hosting decisions
- **[7. The working cycle](#7-the-working-cycle)**: one task from start to finish
  - [7.1 Start of a session](#71-start-of-a-session): read, then look
  - [7.2 During the work](#72-during-the-work): small changes, tests
  - [7.3 End of the work](#73-end-of-the-work): record and version
- **[8. Not yet proven](#8-not-yet-proven)**: honest limits of V1

## 1. Scope and structure

### 1.1 What falls under it

Every website and app TJ builds from 2026-11-29 on. Existing parts of Kizzy Harness are the reference implementation. "Web property" means any site or app with its own folder and repository, or a major part of this one.

### 1.2 The layers

| Layer | Contents |
|---|---|
| Principles | Chapter 2 |
| Records | Manual, handoff, version, change log, specs (chapter 3) |
| Tools | Chapter 4 |
| Product capabilities | Chapter 5 |
| Standard | `docs/KIZZY_PROTOCOL_AND_STANDARD.md`, reported by `kizzy-standard` |

### 1.3 Words used

**Deployment** means Kizzy and the Krewe finish TJ's task on TJ's computer; it is not publishing to the web. **Our own** means the laptop, or a server we rent and reach through a private tunnel. **Hosted** means someone else's computers.

## 2. Principles TJ has decided

### 2.1 Ownership and place

- Private by default: repositories private, services bound to this computer (127.0.0.1) unless TJ decides otherwise.
- Keys, `data/`, memory, chats and voice samples stay out of Git and are never read into a hosted brain.
- Self-hosting uses Podman, Caddy and WireGuard on Ubuntu with no third-party control panel (`docs/FACTORY.md`, 2026-11-27). Podman, not Docker.
- When publishing comes, content is pushed out to a relay that holds nothing secret; nothing opens into the home network (`docs/STORYVILLE_SECURITY.md`). Not built yet.
- Hosting apps or models on Vultr is a later project.

### 2.2 Money and rented servers

- Nothing is rented without the price shown and a confirm.
- Stop means destroy. A stopped Vultr server still bills.
- Every server has an idle limit, a session limit and a setup limit, an hourly cap, and is included in the one Bye Bebe that destroys everything and reports what the provider shows.
- Finished files are copied home and checked before destroy.
- Start on the smallest card that can try the job; free routes first.
- Usage and invoices show real use; a price appears only where TJ confirmed a rate.
- Details: `docs/KIZZY_STEALTH.md` and the Protocol and Standard, requirement 2.8.

### 2.3 Models and where they run

- Computer use, screen reading, the render gate and chat models stay on NVIDIA (2026-11-27, still true 2026-11-29).
- Rented graphics cards are for voice, video and TJ's own-server work. No LoRA training on rented cards.
- Building work: DeepSeek V4.1 Flash 1017 first (Vultr Inference, 2026-11-29), with fall-back routes so work does not stop.
- TJ mode runs only on our own machines.
- Helper models hand off; they never choose the video model or rewrite the prompt. The person names the model.
- Keep a fall-back list; hosted models get retired and accounts run out (handoff lessons L1, L2).
- Check licences before commercial use of any model; some pinned parts state none.

### 2.4 Working method

- Act and report briefly. Ask only where TJ's yes is needed: spending, deleting beyond the order, publishing, keys, restarts.
- **Ask, do not add.** No policies, checks, roles or checklists TJ did not ask for.
- Look before changing; make small changes; prove each with a run or test; say what was checked and what was not.
- Never claim something works that has only been tried against a fake. Write "not yet tested".
- Spec first for new features (4.3).
- When Claude Code is out, work continues on TJ's other routes (4.2).

### 2.5 Records and wording

- Every handoff, document and log entry starts with the date and US Central time: `TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z'`.
- Never use or market the two-letter abbreviation for artificial intelligence in the product or its documents.
- Behaviour changes are written into the manual or handoff in the same piece of work.

### 2.6 Interface

- Every page uses the Highclere dark purple scheme: link `/style.css` and use its variables.
- Every section has a name Kizzy can open (`SECTIONS` in `web/kizzy-agent.js`).
- Every page carries Kizzy's panel (`web/kizzy-follow.js`).
- Never use the browser's built-in text-to-speech.
- Lamps show real checks, never timers; anything unreadable shows UNKNOWN, never green.
- Progress shown on screen comes from real steps.

### 2.7 Git and mirrors

- Deleting means deleting everywhere: commit deletions; the vault backup removes exactly what was trashed.
- Keep GitHub `main` current. Push only on TJ's order. (`main` was behind the working branch when this was written.)

## 3. The records of a property

### 3.1 File layout

| Path | Purpose | Read or written by |
|---|---|---|
| `docs/KIZZY_OWNERS_MANUAL.md` | Indexed owner's manual; first 160 lines orient a builder | Kizzy Lead, kizzy-docs, kizzy-standard |
| `beryl-vanity/HANDOFF.md` | Handoff; first 70 lines are "Pick up here" | Kizzy Lead, kizzy-docs, kizzy-standard |
| `docs/KIZZY_LEAD_LOG.md` | Builder's log; last 40 lines are read | Kizzy Lead |
| `VERSION`, `docs/CHANGELOG.md` | Version and change log | kizzy-version |
| `.kizzy/specs/<name>/` | requirements.md, design.md, tasks.md | kizzy-spec |
| `.kizzy/steering.md` | Optional house rules | kizzy-spec |
| `tools/tests/*.test.mjs` | Tests | you, Kizzy Lead, kizzy-standard |
| `.gitignore`, `.graphifyignore` | What stays out of Git and the graph | Git, graphify |

The handoff path carries the old product folder name. Use it anyway: the builder and `kizzy-docs` look only there.

### 3.2 The manual

Title block with revision stamp, how to use it, a short builder briefing, a numbered index with working links, chapters that say what, when, steps, expected result, cost and troubleshooting, and a dated change record.

### 3.3 The handoff

"Pick up here" at the top: state, next tasks in order, which need TJ, how to check. A chapter "Error loops, debugging and lessons learned": symptom, cause, fix, how to avoid.

## 4. Tools

### 4.1 kizzy-go

`bash tools/kizzy-go.sh` (`--check` looks only): checks, quick tests, optional Vultr Inference key and call speed, starts Kizzy. No sudo. Specific to Kizzy Harness.

### 4.2 kizzy-relay

`kizzy-relay "task"`, `--spec file.md`, `--resume`, `--status`, `--reset`, `--auto on|off`, `--only-deepseek`. Works on the project in the current folder; its file tools reach that folder and `~/Projects`, nothing else. A Claude rate limit starts `--resume` automatically in Git projects. Manual: 10.1 and 10.2.

### 4.3 kizzy-spec

`kizzy-spec new <name> "idea"`, `design`, `tasks`, `run <name> [--all]`, `status`. A task is ticked only after a passing check.

### 4.4 kizzy-version

`kizzy-version`, `--push`, `--install`. Raises `VERSION`, writes `docs/CHANGELOG.md`, commits everything Git may track; stops on anything that looks like a key, a private file or a file over 20 MB. Built in parallel on 2026-11-29.

### 4.5 kizzy-docs

Runs on push and pull once installed. Refreshes the graph, appends change notes to the handoff and manual (a relay route reads commit text and diff), and syncs the two Node summaries into the Neocortex. Not yet tested with a live route.

### 4.6 kizzy-standard

`kizzy-standard [folder]`: reports meets or MISSING. Never changes or blocks anything.

### 4.7 kizzy-nvidia connector

`tools/nvidia-connector.mjs`: `nvidia_models`, `nvidia_status`, `nvidia_chat`, `ngc_search`. Key stays in Kizzy's providers file.

### 4.8 graphify

`graphify query|explain|path`, `graphify update .`; output `graphify-out/` (git-ignored).

### 4.9 Plugin advisor and rate-limit hooks

`~/.claude/hooks/plugin-advisor.py` suggests installed skills; `rate-limit-handoff.py` starts the relay. These live outside the repository, on this computer.

### 4.10 Server tools

`node tools/factory.mjs` (rent a relay or claw server with the typed price), `node tools/bye.mjs` (destroy every rented GPU of ours), `node tools/stealth-check.mjs` (read-only check), `node tools/storyville-vault.mjs` (approve before publish). The factory has not created a real server yet. The Bye Bebe tags are listed in `server/bye.mjs` (`OUR_TAGS`); a new server type must add its tag there.

## 5. Capabilities a property can use

### 5.1 Studio and Highclere

Kizzy Highclere (`/studio.html`) with the estates Loft, Château and Highclere and The Lab. Manual chapter 6. No clip has finished through the estate bar.

### 5.2 HOLLA

Voice design, copy and ready-made speech, sound desk, voice library with permissions. Manual chapter 8.

### 5.3 TJ call

`server/tjcall.mjs`. Manual 4.7. Not yet tried with a real microphone.

### 5.4 Krewe and teams

Sealed OpenClaw Krewe (GitHub, Hugging Face, NVIDIA only), builder crew, team planner, TJ's Studio Krewe, staff. Manual chapter 9.

### 5.5 Missions and computer use

"mission: ..." with order, time and confirm limits. Real-desktop run not passed.

### 5.6 Mind, memory and manuals

Neocortex with privacy levels, Instant Injection, operations memory. Add a new manual to `MANUALS` and a layer to `LAYERS` in `server/opsbrain.mjs`.

## 6. Starting a new web property

### 6.1 Create the folder and repository

1. Create it under `~/Projects/<name>` (the builder and crew work there).
2. `git init`, and keep the remote private.
3. Write `.gitignore` first: keys, `.env`, data, logs, uploads, `graphify-out/`.

### 6.2 Create the records

1. `docs/KIZZY_OWNERS_MANUAL.md` with a heading "Index" and the parts of 3.2.
2. `beryl-vanity/HANDOFF.md` with "Pick up here" and "Error loops, debugging and lessons learned".
3. `docs/KIZZY_LEAD_LOG.md`, `tools/tests/` with at least one real test.

### 6.3 Specify before building

`kizzy-spec new <feature> "idea"`, read and edit; `design`; `tasks`; `run <feature>`. Put stack and house style in `.kizzy/steering.md`.

### 6.4 Build the interface

Plain HTML, CSS and JS is the house style of this project. Apply 2.6. A separate property copies the colour variables from `web/style.css`.

### 6.5 Turn on the automation

```bash
cd ~/Projects/<name>
kizzy-version --install     # a version after each Claude turn; notes on push and pull
graphify update .
kizzy-standard              # should print "meets" on every line
```

### 6.6 Publish only on TJ's word

Choose a host whose written policy allows what will be served. Push static published files out to it; keep keys and private data at home.

## 7. The working cycle

### 7.1 Start of a session

Read "Pick up here", the lessons, the builder briefing; `git status`; query the graph.

### 7.2 During the work

One change, one check. Ask where TJ's yes is needed.

### 7.3 End of the work

Run the tests; write what changed, what was checked and what was not; stamp it; version it; push only on order.

## 8. Not yet proven

`kizzy-docs` with a live route; `kizzy-version --install` on a real property; any new web property started this way; the factory on a real server; the publishing relay (not built). V1 is a written framework; only its tools' unit tests and this repository's practice stand behind it.
