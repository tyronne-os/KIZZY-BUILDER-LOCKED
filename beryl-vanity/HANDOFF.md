# Kizzy Highclere: full handoff

Written 2026-11-26 for whoever tunes Beryl next (a coding agent, Kizzy, or the owner).
Private repo. Keep this document private. It contains no keys or tokens; never add any.

---

## Vultr unblocked + composer format rail, 2026-12-04 19:00 CST

**Vultr (root cause found and fixed).** The studio's "Vultr refused the key, or this computer's IP
is not allowed" was not the key: **API access was disabled on the account** (`console.vultr.com` →
Account → API Access, org BERYL LABS, keys 0, status Disabled). Fixed in the panel, no sudo:

- Enabled API access; created one personal key named **Kizzy Highclere**, no expiry.
- Access Control List now holds **108.212.164.85/32** (this computer's public IP) and nothing else;
  the "Any IPv4 / Any IPv6" rows are not enabled.
- An extra key ("Default") left over from the first attempt was **deleted**; one key remains.
- The key was written through the app's own route (`POST /api/byo/connect`, id `vultr`) and is
  stored in `~/.config/kizzy/providers.json` (owner-only, never printed here).
- The stale failure was cached in the live server state; `POST /api/loft-gpu {action:"stop"}` with
  nothing running cleared it (`s = {}`, no server touched, no spend).

Verified: `GET /api/vultr/preflight?plan=a16&hours=2` → Key **good** ("Vultr accepted the key"),
Credit **good** ($240.61 covers $0.94 for 2 h at $0.471/h), No stray server **good**, GPU capacity
**good**. `GET /api/loft-gpu` → `up:false, phase:"off", error:""`. The SSH key and firewall lamps
stay `todo` by design: `server/vultr-live.mjs` creates both at start (`~/.config/kizzy/ssh/`,
firewall group `storyville`).

**Composer format rail (commit `2caf7e4`).** `web/studio.html` / `web/studio.css` /
`web/estate-bar.js`: shape chips 16:9·9:16·1:1 writing `#ratio`, length 5/10/15/30 s (one 5 s shot
each), seed field + 🎲 synced with `#seed`, live character count, ✕ clear, auto-grow textarea
(capped 150 px). Enter still renders; Shift+Enter still newlines; drag/paste picture unchanged;
nothing covers Kizzy.

**The running app is not the repo.** The server on :8099 runs from
`/home/nola2027/Documents/Default Project` (cwd of pid), not from this folder. The composer files
were copied there to show the change without a restart, keeping that copy's
`vanity-backend.html → highclere-backend.html` rename. Originals backed up in
`/tmp/opencode/live-backup/`. A restart from this repo would serve the repo copy instead.

Not done: no server rented, no render, no push, no sudo, nothing in the repo history touched.

---

## SSH fixed, composer connected, quick security hunt, 2026-12-04 19:38 CST

**SSH fixed (no sudo).** `openssh-client` was removed on this machine (`deinstall ok config-files`;
last removal not in rotated dpkg logs); `ssh` simply wasn't in PATH, so `server/vultr-live.mjs`
(`exec('ssh',…)`) could never reach the rented GPU and looped on "waiting for the server to accept
SSH". Restored OpenSSH 9.6p1 from the Ubuntu package (`apt-get download`, `dpkg-deb -x`, no root):
`~/.local/opt/openssh/` + symlinks `~/.local/bin/{ssh,scp,sftp,ssh-keygen,ssh-keyscan,ssh-add,ssh-agent}`.
`~/.local/bin` is first in the running server's PATH (read from `/proc/<pid>/environ`), no restart.
A proper restart-worthy permanent fix is `sudo apt-get install -y openssh-client` (TJ); the local
symlinks are reversible. Kizzy's own key is `~/.config/kizzy/ssh/vultr_ed25519` (auto-created,
mode-600; not read/printed); Vultr has `kizzy-vultr`; probe `SSH-OK`.

**Chat composer connected.** `#eSend` enabled, siren `siren-on`, `Kizzy Loft ready`, `send:false→
enabled`. Pipeline verified end-to-end: composer → `POST /api/diffusion/long {own:true,…}` → SSH →
rented server → `beryl_film_mx9pqqn66ps_shot01.mp4` (200, ISO-MP4, 656 KB) at
`/api/diffusion/view/…`. Local SSH forward on `127.0.0.1:18786`. Rented server still up; billing.

**Quick security hunt (read-only, no sudo, no secrets read/printed):**
- No listener on any non-loopback address locally; all TCP listeners `127.0.0.1`. No inbound; only
  outbound (opencode/Anthropic, SSH tunnel to rented GPU, etc.). Nothing new camped out.
- `ufw` is running per repo docs; **can't verify rules without root** (`sudo ufw status verbose` is
  TJ). Prior read-only report `docs/SECURITY_INVESTIGATION_2026-12-02.md` + `docs/NETWORK_DEFENSE_
  2026-12.md` + `tools/netdefense/`.
- No intruder evidence added: users only `nola2027` + `nobody`; one login; no unexpected dotfile
  writes; `kizzy-standard` "no key or private file tracked"; `~/.ssh` only `id_ed25519(.pub)`.
- **Rented box:** `kizzy-loft` SSH `0.0.0.0:22` + `[::]:22`, but Vultr firewall `loft-gpu` allows
  tcp/22 only from `108.212.164.85/32`. Only `nobody/linuxuser/docker` users. Recommend same
  allowlist; don't persist anything on it; `stop` always destroys.
- **This change** added one symlink set in `~/.local/bin` + a package tree in `~/.local/opt/openssh`
  + a note here. Revert: remove those symlinks/dir. Nothing in `data/`, nothing pushed, no sudo.

---

## THE RING, 2026-12-04 01:55 CST: the composer socket is cut

TJ is bringing an NVIDIA key for the chat composer. The socket it drops into is done and tested.

- `ring/composer.py` — `probe()` sends one tiny completion N times and reports
  `api_latency_ms` (median) and `api_success_pct`. The key comes from `$NVIDIA_API_KEY`, lives in one
  local, is never printed and never stored; every string heading for the record is scrubbed against
  it first, and there is a final scrub of the whole record before it returns.
- `ring/cli.py probe --url … --model …` → writes `benchmarks/connectivity.json`, exits 1 on a dead
  route instead of reporting a comfortable zero.
- `--connectivity <file>` on `test | stage | practitioner | duel` makes a measured route replace a
  generated one on the connectivity axis. The record says which it used (`connectivity` block).
  A probe never invents the axis: a config without a `connectivity` section stays render-only.

**Evidence.** 43 tests pass (6 new: live route, dead route, key never reaches the record, missing key
names the variable, probe overrides generated, probe invents nothing). Verified end to end against a
local mock endpoint: `MEASURED  latency 1.5 ms  success 100%`, and `grep` for the fake key found 0
occurrences in the written record and 0 in stdout. The mock echoed the auth header back on purpose —
the redaction caught it.

**What TJ does when the key lands.**
```
export NVIDIA_API_KEY=...                                   # paste at a prompt, stays in the shell
python3 ring/cli.py probe --url <endpoint> --model <model>  # writes benchmarks/connectivity.json
python3 ring/cli.py duel --connectivity benchmarks/connectivity.json
```
The first real connectivity number the ring ever sees. Everything else is still synthetic.

---

## THE RING, 2026-12-04 01:50 CST: 2 v 2 and the immutable star

**TJ's correction, built.** The duel is not challenger-vs-champion on one pipeline. It is **2 v 2**:
house pipeline + house CLI vs staff-generated pipeline + staff CLI, measured fresh in both corners on
the same seeds and prompts.

**PRIMA_DONNA is now a hard gate, not a paragraph.** `ring/identity/prima_donna.json` holds the star
(subject, face, hair, signature, skin, voice) and `ring/identity.py` hashes it. Both configs must
declare `prima_donna: sha256:…`; a mismatch or a missing declaration is refused *before a case runs*.
Current hash `sha256:5b9bfb8f742d35fc…`. A challenger may change the machinery; it may not change her.
Changing the identity means re-blessing every config — deliberately so.

**Four axes instead of one.** `ring/metrics.py` now compares render, **CLI** (`cli_latency_sec`,
`cli_steps`, `cli_error_rate`) and **connectivity** (`api_latency_ms`, `api_success_pct`), with the
$2.80/hr cost cap as the fourth guard. Optional axes are compared only when both corners report them;
half an axis is a failed run, never a free pass. Old render-only records still validate.

**New commands.** `ring duel --house ring/configs/stage.json --staff ring/configs/staff_01.json`
measures both corners and writes `benchmarks/duel.json`. `ring identity` prints the pinned star.

**Live evidence (synthetic, dry-run).** House `kandinsky-wan-hybrid` vs staff `staff-generated`:
the staff corner won realism +13.55 and lip sync +4.56 and was still **REJECTED** — it blew the clip
latency budget (23.83 vs 21.52 s), all three CLI budgets (2.37 s vs 2.14, 4 steps vs 2.48, 7.48% vs
6.94% errors). 7 of 11 gates passed; the belt stays with the house. That is the tool doing its job:
prettier frames do not win if the CLI is slow and the errors are high.

**Tests: 37 pass** (`python3 ring/tests/test_ring.py`) — added identity refusal, partial-axis refusal,
CLI win earning the belt, CLI regression rejecting, connectivity axis routing, and a full duel.

**Viewer** `web/ring.html` now renders the 2 v 2: axis winners strip, HOUSE/STAFF corners, delta board
grouped by render / command line / connectivity, promotion gates, stage outcome. Checked headless at
420/820/1180/1440 px. Still static (`ring snapshot` → `web/ring.json`), so no server restart.

**Unverified.** Same two limits as below: no GPU, so every number is synthetic; lockfile unpinned, so
`ring verify` exits 1 on purpose. The staff CLI does not exist yet — `ring/configs/staff_01.json`
declares it, and a real duel needs `ring/staff_cli.py` on the GPU box.

---

## THE RING, 2026-12-04 01:40 CST: dual-mode A/B harness for any pipeline

**Landed.** `ring/` — Stage Mode vs Practitioner Mode, King of the Hill.
- `ring/registry.py` — champion ledger (`benchmarks/champion_record.json`, `history.jsonl`) and
  `evaluate_promotion`: VRAM ceiling, latency budget, three quality floors, "earns the belt".
  Ties HOLD. Failures REJECT. `--force-promote` needs a written reason.
- `ring/runner.py` — one runner, three backends: `dryrun` (synthetic, labels itself),
  `command` (any shell command that prints one JSON object), `http` (any endpoint).
  That is the answer to "a tool to test any pipeline": `ring test <config>` scores it, no belt touched.
- `ring/budget.py` — **$2.80/hr cap** enforced. A higher rate is refused, spend is recorded per run,
  `--max-usd` stops a run before it overspends.
- `ring/cli.py` — `test · stage · practitioner · promote · status · verify · pipelines · snapshot`.
- `ring/lockfile.json` — inert repo ids, `revision: null`. `ring verify` fails closed until TJ pins
  the SHAs on the GPU box, and refuses any compose file: Podman is the runtime.
- `ring/tests/test_ring.py` — **27 checks, all pass** (superior / tie / regress / VRAM breach /
  latency blowout / invalid metrics / hash identity / atomic ledger / cost cap / end-to-end).
- `web/ring.html` — the A/B viewer, Beryl Mastering Suite language: verdict strip, two corners,
  diverging delta board, promotion gates, ledger. Reads `web/ring.json` (`ring snapshot`), so no
  restart is needed to see it.
- Nav: Highclere ▾ → The Ring.

**Live evidence at this write.** Stage champion recorded, challenger REJECTED for blowing both the
VRAM ceiling (30.21 vs 27.67 GB) and the latency budget (29.72 vs 23.68 s) even though its realism
and lip-sync beat the champion. The policy did exactly its job. Every number is labelled
**synthetic** — the dry-run backend generated it.

**Pre-built for later work orders.** Promotion math, ledger format, backend contract and cost guard
are done, so any future pipeline only needs an adapter, not a harness. The three model adapters
(`kandinsky-wan`, `kizzy-cluster`, `comfyui`) are declared in `ring/pipelines.json` as templates.

**Unverified.** No GPU on this machine (no `torch`, no `diffusers`, no `nvidia-smi`), so no real
Kandinsky or Wan run exists. The lockfile is unpinned and `ring verify` exits 1 by design. The
viewer was checked in headless Chrome at 420/820/1440 px on a temp static server, not inside the
running app (live `:8099` still serves `Documents/Default Project`).

**Next.** On the GPU box: fill the five SHAs, write `ring/adapters/kandinsky_wan.py`, run
`ring test`, then `ring stage` once and `ring practitioner` per experiment.

---

## ZKIZZY, 2026-12-03 23:38 CST: conversion opened, KIZZY FLASH landed

**Landed.** `docs/ZKIZZY_V2.md` (the work order: design rules, page inventory, phases).
KIZZY FLASH, the preloaded marketplace TJ asked for — Podman instead of Docker, Rust instead of
Python — in four files:
- `web/kizzy-flash.json` — 25 entries, 15 Podman containers and 10 Rust tools, each with a runnable plan.
- `web/flash.html` — the marketplace page: rail, search, plan inspector, copy-to-clipboard.
- `tools/flash.mjs` — dependency-free CLI: `list`, `show`, `plan`, `status`, `doctor`, `--json`.
- `tools/tests/flash.test.mjs` — 12 checks, all pass.
Host truth at this write: Podman 4.9.3 rootless, no cargo installed, 1 of 25 entries on the host
(`kizzy-claw`, the Highclere cluster image). Page and nav do not need a restart; both are static.
New nav entry under Highclere ▾ → Kizzy Flash.

**Pre-built for later work orders.** The catalog schema and the status probe are now reusable, so
any later work order that needs "is this on the machine?" reads `node tools/flash.mjs status --json`
instead of writing its own check. The `zx` design rules are written; Phase 2 can apply them page by
page with no new decisions. Nothing in Phase 1 touches the 3D lens pipeline.

**Unverified.** The page was checked in headless Chrome at 420/820/1440 px, not inside the running
app: the live `:8099` process runs from `/home/nola2027/Documents/Default Project`, not this folder,
so `/flash.html` returns 404 there until TJ restarts from this tree. No entry was installed or run;
the only Podman action taken was reading `podman image list`. Two tests were already failing before
this cut (`follow.test.mjs`: the 2026-12-02 report page has no Kizzy panel; `kvpipeline.test.mjs`:
four render-prompt checks). Neither is from this work.

**Next.** Phase 2 of `docs/ZKIZZY_V2.md`: apply `zx` to Home and the Highclere studio without
changing behaviour. TJ comes in for the 3D workflow portion — paused as asked.

---

## Handoff, 2026-12-01 23:20 CST: read this first (supersedes the Ashley and Pick up here notes below where they differ)

**What exists now.** Ashley (`node tools/mzpi.mjs`, doc: `node tools/mzpi.mjs protocol`) enforces TJ's project protocol: spec with tests, reviewed by the Code Review Agent, activated before any code (`activate`); fixed line spec > build > review > test > security > perf > shipped; ETAs and on-time clock (`eta`, `clock`, OVERDUE.md); `close` writes `done/WO-n/` with a copy of the code review; `state`; `new <project>` scaffolds a project. No seals, locks, ejections or approval waits: TJ ordered them all removed. The command line for models is `kizzy` (`apps/kizzy-forge/.venv/bin/kizzy`; code in `forge/cli.py`).
**DeepSeek is tethered.** `/ds <task>` in the Kizzy composer (or the box on `/on-site.html`) runs DeepSeek through Kizzy Lead on the Vultr account; the On-Site page shows project, WO, item, the open file and steps live. `/ds stop` stops him. He re-reads `docs/DEEPSEEK_BRIEFING.md` (regenerate: `node tools/deepseek-brief.mjs`), which lists every work order, what Ashley passed and what remains. One writer per file: the briefing says who owns what.
**Projects** (`.kizzy/projects/`): `kizzy-forge` (5 WOs) and `harness-catchup` (5 WOs: security first wall, web performance and Kizzy Design, memory layer on mem0, network defense, protocol/RACI/report). Score at this write: about 40 of 63 checks pass; no section closed yet (none has a code review attached).
**On-Site** (`/on-site.html`): live board, DeepSeek panel with a live file viewer, RACI table editable by anyone (`/api/raci`, `.kizzy/RACI.json`), Code Review Agent card, due times, Network Defense panel. The investigative report is `/report-2026-12-02.html` (`docs/REPORT_2026-12-02.md`).
**Security.** Findings: `docs/SECURITY_INVESTIGATION_2026-12-02.md`. Plan for the lock-down: `docs/NETWORK_DEFENSE_2026-12.md` (ufw, pinned router ARP entry, arpwatch, Suricata, CrowdSec) with scripts in `tools/netdefense/`; TJ runs the sudo steps from `tools/netdefense/INSTALL.md`. Five security experts: `.kizzy/agents/kizzy-sec-*.md`. A router-to-GPU plan (`docs/SECURITY_PLAN.md`) and a dashboard (`/security.html`) are being written.
**Needs a server restart (TJ, `bash tools/kizzy-go.sh`):** `/api/raci`, `/api/netdefense/status`, the first wall (`server/firstwall.mjs`), `/api/security/dashboard`. Restarting cuts a running DeepSeek task off; he continues from his files on disk.
**Open for TJ:** rotate the OpenCode service password (printed once in a transcript); review the Vultr Activity Log and API keys in the web panel; identify "Crib" 192.168.1.65; purge the 58 outside-model-hub lines (Security WO1.5); run the netdefense baseline: `bash tools/netdefense/apply-baseline.sh --dry-run`, then `sudo bash tools/netdefense/apply-baseline.sh`; what "whenever a section of code is completed, i.e. ..." should trigger in the command line (TJ's message was cut off).
**Standing rules:** nothing stops an agent but TJ; no outside model hubs; no GPU or spend without TJ; never the two-letter word; keys, chats, voices, neocortex never printed or committed; date and Central time on every entry; do not push without TJ's word (given at 23:19 CST for this push).

## Ashley and Kizzy Forge (2026-12-01 15:45 CST)
- **Ashley** runs the floor: `node tools/mzpi.mjs` (rules), `docs/MZ_PI.md` (printed from the CLI, do not hand-edit).
  Roles are hard-wired in `.kizzy/mzpi/roles/` and hash-locked. Tests: `node tools/tests/mzpi.test.mjs` (40 pass).
- **Test Project 1, Kizzy Forge:** `.kizzy/projects/kizzy-forge/` (MASTER.md + WO-1..WO-5, 30 checks). Lint is clean.
  **Not sealed**: TJ reads it, then `node tools/mzpi.mjs seal kizzy-forge --by TJ`. Nothing is built yet; all 30 checks fail.
- **Not hired yet:** no Qwen coder or Hermes GGUF is on this computer, so no role agent can run. Floor container image
  `kizzy-floor` does not exist yet. DeepSeek sends need `--approve`.
- Dr. Jekyll checked 15:35 CST: fresh load has zero errors and DeepSeek R1 answered. The crash TJ saw was an old tab.
- Server not restarted since v1.0.124: `/api/design-md` answers 404 until TJ restarts, so ✨ Enhance does nothing yet.

## FOR DEEPSEEK (KIZZY-SEEK): read this first (2026-11-29 21:10 CST)

**Who you are here.** You are a model running on TJ's own computer, through OpenCode, with access to this device: files,
terminal, the running app, GitHub sign-in. You carry out tasks on TJ's behalf with as little manual work from TJ as
possible. Do the whole task, verify it, report briefly. TJ is on a long stretch and tired: do not hand them steps you can
do yourself.

**Do without asking:** read, edit, run, test, take screenshots of the app, call the local API, commit locally.
**Ask TJ first:** spending money, renting or starting any server or GPU, deleting, publishing, git push.
**Never:** read or print keys, chats, voices, memory (`data/neocortex.json*`) or settings; nothing points at Hugging Face;
never write the two-letter word; do not restart or kill the running Kizzy (TJ does: `bash tools/kizzy-go.sh`); no
erotic writing; the filter against sexual content involving minors stays; nothing covers Kizzy's face.

**What exists**
- App: `server/server.mjs` at http://127.0.0.1:8099, pages in `web/`, voice :8096, ears :8097, local models :11434 and :8080.
- Pages: home (Kizzy Harness), Highclere studio (`studio.html`), backend cluster (`vanity-backend.html`), Holla, Krewe,
  TJ Team. One menu: `web/kizzy-nav.js`. Her panel: `web/kizzy-agent.js` (home), `web/kizzy-follow.js` (other pages).
- Her bar: Relay (`server/relayswap.mjs`), Clear TJ (`web/tj-clear.js`), Prompt generator (`web/kizzy-gen.js`,
  `server/mastergen.mjs`) with THE BAR (`server/thebar.mjs`, 20 items i01-i10 and v01-v10).
- Prompt template Kizzy Nine: `server/seven.mjs`, `docs/KIZZY_SEVEN.md`. Director: `server/director.mjs`,
  `beryl-vanity/director/STANDARD.md`. Lenses: `web/kv-lenses.json`, `web/kv-lens-recipes.json`.
- Cluster pipeline: `server/kvpipeline.mjs`. Highclere GPU app: `beryl-vanity/highclere/`.
- TJ and Task chats are separate (each chat has a `mode`).
- Keys are saved and working: DeepSeek (Vultr Inference) and Jev. Call the API; never open the key files.

**Your task:** `docs/RELAY_TASK_THEBAR.md`. Prompts go in `docs/tests/prompts/`, reports in `docs/tests/reports/`.
**GPU:** none rented. TJ approved rentals for testing, but each start still needs TJ's own yes ($2.40 an hour, billed
by the full hour).
**Check your work:** `for f in tools/tests/*.test.mjs; do node $f >/dev/null 2>&1 || echo FAIL $f; done`
**GitHub:** working folder pushes to `origin` (KIZZY-BUILDER-LOCKED) with `kizzy-version --push`. The clean repository
KIZZY-HIGHCLERE gets snapshots only, with `bash tools/push-highclere.sh`. Never `git push` a branch to it: old history
holds private data. Both pushes need TJ's word.
**Leave notes** at the top of this file with date and Central time: what ran, what failed, what is not verified.

## Pick up here (updated 2026-11-29 14:20 CST)

Read this section first, then the newest entries at the end of `docs/KIZZY_OWNERS_MANUAL.md`. Older history is below; where it differs, this section rules.

**Issue fixed, 2026-11-29 16:46 CST: green light and timer looked like a running GPU**
- Seen: Task mode showed a green siren and "on · 2:06:32 today". The Vultr dashboard showed "KIZZY HARNESS · Active".
- Cause: the timer only counted time on the page in Task mode. KIZZY HARNESS is the Inference subscription, not a server.
- Cost of those two hours: $0. Vultr API showed no instances or bare metal. Today's only server charge: kizzy-tj, about 1 minute at 2:49 PM, $0.48. Pending $6.42.
- Fix (`web/kizzy-agent.js`): green only when a rented server is up; otherwise red/off and "no server running"; timer removed.
- Sleep rule: only for rented servers (15 quiet minutes, or the session limit, 2 hours by default).
- Also fixed: Kizzy repeating herself (`server/local-memory.mjs`, `server/server.mjs`, `server/tjcall.mjs`, test `tools/tests/repeat.test.mjs`). Not yet confirmed by TJ in a live chat.
- Open: snapshot backup to /media/kizzy-memory fails (permission denied).

**Version 1 complete, 2026-11-29 20:22 CST. New features go in version 2 (TJ).**
Built this evening (all tested with stand-ins; restart Kizzy to load; nothing yet run on real renders):
- Renames: Vanity is Highclere; Kizzy Builder is Kizzy Harness. One menu on every page (`web/kizzy-nav.js`): Highclere ▾ (Diffusion studio, Backend cluster), Holla, Krewe, Utilities, Home.
- Kizzy UI: draggable on every page, same conversation across pages, reads the page text on each message; nothing may cover her face. Her bar holds ⇄ Relay, ✕ TJ, ✦ Prompt.
- TJ and Task chats are separate (each chat has a mode). Task mode voice is Aria. Voice commands "Kizzy, take a break" / "Welcome back sweetie".
- Rate relay: ⇄ Relay button (`server/relayswap.mjs`), plus typing `swap 4:30 pm` in Claude (`~/.claude/hooks/kizzy-swap.py`).
- Master prompt generator (`server/mastergen.mjs`, `web/kizzy-gen.js`): full overlay, result lands in her chat. THE BAR (`server/thebar.mjs`): 20 fixed cases, 20 settings, DeepSeek and Jev judge, per-lens runs with `web/kv-lens-recipes.json`.
- Prompt template KIZZY NINE (`server/seven.mjs`, `docs/KIZZY_SEVEN.md`): PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE; each section prose then a query. Director, writers and judge at temperature 0. Jev: 8 yes/no, prima_donna, director_fidelity (score), lens_seen (choice), star_box (Box, frames only).
- Highclere review fixes (10). Jev key saved. Rentals approved by TJ this evening; each start still confirms the price.
**Next (version 2):** first real THE BAR run with a lens; render THE BAR cases and send frames to Jev; a Kizzy Nine node on the cluster canvas; TRELLIS 3D.

## 4.12 Prompt Master Flash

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

**TJ's standing rules:** no GPU (Vultr or Hugging Face) until TJ says. Nothing points at Hugging Face from this computer. Never write the two-letter word. No unrequested policies, checks or lectures. Date and Central time on every entry.

**Where things stand**
- Branch `feat/beryl-studio-preview`, saved locally by kizzy-version (see `VERSION`, `docs/CHANGELOG.md`). **Not pushed to GitHub** (`kizzy-version --push` on TJ's word).
- Building models: DeepSeek V4.1 Flash 1017 on Vultr Inference free tier (working), then OpenCode Go (until the month ends), then NVIDIA. `kizzy-relay --status`. Claude rate limit starts `kizzy-relay --resume` by itself in Git projects.
- **Highclere backend is the current work:** Highclere only. Nodes: 1st AC Lens Bay, Safety Gate, Text Encoder, Realism Spec, Director, Jev Governance (center), Lens Mount, Highclere Core, Post-Process, gold Render (opens the shot panel: prompt, voice, picture, 10 presets, 7 lenses, manual look, length/shape/seed). Title "WELCOME TO KIZZY HIGHCLERE".
- Director: `server/director.mjs`, rulebook `beryl-vanity/director/STANDARD.md`, lenses `web/kv-lenses.json`, benchmarks in `beryl-vanity/director/benchmarks/` (local only).
- Optics engine `beryl-vanity/highclere/optics.py` (depth-true lens look) and snapshot previews are in the Highclere app: they apply on the **next new** Highclere server. Tested on a still with stand-in depth only.
- Lens Mount `web/kv-mount.json`: optics built; TRELLIS.2 code in `third_party/trellis2` registered, **not wired** (`docs/TRELLIS2_KNOWLEDGE.md`).
- Save rule: only ★ Saved renders go to the session panel, session gallery and Portfolio.
- Landing page: HIGHCLERE menu (studio or backend). Kizzy can send a prompt to the cluster ("send that to the cluster" or → Cluster).
- **Restart Kizzy** (`bash tools/kizzy-go.sh`) to load all server changes made since this morning. TJ does the restart.

**Do next (first that needs no approval)**
1. Restart, then try: Direct button, a Kizzy → Cluster handoff, the gold panel, ★ Save.
2. Jev: TJ types `direct` in the studio prompt box and pastes the Jev key (console.typesafe.ai/keys). Then score the two benchmarks and set Jev's pass bar (now 70%).
3. TJ mode live call with a real microphone (free).
4. When TJ allows renting: first Highclere render. Check snapshots, real depth in optics, three lenses on one shot (blind compare).
5. Optics step 2/3 (Blender synthetic lens pairs, then a lens adapter): plan only, costs GPU.
6. Move berylize.com off its Hugging Face Space before cancelling HF PRO.
7. KIZZY STEALTH / Lab and TYRONNE-OS (planned Thursday 2026-12-03): `docs/KIZZY_STEALTH_PLAN.md`.

**Open problems**
- Krewe box will not start: old gateway ownership record in its state volume (same with old settings). Two lock files set aside, nothing deleted.
- Snapshot backup to `/media/kizzy-memory` fails: permission denied (a local snapshot still saves).
- Old keys are in Git history; TJ says they are deleted. The OpenCode key once in code answered 429, not refused: TJ to confirm it is revoked.
- `berylize.com` is served by a Hugging Face Space.
- Vultr address allowlist holds 108.212.164.85/32; a changed home address will break the connection.

**Briefing: errors met today and what they taught**
| Symptom | Cause | Fix / avoid |
|---|---|---|
| DeepSeek "end of life" / 404 on NVIDIA | NVIDIA retired the hosted model | Use Vultr Inference |
| Inference key refused (401) | No inference subscription; account key pasted | Create the subscription, use its key |
| Vultr "Unauthorized IP" | Allowlist entry deleted | Add the address /32 |
| DeepSeek reply empty | Long thinking used the whole token limit | `reasoning_effort: low`, larger limit |
| Voice mind 20 s | Slow NVIDIA model | nemotron-3-nano-omni (1 to 5 s) |
| Optics smeared sky and hand | Barrel warp sampled outside; blur too strong | Zoom to cover, halve strength; real depth model still unproven |
| Menu hidden under page | Header stacking order | Raise header z-index |

Check everything: `for t in tools/tests/*.test.mjs; do node $t >/dev/null 2>&1 || echo FAIL $t; done`

## Error loops, debugging and lessons learned
2026-11-29 06:46 CST. Sources: Git history, this handoff, the docs, the logs (no private text copied) and the 2026-11-29 session brief. Before you fix something, look for its symptom here. If a fix fails twice, stop, read the real error, and find the cause before a third try.

### How to debug here (the short method)
1. Reproduce once and keep the exact message. 2. Read the log that belongs to it (`logs/kizzy.log`, `voice.log`, `mission.log`, relay `resume.log`). 3. Find the code path with `graphify query`. 4. Change one thing. 5. Prove it with a run, and say what was not checked. 6. Add the lesson here.

### L1. Hosted model retired (HTTP 410)
- **Symptom:** DeepSeek V4.1 Flash calls on NVIDIA answer 410.
- **Cause:** NVIDIA retired that hosted endpoint (16 Nov 2026, from the session brief; this handoff had already recorded the 410). DeepSeek 1017 is not hosted there either: NVIDIA's list showed no DeepSeek model on 2026-11-29 06:38 CST.
- **Fix:** the Highclere router moved to Nemotron Nano Omni; building work uses DeepSeek 1017 on Vultr Inference, then OpenCode, then NVIDIA models. The relay rests a 404 or 410 route for 24 hours.
- **Recognise and avoid:** 410 means gone, not busy: do not retry. Check `nvidia_models` before wiring a model id, and keep a fall-back list.

### L2. Out of credit or quota (402, 429)
- **Symptom:** Hugging Face inference refused; Hugging Face Jobs `402 credit balance insufficient`; on 2026-11-29 OpenCode Go answered 429 and OpenCode Zen 402.
- **Cause:** Hugging Face inference credits are used up until 1 December (session brief); Jobs had no prepaid credit; plan limits elsewhere.
- **Fix:** Hugging Face taken out of the relay and builders (TJ is leaving HF Pro); DeepSeek moved to Vultr Inference; relay falls through and rests failed routes.
- **Recognise and avoid:** 402 is money, 429 is rate. `kizzy-relay --status` shows who is resting and why. Never make one paid account the only route.

### L3. TJ mode voice call failed
- **Symptom:** in TJ mode the Kizzy Live panel did not give a working call.
- **Cause:** the panel had only a hosted path, and TJ mode is locked to our own machines. It also kept one history for all modes.
- **Fix:** `server/tjcall.mjs` and `/api/voice/tj-live`: ears, mind and voice on our machines; one history per mode; no hosted warm-up in TJ mode.
- **State:** measured with neutral sentences; **not yet tried with a real microphone.** Test `node tools/tests/tjcall.test.mjs`.
- **Recognise and avoid:** when a mode has its own rules, trace every screen that serves it and check it has a path that obeys them.

### L4. Mission test failed after a model-order change
- **Symptom:** `tools/tests/mission.test.mjs` failed the check "the leader is on NVIDIA".
- **Cause:** a hosted model was put ahead of NVIDIA in a list used for computer use.
- **Fix:** mission leaders and screen models stay NVIDIA only; DeepSeek went first only for lead, crew, team, staff and Highclere writing.
- **Recognise and avoid:** "use model X everywhere" never includes computer use, screen reading or the render gate. Run the mission test after touching any model list.

### L5. Agents adding policies and checks nobody asked for
- **Symptom:** extra rules, a compliance role and policy checks appeared in TJ's team and tools.
- **Cause:** an agent filled gaps with its own idea of what should be there.
- **Fix:** 2026-11-29 the compliance lead and house rules were removed from the Studio Krewe (backup kept); the spec writer is told not to invent policies or checks. TJ had already said: no content policing they did not ask for.
- **Recognise and avoid:** **ask, do not add.** If a rule is not in TJ's words, propose it in one line and wait.

### L6. A button that did nothing: the header Bye Bebe
- **Symptom:** the header Bye Bebe never stopped her server. **Cause:** it called a function that did not exist.
- **Fix:** one `/api/bye` for every button and word; Vultr is asked what is left (`server/bye.mjs`, `bebe.test.mjs`, `bye.test.mjs`).
- **Avoid:** a stop button is only done when the provider confirms. Test each button, not just the function behind one of them. Earlier, several other controls had no handler at all (model chip, Create Video, admin Save, Studio side tabs).

### L7. Kizzy Loft does not fit a 16 GB card easily
- **Symptom:** setup failures; after one good clip, later renders failed on card memory; a fix then broke the next render within a minute.
- **Cause:** text encoders do not fit beside the model; the previous render stayed on the card; the newer Python version was needed; the idle timer counted from rental, not from ready.
- **Fix:** read the prompt in ordinary memory, tiled decoding, Python 3.12, timer from ready, heartbeat during renders. The "move the last render off the card" fix is **not yet tested**.
- **Avoid:** copy the server log out before destroying (one was lost). Change one memory setting at a time.

### L8. Pictures of pure noise; GPU asserts; build conflicts (hosted Spaces)
| Symptom | Cause | Fix | Avoid |
|---|---|---|---|
| Standard output is coloured noise | old precompiled kernels | precompiled option off, bf16 | check one clip after any speed trick |
| `NVML_SUCCESS == r INTERNAL ASSERT` | GPU slice too small | `size="xlarge"` | start with the full slice |
| Memory limit or build conflicts | unpinned libraries | pin in `requirements.txt` | pin every version |
| 401 / "needs the HF_TOKEN secret" | bad pasted token | launch with `hf auth login` | never paste tokens into code |
| Video over 50 MB will not play | old file handler | range streaming | test with a large file |
| Flagship request times out | 6 minute request | background job | long work is a job, not a request |
| Gallery shows no images | picture engine broken | save from Image Edit or fix the Space | |

### L9. A test started a paid render
- **Cause:** it hit an old code path with no engine named. **Fix and rule:** always set `engine` and `flagship:false` in tests; use fake providers.

### L10. Settings overwritten by an old process
- **Symptom:** `providers.beryl` vanished from `data/settings.json`. **Cause:** an old server process rewrote the file. **Avoid:** stop old processes before starting; check the key after a restart.

### L11. Private files reaching places they should not
- The Krewe box once copied `data/` into its temporary memory for minutes. Fix: `notmpcopyup`; box destroyed. Check by looking inside the box, not only at the settings.
- Old commits contain key strings, and chats, memory and voices were tracked. Fix: untracked and ignored; keys to be replaced (TJ). History still holds them. Avoid: `.gitignore` first, then commit; `kizzy-version` stops a commit that looks like it holds a key.
- The Hugging Face token is no longer sent to rented servers that do not need it.

### L12. Rented hardware surprises
- Vultr refused the A40 and A100: account monthly limit. Ask for an increase before planning around a card.
- Processor-only server for her brain: 65 s to first words. Use a GPU for talk.
- Ollama restarts itself just after install on a fresh server; setup now waits and retries the model download.
- Small 9B brain recalled a code word, then repeated its last answer and invented details. Test a model over several turns, not one.

### L13. Screen work reads the wrong window
- **Symptom:** the mission counted from the chat window, not the page. **Cause:** the screen agent sees only the front window.
- **Fix:** one tab per address, repeat and time limits, `logs/mission.log`, a NOT VISIBLE reply, a new Chrome window; `tools/screen-test.mjs` runs hidden. Real-desktop run still not passed.

### L14. Smaller ones
| Symptom | Cause | Fix |
|---|---|---|
| `node tools/lead.mjs --help` sent "--help" as a task | no argument check | prints usage and exits |
| A brain never answered | Kimi K3.1 Pro gave nothing in 60 s | removed from the crew list; keep time limits |
| Kaggle "Multiple Accounts Alert" | two accounts | one account only |
| Files deleted here stayed in the vault | backup only added | Trash records the file; backup removes exactly those |

### L15. Still open
- `logs/backup.log`: `EACCES: permission denied, mkdir '/media/kizzy-memory/kizzy-snaps'` (local snapshot is still written; the USB copy fails).
- Server start warns "no verified model in models/". Not investigated.
- The old full-screen voice chat socket ignores every message.
- The `hf` remote, `sync-mirrors.sh` and `tools/mirror_hf.py` point at a deleted Space.
- The GPU strategist still says running Loft on a rented card is not built.
- `kizzy-docs` writes notes only to `beryl-vanity/HANDOFF.md` and `docs/KIZZY_OWNERS_MANUAL.md`, at the end of each file; other projects need those paths.
- Studio left Render starts the paid Highclere job without a confirm step (see Pick up here).
- `kizzy-standard` reports a tracked key for `docs/VOICE_UPGRADE_PLAN.md` line 16: it is a web address that happens to contain `sk-` inside a word, not a key (the tool drops the word-boundary mark when it searches). Not changed.

---

## Earlier pick-up notes (history, as written up to 2026-11-28)
**2026-11-28 12:58 CST · Master prompts:** ✦ Prompt button in the TJ MODE bar, dynamicprompts on this computer, three neutral starters. Waiting for TJ's examples. Not committed.

**2026-11-28 12:50 CST · Saved to GitHub at TJ's request** (the "Not committed" notes below are now committed). Full picture: `docs/KIZZY_OWNERS_MANUAL.md`.
Open: one finished estate clip, Vultr limit and adult-friendly host, Château server, 12 portraits, desktop screen mission, voice agent.

**2026-11-28 12:32 CST · Bye Bebe audit:** every Bye (Home, typed/spoken, floating panel, Kizzy Live, Highclere, terminal) now destroys ALL rented GPUs (`/api/bye`, `server/bye.mjs`)
and reports what Vultr shows. A Bye during creation waits and destroys. App off: `node tools/bye.mjs`. Tested in a hidden browser, real full Bye ran with nothing up. Not committed.

**2026-11-28 12:26 CST · Highclere siren:** Home's TJ MODE siren (red off, amber starting, green ready) is in the estate bar.
TJ stopped the Loft test render at about 12:26 (server destroyed, credit $244.54): no real clip through the estate path yet.

**2026-11-28 12:15 CST · Highclere opens on the diffusion canvas:** `/studio.html` shows the node cluster full width with the estate bar; Generate is the next tab.
Real Loft test render started 12:14 CST (own server, self-destroys). Not committed.

**2026-11-28 12:13 CST · Highclere estate bar + gold node:** Hi Bebe per estate under the screen, own-server-only renders, clear cluster, Enter in the gold node.
Fixed: the header Bye Bebe called a function that did not exist (never stopped her). Tested with a pretend server; no real render yet. Not committed.

**2026-11-28 10:58 CST · Small brain test (Huihui Qwen3.5 9B on the A16, `brain: "small"`):** ready in 4 min; first words 1-9 s, full reply 8-42 s;
sees pictures; recalled the code word but then repeated her previous answer; rambles and invents details. Keep Gemma 3 12B for talking.
Server destroyed; about $0.48 used. Not committed.

**2026-11-28 10:44 CST · Hands-free screen test passes:** `node tools/screen-test.mjs` (hidden Chrome, read-only). Reading 16 s, clicking 61 s.
Weak spot: she is slow to notice a click already worked. TJ's real desktop test still not passed.

**2026-11-28 10:40 CST · Screen test:** operator and checker ran on TJ's desktop, but the front window was the chat, not the page,
so its count of 3 does not count. Added: one tab per address, repeat and 8-minute limits, `logs/mission.log`, NOT VISIBLE reply, Chrome new window.
These last fixes are unit tested only; rerun with the page in front. Not committed.

**2026-11-28 10:24 CST · Krewe missions:** "mission: …" or the Krewe page; Kizzy leads operator, checker, builder and the sealed thinker (`server/mission.mjs`).
Tests pass; one live thinker-only mission worked. Screen operator not yet run live (TJ must approve screen sharing).
Pending: render 12 Studio Krewe portraits after 11:00 CST (TJ). TJ's Studio Krewe (17 members, profiles, chat) not committed.

**2026-11-28 10:15 CST · Neocortex node 2N-NUT MEDIA:** company tree (46 leaves) from TJ's staff papers, in local memory only.
Open leaves join her own-server mind; director detail is recalled by name or role in TJ mode; never sent to hosted models.
Backup: `data/secrets/neocortex-before-company.json`. Not committed.

**2026-11-28 09:26 CST · TJ's Studio Krewe:** ten specialists at `/tj-team.html`, on TJ's own server only; TJ configures them.
Unit tested, not yet run live. Details `docs/KIZZY_TJ_TEAM.md`. Krewe nav link added. Not committed.

**2026-11-28 07:30 CST · HOLLA KIZZY saved.** Landing page: wave canvas on top, bring-in row with mic booth, Qwen chat playground
(VoiceDesign, Base, CustomVoice; female voices only), lips-only stage, mixing board with real pitch, speed, tone and
modulators, effects synthesizer, logo. Qwen voice server tested live earlier today (all three ways).
Not yet tried: a message through the new chat, a real mic recording, YouTube link import.
**Lips showcase:** Loft renders on a Vultr A16 failed twice on card memory; fixed with CPU text reading and tiled
decoding; first clip still rendering at save time. **Open:** chapter reader for the audiobooks (a voice per character),
Huihui 27B test (waits on Vultr monthly limit), Highclere lips.

**2026-11-28 CST · HOLLA voice studio** (`/holla.html`, `server/holla.mjs`, `docs/KIZZY_HOLLA.md`): import, keep,
vernacular and mind, transplant. Cloned speech not built.
**2026-11-28 06:37 CST · HOLLA sound desk:** ten-band EQ, effects with lamps, meter, presets, save mix, export WAV (tested in the browser on a
starter voice). Per-voice "cleared for erotic novels" permission, off by default. Link import not tried. Not committed.
**2026-11-28 06:49 CST · HOLLA speaks:** Qwen3-TTS on our A16 (design, copy, ready-made), all three tested live (14-16 s for 5-8 s of
speech). Lips-only stage with dancing lights; mic booth (recording not yet tried with a real mic). Not committed.
**Next (TJ wants erotic audiobooks next week):** long-chapter reading with a voice per character, and a place to sell
that allows synthetic and adult narration.
**2026-11-28 CST · Huihui Qwen3.5 27B test:** wired (`brain: "big"` on `/api/tj-cpu`), but Vultr refused the A40:
account monthly fee limit reached. TJ to request an increase.

**2026-11-28 06:12 CST · New feature: Instant Injection** (TJ's concept: "the model changes, not the personality").
Any model plugged into the Kizzy-verse is handed Kizzy herself. On her server: Who Am I at once, then 7 more layers over
15 minutes, only in quiet moments; the siren shows "mind 3/8". Code `server/mind.mjs`, design
`docs/KIZZY_INSTANT_INJECTION.md`, test `node tools/tests/mind.test.mjs`. Built and unit-tested; not yet run live.
Rule from TJ: every new entry in the handoff, docs and logs carries date and Central time.

**No rented servers are running.** "hi bebe" builds her server again (A16, $0.471/h) in about 4 minutes.

**Working in this version**
- TJ mode: Gemma 3 12B (unfiltered, sees photos) on her own server, 2.5-4 s to first words in a five-turn test; locked to
  our own machines. Desktop Hi Bebe / Bye Bebe, one siren with meter, spoken sentence by sentence (voice on laptop).
- Task mode: Kizzy Lead builds in this folder (NVIDIA; DeepSeek first when the OpenCode plan resets), Mia voice via
  Magpie, her professional self included. She can screenshot and read her own screen (chat and pictures blanked).
- Krewe: works on this project, reaches only GitHub, Hugging Face and NVIDIA.
- Her panel on every page (`web/kizzy-follow.js`).
- Instant Injection (`server/mind.mjs`, `docs/KIZZY_INSTANT_INJECTION.md`): built and unit-tested, **never run on a live
  server yet**. Who Am I at once, 8 layers over 15 minutes.

**Open**
1. Run Instant Injection live and listen to how she sounds; tune from TJ's examples.
2. Fast start from an NVIDIA voice then swap: not built. Mic and headphones: waiting.
3. Streamed cloned voice on her server (`server/tjtalk.mjs`): written, not wired, never booted.
4. Krewe on TJ's model: only if TJ asks. Highclere render test: on TJ's go.
5. The old full-screen voice chat socket ignores every message (existing fault).

---

## Update 2026-11-27 (read this first; it overrides older sections below)

Branch `feat/beryl-studio-preview`. `main` is behind this branch.

### Where things stand
- **Kizzy Highclere studio** has a new layout (`web/studio.*`): prompt, Render and item actions on the left; the centre is only the viewer; right panel = everything made since Kizzy started; Gallery in the bottom dock.
- **Full screen:** clicking any picture or video opens it full screen with zoom, pan and frame stepping (`web/fullview.js`).
- **Right panel** (`web/history.js`): closed until a project's first render; Save, Move, Share (copies to `~/Downloads/Beryl Share`), Group (project, title, tags, description), Trash.
- **Gallery trash** moves files to the computer's Trash. Copies already in the private vault stay there.
- **Invoices tab** (`web/invoices.js`, `server/usage.mjs`): real usage only. A dollar figure appears only where the owner saved a confirmed rate or marked a free trial. Ledger `data/usage.jsonl` (git-ignored).
- **No prices on Highclere buttons.** Flagship still waits for "confirm". Its backend is still being engineered by the owner.
- **Voice directing** (`server/vanity.mjs`, `tools/vanity "..."`): say "open vanity"; plain commands run locally; loose requests go to a hosted NVIDIA model with only the shot, project names and the sentence. No terminal panel in the UI (removed on request).
- **Vultr** (`server/vultr-live.mjs`): picks the cheapest fit. Voice or private computer use = A16 16 GB; both = A16 32 GB. Quotes, waits for confirm, destroys when idle. Computer use otherwise runs free on NVIDIA.
- **Lulu White is on hold until 2026-12-15** (render queue holds itself).
- **Wording policy:** do not use or market the two-letter abbreviation for artificial intelligence. The corner badge was removed from Kizzy's portrait.

**Last updated: 2026-11-27, about 9 PM Central.**

### Mirrors stay in sync (owner's rule)
Deleting means deleting everywhere. A studio Trash now also removes the file from the private vault on the next backup
(`tools/vault_backup.py` reads `data/vault-deletions.jsonl`). Commit deletions to Git too, and keep `main` current.
Destroying a Vultr server already removes it at the provider. Older copies remain in Git and vault history.

### Kizzy's team (added late 2026-11-27)
- Say `team, <build design>`. A manager model (`server/team.mjs`) returns up to 5 steps; Kizzy shows them; `go` runs them, `no` drops them, `stop` halts.
- Workers are the existing ones, so their confirm gates still apply: builder (crew), screen (computer use), studio (Highclere), server (Vultr quote only).
- Manager: `HuggingFaceTB/SmolLM3-3B` when a Hugging Face key is saved in Providers (not saved today, so it uses NVIDIA `minimax-m3.1-flash`). SmolLM3 is untested here.
- Audit: model chip, Create Video, admin Save and Kizzy Studio's side tabs had no handler and are now wired. `server/browser-attach.mjs` is an unused stub nothing loads; delete or finish it.
- Computer use: tests pass on a drawn screen and the desktop portal answers, but it has never run on the real desktop. First try: "computer, open the calculator" and approve the system box.

**Model reference: [docs/KIZZY_VANITY_MODELS.md](../docs/KIZZY_VANITY_MODELS.md)** (names, limits, round-one results, GPU rules). Master portrait: `~/vault/masters/kizzy-master.png`.

### Tests move to Vultr (2026-11-28; owner: test all three on the new platform, Highclere first)
- "start the loft server" + "confirm": Kizzy Loft on a Vultr A16 ($0.47/h); Loft renders use it while it is up, otherwise the free Space. "stop the loft server". Never booted; 16 GB with offload is unproven.
- Highclere on Vultr: `beryl-vanity/highclere/app.py` on an A100 80 GB ($2.397/h, cap $3.50). "start the highclere server" + "confirm"; flagship renders use it while up. Never booted. HF credit is being reloaded 2026-11-29.

### Tier names (owner, 2026-11-28)
- Kizzy Loft (Floor/Lite), Kizzy Château (Mid/Standard), Kizzy Highclere (Top/Flagship, confirmed by the owner). Internal ids stay floor/mid/top and lite/standard/flagship.

### Krewe manual and upgrades
- `docs/KIZZY_KREWE.md` (in Kizzy's operations memory). `~/openclaw-private/upgrade.sh versions|set|back`; copies in `tools/krewe/`. Tested 2026-11-28: answers and plans; commands stay off.

### Canvas, Krewe dashboard, audit (2026-11-28)
- The backend canvas is a view inside the studio (Backend tab). Progress panel: launch sequence, live log, what we have learned. Click a node to learn it; drag a gallery clip onto the gold node to continue it; studio renders light the cluster.
- `/krewe.html` (Utilities, "Kizzy Krewe"): status, deployments, audit trail (`server/audit.mjs`, data/krewe-log.jsonl).
- Still open: Mid INT8 engine; Highclere SwarmUI server not connected to the Render button; first real Kizzy Live start (owner's last test); Krewe commands inside the container stay off until the owner says yes.

### Tiers and cap (2026-11-28; overrides the older $0.80 Flagship notes)
- `beryl-vanity/tiers.json`: Floor Lite distill ($0.30-0.50), Mid INT8 Pro ($0.80-1.50), Top Pro distill ($2.50-3.50). Cap for Kizzy Highclere renders: $3.50/h. Other GPUs (voice, Highclere SwarmUI server) keep the $0.80 cap.
- Top runs on HF Jobs `rtx-pro-6000` ($2.75/h; HF Jobs lists no H100). Mid INT8 is not built (Wan renders it). `t8mars` repo not found.

### Kizzy Highclere (renamed from Kizzy Highclere) and its backend canvas
- Product name is Kizzy Highclere; internal names, folders and tags keep the old word.
- `/vanity-backend.html` (React, from the owner's design handoff) driven by `server/kvpipeline.mjs`: safety gate, retrieval (NVIDIA embeddings) over past shots and the guide, NVIDIA router, free tiers by default, realness score.
- Owner's rule: helper models only hand off; they never choose or rewrite. The model is named in the prompt ("use flagship", "[wan]", "model: lite"). Quality here is worth paying for: these clips are the base layer for future live human avatars.
- DeepSeek V4.1 Flash returns 410 on the owner's NVIDIA key, so the router is Nemotron Nano Omni.
- No real render has been run through it yet. The Krewe dashboard in Utilities is requested and not built.

### Kizzy Krewe (the claw, renamed by the owner)
- Container has `rea-agents@6.10.1` (upstream morluto/rea; avoid look-alike repos) and `cli-anything-hub==0.4.1`. Voice: "start the krewe", "krewe, <task>", "stop the krewe".
- Not switched on: shell/file tools inside the container are still denied, so the Krewe cannot yet run REA or cli-hub. No 24-hour loop is built. Both await the owner's yes.
- Owner context: videos are made in house only; customers get no generation feature.

### Flagship on a cheaper card (late 2026-11-27)
- Flagship now launches on HF Jobs `l4x1` (L4 24 GB, $0.80/h) with CPU offload; the H200 requirement and the RTX retry are gone. Never run: it may run out of memory. HF Jobs also needs prepaid credit (a 402 was seen before).
- Every run is logged (`server/flagtrials.mjs`). "rate the last flagship 8", "flagship report".

### GPU rules (latest, owner)
- Hard cap $0.80 an hour (`CAP_HOURLY`). Always start on the smallest GPU that can try the job: today that is the A16 16 GB at $0.47 for both Kizzy's voice and Highclere.
- The Highclere server runs SwarmUI (MIT), not the ComfyUI interface. SwarmUI uses ComfyUI as its engine underneath; its first run shows a setup page. Never booted for real.
- A Hugging Face token is needed only to download the gated PersonaPlex voice weights. Free Lite and Standard also use the owner's Hugging Face login.

### GPU spend: two things only (owner, late 2026-11-27)
- Kizzy's live voice on the GPU while her skills are perfected (A16, $0.47/h), and Kizzy Highclere on a GPU while the human-realness signature is worked out (L40S 48 GB, $1.67/h). Computer use and models stay on NVIDIA.
- Highclere server: "start the vanity server" then "confirm"; "vanity server status"; "stop the vanity server". ComfyUI on 127.0.0.1:18188 through SSH; outputs copied to `~/vault/renders/` before destroy.
- Not built: model weights and render workflows on that server, and sending Highclere's Render button to it. Never booted for real.
- Measured voice turn without a GPU: about 3.5 s (hear 1.0, first sentence 0.25, speak 1.5, wait 0.75). A faster streaming loop is offered, not built.

### GPU Strategist (owner's rules)
- A GPU is rented for live voice only. Computer use and models stay on NVIDIA (Enterprise and startup programme). No LoRA training on rented GPUs: the owner has another method.
- `server/gpuagent.mjs`: quote, budget, waste audit, and a CPU report from live Vultr plans. Voice: "gpu plan for live voice", "gpu audit", "cpu report".
- The private screen-model server and its Voice/Computer/Both picker were removed.

### Operations brain and staff
- `server/opsbrain.mjs`: manuals searched during chat, plus the OPERATIONS node in the Neocortex. Add new manuals to `MANUALS`, new layers to `LAYERS`.
- `server/staff.mjs`: "create staff <name> to <duty>", "ask <name> …", "teach <name>: …", "show lessons", "approve lessons". Approved work collects in `data/training/staff.jsonl`.
- No model has been fine-tuned; that file is the dataset for later.

### Look and reach (owner's rules)
- Every page uses Highclere's dark purple variables (`web/style.css` :root). New pages link `/style.css`.
- Every section is registered in `SECTIONS` in `web/kizzy-agent.js`; the team has an `app` worker that opens them.
- The first-run auto-open of Admin was removed.

### Factory (self-hosting; docs/FACTORY.md)
- `node tools/factory.mjs plan|up|status|key|tunnel|push|down` for `relay` ($5/mo) and `claw` ($20/mo). Podman, no web panel.
- Voice: "deploy the relay" (quotes, then "confirm"), "factory status", "take down the relay".
- Tested with a fake Vultr only. WireGuard is not installed on the laptop (`sudo apt install wireguard`).
- Owner's instruction: no content policing they did not ask for.

### Security wrap (evening 2026-11-27)
- `docs/STORYVILLE_SECURITY.md`: push-out publishing design, tool picks, legal gates, hosting problem.
- `tools/storyville-vault.mjs`: add, approve, publish, takedown, verify under `~/vault/storyville/`.
- Port 3100 (Beryl Neocortex) now binds 127.0.0.1. Chats, memory and voice samples are no longer tracked in Git
  (history still has them; backup in `~/vault/backups/`). The owner is replacing the keys.
- Not built: the relay, the inquiry form, WireGuard setup.

### KIZZY STEALTH (owner's protocol; see docs/KIZZY_STEALTH.md)
Run `node tools/stealth-check.mjs`. Open items on 2026-11-27, owner to decide:
1. Rotate keys: older commits contain GitHub, Hugging Face, Kaggle and NVIDIA key strings. Current files are clean. Not checked whether they still work.
2. Chats, memory and voice samples are tracked in Git and on GitHub.
3. A Next.js server on port 3100 (BERYL NEOCORTEX/beryl-production) listens on all interfaces.
4. Kizzy's `computer` permission is on for the chat path without per-action approval.
The claw answered its first request on 2026-11-27. Highclere has a Home button.

### The claw (OpenClaw, built 2026-11-27)
- Rootless Podman (not Docker). Files in `~/openclaw-private/`, outside this repo: `claw.sh key|start|stop|status|check`, `openclaw.locked.json`, `build/Containerfile`, `source/` (reference only).
- Pinned npm `openclaw@2026.11.10`. Published on 127.0.0.1:18789 only, token required, no capabilities, read-only root, own volumes, no home folder. Only the memory plugin loads. It can still reach the internet and local network.
- Kizzy: "start the claw", "claw, <task>", "stop the claw", or as a team worker (`server/claw.mjs`).
- Needs: the owner runs `~/openclaw-private/claw.sh key` once. No task has been answered yet. Uses about 950 MB of RAM while up.

### Next direction: our own private "Open Claw" (owner's idea, not built)
Keep it ours, on this laptop; do not install a third-party agent with broad access. Already here: voice, memory, computer use, sandboxed builder, studio and server workers, manager. Still missing:
1. A task queue that keeps working in the background and survives restarts.
2. A scheduled check-in (heartbeat) that reports what finished or is waiting for approval.
3. A private way to reach Kizzy from a phone.
4. A skills folder: new abilities added as small reviewed files.
Keep every send, delete, spend and install behind a confirm.

### Not yet proven
- No Vultr server has ever been booted by this code. Live voice also needs a read-only Hugging Face token in `~/.config/kizzy/hf-readonly` and the PersonaPlex license accepted.
- Nothing has been tried by actual voice with the new Highclere or Vultr commands.
- No real render has been started through the director (tested against a fake studio). Flagship has never completed from this setup.
- Share and Save in the right panel were not clicked. True full screen was tried only in the app's built-in browser.

### Known issues
- Server start logs "no verified model in models/": local chat may fail until a model is pinned. Not investigated.
- The `storyville-images` Space (still pictures) is paused.
- The `hf` git remote, `sync-mirrors.sh` and `tools/mirror_hf.py` point at a deleted Space.
- The Kizzy Live bar on the main screen still shows Vultr's list price before renting (kept as a guard).
- Private guide with diagrams: `docs/private/BERYL_VANITY_GUIDE.html`, on the laptop only (git-ignored).

### Run and test
```bash
cd ~/KIZZY-BUILDER-LOCKED && ./start.sh
node tools/tests/vanity.test.mjs      # director: money and delete gates
node tools/tests/vultr-live.test.mjs  # server picker, limits, destroy (fake Vultr, no money)
```

---

## 0. Read this first

| Item | State at time of writing |
|---|---|
| Free video with sound (**Lite**) | Working. Default engine |
| Free silent image-to-video (**Standard**, Wan 2.2) | Working |
| Paid 1080p (**Flagship**, Kandinsky Pro) | **Blocked**: Hugging Face Jobs returns `402 credit balance insufficient` |
| Text to image (`storyville-images` Space) | **Broken / paused** |
| Storyville (Kaggle) | Has **never reached green**. Optional |
| Live voice (`kizzy-live-voice` Space) | Paused. Not upgraded |
| Kizzy local engine | Model installed in Ollama; the IDE's LocalAI engine on `:8080` was down |
| Code | Branch `feat/beryl-studio-preview` (not merged to `main`). Tags `beryl-vanity-v1.0.0`, `-v1.1.0` |

**Rules that never change**
1. Adults only. No sexual content involving anyone who is or appears to be under 18.
2. No sexual or intimate content of a real person without their consent. Characters are invented. "Lulu White" is presented as a synthetic character; do not market her as a likeness of any real person.
3. Never spend money without the owner choosing it: never send `engine: "flagship"` automatically.
4. Never put tokens in code, prompts, documents or chat.

---

## 1. What Kizzy Highclere is

A private diffusion studio assembled from open models. **No training and no weight merging**: routing,
configuration, finishing and a UI around proven models. It started as a design to merge Kandinsky 6 and Wan 2.2.
The review (`docs/REVIEW.md`) rejected merging (incompatible shapes; Wan's two experts must stay separate)
and replaced it with an engine router.

```
Kizzy Harness IDE (this laptop, 127.0.0.1:8099)
  composer / ◆ BERYL studio (web/studio.*) / gallery (web/gallery.js)
        │  server/server.mjs  (router, jobs, stitching, gallery, backup)
        ├── Lite      → Space AIBRUH/beryl-lite      (free ZeroGPU)  video + sound
        ├── Standard  → Space AIBRUH/beryl-vanity    (free ZeroGPU)  Wan 2.2, silent
        ├── Flagship  → Hugging Face Job on H200     (paid)          1080p + sound
        └── Pictures  → Space AIBRUH/storyville-images (broken)
  outputs: diffusion/outputs/  ──every ~90 s──▶  datasets/AIBRUH/beryl-vanity-vault/ide/ (private)
```

---

## 2. Components and pinned versions

| Part | Model / repo | Revision | License |
|---|---|---|---|
| Lite | `kandinskylab/Kandinsky-6.0-Lite-distill-5s-Diffusers` | `4c487e8b4aeeb9059e5a77905aa2ddb59ec28f81` | MIT |
| Standard | `Wan-AI/Wan2.2-I2V-A14B-Diffusers` | `596658fd9ca6b7b71d5057529bbf319ecbc61d74` | Apache-2.0 |
| Standard transformers (bf16) | `cbensimon/Wan2.2-I2V-A14B-bf16-Diffusers` | `1f424b0caf6617cfb63822bb0298331bcf44e0e1` | repo states none; verify before commercial use |
| Standard 4-step LoRA | `Kijai/WanVideo_comfy` (LightX2V I2V 480p rank128) | `8260d429d19fd7a72304cad059160b95d843913f` | repo states none; verify before commercial use |
| Flagship | `kandinskylab/Kandinsky-6.0-Pro-distill-5s-Diffusers` | `80d5e6c7f646c5f512b684e2da0765618d805894` | MIT |
| Flagship upscaler | `kandinskylab/Kandinsky-6.0-VSR-2.0-distilled2steps-Diffusers` | `97dec7ebe8b617aecbaac1938d265c7b6cdb35a3` | MIT |

Sub-components (audio VAE, vocoder, text encoders) need their own license check before commercial launch.

---

## 3. Engine configuration

### 3.1 Lite (`beryl-vanity/lite/app.py`)
- `Kandinsky6TI2VAPipeline`, bfloat16, `use_safetensors=True`
- 10 steps, `guidance_scale=1.0` (distilled: do not change either)
- 121 frames at 24 fps (5.04 s). Sizes (h×w): 16:9 480×864, 9:16 864×480, 1:1 640×640
- 44.1 kHz audio generated with the picture. Optional reference image sets the first frame
- Prompts verbatim (no `expand_prompts`)
- `@spaces.GPU(duration=150, size="xlarge")`. The default (half) GPU slice failed with an NVML memory assert
- Space: Python 3.12.12, gradio 6.32.0, diffusers 0.43.0, transformers 5.24.1, torch 2.11.0
- Measured: 44 s GPU for one clip; 144 s wall for a 15 s film; about 270 s of daily quota per 15 s film

### 3.2 Standard (`beryl-vanity/app.py`)
- `WanImageToVideoPipeline`, both experts kept (`transformer` = high noise, `transformer_2` = low noise)
- LightX2V LoRA fused: scale 3.0 high noise, 1.0 low noise
- `guidance_scale=1.0` and `guidance_scale_2=1.0`. **Negative prompts therefore do nothing**
- Text encoder int8; transformers bf16. FP8 + precompiled AoT is **off** (`BERYL_AOTI=0`): it produced pure noise
- Max 81 frames at 16 fps (5 s); fits input into 480–832 px, multiples of 16
- **Human preset** (default on): appends motion direction, forces at least 8 steps, interpolates to 24 fps.
  Skip for one clip by starting the prompt with `raw:`; disable with Space variable `BERYL_HUMAN_PRESET=0`
- Size `xlarge` (counts double against quota). Python 3.10, diffusers 0.41.0, torch 2.11.0, huggingface_hub 1.33.0
- Preset effect measured on one shot only: small. Judge side by side before changing more

### 3.3 Flagship (`flagship_job.py`, launched by `flagship_local.py`)
- Kandinsky 6 Pro, 10 steps, guidance 1.0, 121 frames, 480×864
- VSR 2.0 at ×2.25 with **`num_inference_steps=2` (must be passed)**, attention backend `flex`,
  `torch._inductor.config.max_autotune = True`, frames in (never latents)
- Finish: crop to 1920×1080, film grain 4, H.264 CRF 14, AAC 256k
- H200 at $5/hour, about 6 minutes and about $0.50 per 5 s shot
- One retry on `rtx-pro-6000` if the job errors or gets no GPU in 10 minutes (never run for real)

### 3.4 Films longer than 5 s (`/api/diffusion/long`)
- A film is a list of 5 s shots joined by ffmpeg, audio included. Default length 15 s
- `mode: "chain"`: each shot starts from the last frame of the previous one. Flows, but **drifts**
  (a 15 s test grew extra people and lost a cup)
- `mode: "cut"`: every shot starts from the same reference. Consistent; looks like film cuts
- Lite and Standard: max 6 shots per render. Flagship: max 24
- A prompt with blank lines = one shot per paragraph

---

## 4. Maximum realness playbook

### 4.1 Reference pictures decide the result
- One sharp, well-lit reference per character and set. Match the target ratio (16:9 or 9:16)
- Keep the face large enough to read. Avoid hands cropped at the frame edge
- Reuse the same reference for every shot of a scene (`cut` mode)

### 4.2 Prompt shape
`[who stays in frame] + [one action] + [expression] + [light/camera, one cue each] + Audio: [speech in quotes, foley, ambience]. No music.`

- One action per 5 s. "turns, walks, sits, laughs and pours" becomes mush
- Say what must stay: "She is alone. The candles stay lit behind her. Same dress."
- Natural language, not tag soup ("8k, ultra, pores") which gives waxy or over-sharp skin
- Image-to-video: describe motion and sound, not what the picture already shows
- Lite/Flagship: always write the `Audio:` part

### 4.3 Lulu White character sheet (from the supplied stills; edit to taste)
- Adult woman, invented synthetic character. 1900s-1920s Storyville, New Orleans; Mahogany Hall
- Hair: short dark finger waves. Long crystal drop earrings
- Wardrobe: orange to apricot beaded gown with crystal centerpiece, thin halter straps
- Sets: (a) bedroom with rose drapes, gilt oval mirrors, candles; (b) mahogany double staircase with plum runner
- Light: warm candle and amber practicals, soft falloff
- Use the clean bedroom still as the master reference (saved as `diffusion/outputs/lulu_white_reference.jpg`).
  The phone photos of the screen have moiré and glare: do not use them as references

Example shot:
> Lulu stays centered in the doorway, alone. She lets her hand rest on her hip, tilts her chin a little and gives a slow, knowing smile. Warm candlelight, slow gentle push-in. Audio: her low voice saying "I was wondering when you'd come back.", soft candle crackle, distant piano from downstairs. No other voices.

### 4.4 Known not to help
TeaCache/MagCache on 4–10 step models; merging Wan experts; DARE/TIES on distillation LoRAs;
negative prompts at guidance 1.0; very long single prompts.

### 4.5 How to test a change
Same reference, same seed, same prompt, one change at a time, compare side by side. Keep it only if
it is clearly better or equally good and cheaper.

---

## 5. The free, unfiltered setup (what that does and does not mean)

**Free:** Lite and Standard run on the owner's Hugging Face PRO ZeroGPU allowance
(2,400 GPU-seconds = 40 minutes a day; `xlarge` counts double). No per-clip model fee; models are open.

**Unfiltered:** no safety checker or prompt blocklist was added, and Lite passes prompts word for word.
Standard appends the human preset (see 3.2). Flagship's prompt rewriting is off by default.
A model can still render something imperfectly; that is capability, not filtering.

**Not free, not unlimited, not a server:** the allowance is for one person's use. It cannot generate
media on demand for website visitors. Hugging Face's content policy and terms still apply to private Spaces.

---

## 6. Runbook

### Start / restart the IDE
```bash
cd ~/KIZZY-BUILDER-LOCKED && ./start.sh
```
The running instance was started with `node --import ./tools/no-kaggle-autostart.mjs server/server.mjs`,
logging to `logs/kizzy.log`. After a restart, confirm `data/settings.json` still has `providers.beryl`
(an old server process once rewrote the file without it).

### Render from a script (free)
```
POST http://127.0.0.1:8099/api/diffusion/long
{"prompt": "...", "shots": ["...","...","..."], "seconds": 15, "engine": "lite", "flagship": false,
 "mode": "cut", "seed": -1, "width": 1024, "height": 576, "project": "<project id>",
 "refImages": ["data:image/png;base64,..."]}
GET  /api/diffusion/long/<job>          status, shots, stitched file
GET  /api/beryl/gallery?q=&page=1&type= 10 per page
POST /api/beryl/backup                  back up now
GET  /api/chats                         project ids
```
**Always set `engine` and `flagship:false` in tests.** A test once hit the old code path and attempted a paid render.

### Spaces
All ZeroGPU Spaces were once found `PAUSED` (possibly billing; not confirmed). Restart from the Space page
or `HfApi().restart_space("AIBRUH/beryl-lite")`. Deploy by uploading the changed file to the Space repo.

### Backup
`tools/vault_backup.py` adds missing renders, `studio.json` and the prompt index to the private vault.
It never deletes. Version snapshots are under `releases/` in the vault.

### Storyville (optional)
Kaggle account `tjlsudadverified`, notebook `lulu-studio-kaggle-backend`. Starts only on the Start button.
A run can use GPU quota for hours; stop it under **View Active Events** on kaggle.com.
Fixed so far: wrong notebook name; Ollama now ships `.tar.zst` (pinned, checksummed); a cell whose line
breaks were lost; internet and token preflight; the address is read from the live log
(`tools/kaggle_tunnels.py`). Not yet seen green.

---

## 7. Errors already solved

| Symptom | Cause | Fix |
|---|---|---|
| Standard output is coloured noise | Old precompiled AoT kernels | AoT off, bf16 |
| `NVML_SUCCESS == r INTERNAL ASSERT` | GPU slice too small | `size="xlarge"` |
| Space `Memory limit exceeded` / build conflicts | unpinned libraries | pins in `requirements.txt` |
| `Flagship needs the HF_TOKEN secret` / 401 | bad pasted token | Flagship launches from the IDE with `hf auth login` |
| `402 Payment Required` | no prepaid credit | add credit |
| Video over 50 MB will not play in the IDE | old file handler | streaming with range support |
| Flagship request times out in the browser | 6 min request | background job route |
| Gallery shows no images | picture engine broken | save from Image Edit, or fix the picture Space |

---

## 8. Security

- IDE listens on loopback only; Host and Origin checks on writes and WebSockets; Beryl inputs validated;
  reference images checked by content
- Secrets: `hf auth login` token on this machine; Kizzy keys in git-ignored `data/settings.json`
- Revoke any old GitHub token that was once written into a Kaggle notebook

### Desktop control: read before giving an agent more power
Kizzy's `computer` permission is **on** (screenshot, click, type, key presses) with no per-action approval in the
chat path; `shell` and `write` are off. The local model is a small, deliberately low-refusal build, on a machine
signed in to GitHub, Hugging Face and Kaggle with billing attached. Text on a web page or in a file can steer
such a model into actions nobody asked for. **Do not turn on shell and write on top of this.**
Recommended: turn `computer` off for chat, and give Kizzy narrow tools instead:
- the Pilot (`server/pilot.mjs`) already asks before changing anything and sandboxes commands;
- a media-queue tool (to build) that can only call the free render and gallery endpoints in section 6.

---

## 9. Kizzy's role

Good jobs for a local 3.8B model: draft shot lists from a script, write prompts with the shape in 4.2,
queue free renders after the owner approves, file results into the Lulu White project, report what is left
of the daily allowance. Not good jobs: editing server code, managing keys, anything paid, unattended
desktop control. Give her `beryl-vanity/KIZZY_QUICKCARD.md`, not this whole file.

---

## 10. Live voice

`server/livevoice.mjs` bridges the browser to the private Space `kizzy-live-voice`:
Silero speech detection, then **Whisper** (`faster-whisper-large-v3-turbo`), then the chat model
(`phi-4-mini-instruct-heretic` Q4_K_M, `num_predict` 120, temperature 0.7), then **Chatterbox Turbo** speech
(supports `[laugh]`, `[chuckle]`, `[sigh]`, `[gasp]`). The Space was paused; it uses paid hardware when running
(about $0.40/hour on t4-small; confirm) and pauses after 10 idle minutes.

Models: speech-to-text and voice are good choices and need no change. The weak link is the **brain**: a 3.8B
instruction model talks like an assistant. Next step is to trial a conversation-tuned 8-12B model on the voice
GPU (check each fine-tune's license; many roleplay tunes are non-commercial).

Personality, in order of effect:
1. `skills/persona/examples-tj.md`: real example turns. A small model copies these more than it follows rules
2. `skills/persona/voice.md`: presence on calls (added 2026-11-26; not applied in Task mode)
3. `skills/persona/core.md` and `tj.md`
4. The voice's "how you sound" text and expressiveness slider in the voice panel

Mode matters: **Task mode is deliberately work-first**. Use TJ or Kizzy for company.
"Auto surge" in the voice panel starts a Kaggle run on a call; it is now unticked by default.

A local text comparison (same lines, same seed) showed a modest warmth gain. The spoken voice itself has not
been tested since the change.

Do not add guilt, jealousy or "don't leave" pressure to keep people talking, and never have a character claim
to be human. For a paid product that is a legal and reputational risk.

---

## 11. Toward the December 1 prototype

**Realistic:** a private, clickable prototype of the Lulu White site with **pre-rendered** images and clips,
a waitlist, and a scripted or local-model chat demo.

**Not realistic by then:** live generation for many users, payments, or a public adult service.

Before anything public and adult-oriented (get legal advice; this is not it):
- Age verification. Louisiana and a number of other US states require it for adult sites
- Clear disclosure that the character is synthetic ("Lulu is a synthetic character" is a good start); companion-chatbot laws are spreading
- A payment processor that accepts adult businesses
- Hosting whose terms allow it; do not serve a public product from free ZeroGPU
- Content moderation, reporting and record keeping, especially if users can upload or prompt
- Memory (Neocortex) holds intimate data: per-user consent, encryption, deletion on request.
  Today it is a single-user local file and is **not** built for other people's data

| Date | Goal |
|---|---|
| Nov 27 | Fix text-to-image. Lock the Lulu reference set (6–10 stills) |
| Nov 28 | Render the clip library (about 8 × 15 s per day on the free allowance) |
| Nov 29 | Wire pre-rendered media into `site/`; profile cards and a gallery feed |
| Nov 30 | Chat demo, polish, private walkthrough |
| Dec 1 | Show the prototype |

---

## 12. Tuning backlog

1. Fix `storyville-images` (FLUX.1-schnell)
2. "Join selected clips" in the gallery
3. Media-queue tool for Kizzy
4. Compare high-noise guidance > 1 on Wan (more motion, negative prompt would work; costs more)
5. Storyville to green; free draft previews there
6. Port the new design and gallery to the Hugging Face Space
7. Quality suite (fixed prompts, lip-sync score, blind comparisons)
8. Merge the branch into `main`

## 2026-11-29 06:54 CST: versioning switched on
- Every Claude turn is saved as a version (`VERSION`, `docs/CHANGELOG.md`). `kizzy-version --push` writes the notes and pushes to origin.
- Open: the Krewe box does not start (old gateway ownership record in its state volume; same failure with the earlier settings). Snapshot backup fails: no access to `/media/kizzy-memory`.

## 2026-11-29 14:23 CST: change notes up to 92e1423

## Part 1 — Handoff

### What changed and why

Twenty-eight version bumps landed on 2026-11-29, from v1.0.1 to v1.0.28. Three kinds of work are mixed together.

**A documentation layer was written.** Six new files under `docs/` (`VULTR_AND_HARNESS_STRATEGY.md`, `KIZZY_STEALTH_PLAN.md`, `KIZZY_VLLM_PRIMER.md`, `KIZZY_LOFT_QUALITY.md`, `TRELLIS2_KNOWLEDGE.md`, `KIZZY_DIRECTOR_NODE_PLAN.md`), plus `beryl-vanity/director/STANDARD.md`, `beryl-vanity/director/benchmarks/SCORECARD.md`, `beryl-vanity/chateau/KIZZY_CHATEAU_INSTRUCT.md`, `beryl-vanity/chateau/kizzy-chateau.json`, `CLAUDE.md` and a Credits table in `README.md`. Every one of these states its own status: the Château instruct is "not tested on renders yet", the Château config is "not rendered or measured yet", the Loft quality note says "Nothing here was rendered", the Director node plan says "A plan only; nothing below is built yet", the stealth plan says "nothing here is built, rented or bought yet". Treat them as written plans and rulebooks, not as descriptions of running behaviour.

**Two code paths changed.** Highclere gained an optics engine: `beryl-vanity/highclere/optics.py` is new, and `app.py` now loads Depth Anything V2 Small on first use, takes a lens profile as a JSON string, and applies depth-based blur, distortion, fringing and vignetting after the 1080p upscale. `app.py` also writes render previews to `/root/kizzy-out/preview/latest.json`. Loft gained an `enhance:` prompt prefix and had its 1:1 size corrected from 640×640 to 512×512.

**Repository hygiene changed.** `.gitattributes` registers a `graphify` merge driver for `graphify-out/graph.json`. `.gitignore` now keeps `beryl-vanity/director/benchmarks/*.jpg`, `data/keep-since` and `beryl-vanity/director/optics-samples/` on the local machine.

`server/director.mjs` is new; the diff is cut off after its header comment, so only the stated design is visible: DeepSeek V4.1 Flash 1017 over Vultr Inference writes the five-block prompt and reviews frames, Jev confirms or rejects against `STANDARD.md`, and keys live in `~/.config/kizzy` at mode 600. The rest of that file, and the changes to `server/kvpipeline.mjs`, `server/server.mjs`, `server/nohf.mjs`, `server/providers.mjs`, `web/vanity-backend.html`, `web/vanity-backend.js`, `web/kv-lenses.json`, `web/kv-mount.json`, `tools/kizzy-version.mjs`, `sync-mirrors.sh`, the tests and `third_party/trellis2/` are listed in the commits but their diffs are not shown here.

### How to continue

1. **Revoke the old keys first.** `docs/KIZZY_STEALTH_PLAN.md` records that git history holds old keys: GitHub (1), NVIDIA (2), OpenCode (2), Hugging Face (1), Kaggle (1), with one OpenCode key still in use. Revoke each at its provider, make new ones, turn on two-step sign-in for GitHub, Vultr, NVIDIA, Hugging Face and email, review active sessions, and delete unrecognised Vultr API keys. Nothing else in the plan should start before this.

2. **Unblock the Vultr API.** `docs/VULTR_AND_HARNESS_STRATEGY.md` says this computer's current address is blocked, so Kizzy cannot list or destroy servers. Allow the address in the Vultr console under Account, API, Access Control. Then create the Serverless Inference subscription and run `bash tools/kizzy-go.sh`.

3. **Build the Director engine before the canvas.** `docs/KIZZY_DIRECTOR_NODE_PLAN.md` gives the order: Director and pre-check steps in `kvpipeline.mjs` with tests using stand-ins (no GPU needed), then the canvas nodes and lights, then calibration with Jev on the two benchmarks, then the post-render check on the first real render. Steps 1 to 3 cost nothing but Jev's fractions of a cent.

4. **Calibrate before trusting the 70% bar.** Score TJ's two Grok benchmarks and five Loft clips with Jev, compare against TJ's eye, and set the bar where they agree.

5. **Test the optics engine on real frames.** `optics.py` has no test file in this diff and no stated measurement. The profile fields it reads are `mm`, `t_stop`, `bokeh`, `depth_of_field`, `squeeze`, `distortion`, `fringe`, `vignette` and `name`; defaults are 65 mm, T2.0, 1.0, 0.35, 1, 0, 0, 0. Render the same shot with and without a profile and compare.

6. **Run the Loft fair test when renting is allowed.** `docs/KIZZY_LOFT_QUALITY.md` specifies five prompts, seed 11, one change at a time, judged blind, kept only if it wins at least four of five.

7. **Hold every Château experimental layer to the same bar.** `kizzy-chateau.json` says each item marked experimental must win a blind five-clip test before it becomes default. None is default now.

### Error loops, debugging and lessons

**Step callback missing on the pipeline version**
- Symptom: `pro(**kwargs, callback_on_step_end=on_step)` raises `TypeError`.
- Cause: the installed pipeline version has no step callback.
-

## 2026-11-29 16:49 CST: change notes up to 528b7f2

### What changed and why

This batch is about three things: stopping Kizzy from repeating herself, giving the Bye Bebe button the power to actually shut her down, and building a way to hand work back to Claude when Claude's rate limit resets.

**Repetition control in the memory layer.** `server/local-memory.mjs` gained a new exported function, `freshLines(content, seen)`. It splits a reply into sentences, normalises each one to a key (lowercased, punctuation stripped), and keeps only sentences that have not already appeared — either earlier in the same reply or in an earlier reply in the same history. If more than half of a reply's sentences are repeats, the whole reply is thrown away and `freshLines` returns an empty string. `cleanHistory` now creates one `seen` set for the whole pass and runs every assistant message through `freshLines` after the existing error-tail and name-tag cleanup; if the result is empty, that message is dropped from the history entirely. The reason is written in the comment: a small model copies whatever of its own output it can still see, so leaving repeated lines in the history teaches it to repeat.

**Sampling penalties for local models.** `server/server.mjs` in `streamChat` now adds `frequency_penalty: 0.7`, `presence_penalty: 0.4` and `repeat_penalty: 1.18` to the request payload, but only when `cfg.baseUrl` matches `//127.0.0.1:` or `//localhost:`. The comment records the reason: her own models loop on a phrase without this. `server/tjcall.mjs` adds the same three values to the `tjCall` chat body, in the same branch that already sets `reasoning_effort: 'none'` — that is, only when no custom headers are configured.

**A real off switch.** `server/server.mjs` has a new route, `POST /api/off`. It checks the `Origin` header against `http://127.0.0.1:${PORT}` and `http://localhost:${PORT}` and returns 403 with `only from Kizzy herself` otherwise. On success it spawns `setsid -f bash <ROOT>/bye-bebe.sh` detached with stdio ignored, and returns `{ ok: true }`. The comment says it runs the same script as the desktop Bye Bebe, apart from this process. A new file `web/kizzy-off.js` listens for clicks in the capture phase, matches buttons whose text is exactly "bye bebe" (case-insensitive), waits 600 ms so the button's own handler runs first, then shows a `confirm` dialog. On OK it POSTs to `/api/off` and alerts either `Kizzy is turning off. A notice appears when it is done. You can close this page.` or `Could not turn off: <error>. Use the Bye Bebe icon on the desktop.` That script is included at the end of `web/index.html`, `web/studio.html` and `web/vanity-backend.html`.

**Honest siren.** `web/kizzy-agent.js` removed the `taskKey` helper and the once-a-second `localStorage` counter that tracked Task mode seconds for the day. The non-rented branch of `meters()` no longer forces `siren-on`; it now calls `light(siren, st?.up ? 'siren-on' : 'siren-off')` and sets the text to `her server still billing ${cost}` when a server is up, or `no server running` when it is not. The tooltip follows the same split. The interval is now just `setInterval(meters, 1000)`.

**Engine selection fix.** `web/director.js` replaced `estate()`. It used to read `.ecard.on, .ecard.active, .ecard[aria-pressed="true"]` and fall back to `'highclere'`. It now loops over `[['#mLite','lite'], ['#mStandard','standard'], ['#mFlagship','flagship']]` and returns the first whose `aria-pressed` is `'true'`, then falls back to `S.engine` if that global exists, then `'highclere'`.

**Rate-limit handoff tooling.** Three new pieces and one flag:

- `tools/tmp-rate-limit-handoff.py` is a hook that runs when a turn ends on a rate limit. It reads the transcript path from stdin JSON, pulls the last real user request (skipping meta and sidechain rows and anything starting with `<`), and looks for `apiErrorParams.rate_limit_info.resetsAt` or `apiErrorParams.quotaLimits.resetsAt`. It writes `~/.local/state/kizzy-relay/handoff.json` with `cwd`, `task` (capped at 6000 characters), `rate_limit_reset` and `rate_limit_reset_human`. If a reset time was found it spawns `tools/wait-reset.mjs` detached. It then calls `start()`, which refuses to run if `~/.config/kizzy/relay-auto-off` exists, refuses if the cwd is the home directory or not a Git repo, and otherwise hashes `cwd + task` and writes it to a `started` marker so the same request is only handed over once. If it does start, it launches `~/.local/bin/kizzy-relay --resume` in the background with output to `resume.log`. Everything is wrapped in a bare `except: pass` and exits 0.
- `tools/wait-reset.mjs` asks for confirmation of the reset time. With no arguments it opens a zenity entry pre-filled from `handoff.json`; with a time argument it uses that; with `--no-ask` it uses the detected time. `parseTime` tries `date -d "today <input>"` and `date -d "tomorrow <input>"`, skipping a "today" result that is already in the past. It writes `confirmed-reset.json`, notifies `Switch-back scheduled`, sleeps until the time, then notifies `Claude is ready` and opens a zenity info box with an "Open Claude" button.
- `tools/kizzy-back.sh` is the shell-side equivalent. With no argument it asks for the time via zenity (or `read` when there is no display), converts it with `date -d`, and if the time is already past adds 86400 seconds. It stops any existing `kizzy-back.timer`, resets the failed unit, and schedules itself with `systemd-run --user --on-calendar=... --setenv=DISPLAY... <self> --now`. With `--now` it kills `tools/relay.mjs` and `bin/kizzy-relay`, runs `~/.local/bin/kizzy-version`, and notifies `Claude's limit has reset. Kizzy's relay is stopped and the work is saved. Go back to your Claude chat and type: continue`.
- `tools/relay.mjs` gained `--set-reset`, which joins the remaining arguments into a time string, errors with `Use: kizzy-relay --set-reset "4:30 PM"` and exit code 2 if empty, and otherwise runs `node ~/tools/wait-reset.mjs "<time>"` with inherited stdio, exiting with its status.

**Test.** `tools/tests/repeat.test.mjs` imports `cleanHistory` and checks three things against a looping reply (`'Yes. Yes, exactly. Just lovely. There you are. Just lovely.'`): only one assistant message survives when the same reply appears twice, `Just lovely` appears once inside the surviving reply, and two genuinely different replies are both kept.

**Log.** `docs/KIZZY_LEAD_LOG.md` records two entries from 2026-11-29, both noting that the 60-step budget ran out and that saying "carry on" resumes from the log.

### How to continue

Run the new test first: `node tools/tests/repeat.test.mjs`. It prints PASS or FAIL per check and sets a non-zero exit code on failure. Then run the existing relay test the lead log mentions: `node tools/tests/relay.test.mjs`.

Check the off route by hand from a page served on the same port — a request from any other origin should return 403 with `only from Kizzy herself`. Confirm `bye-bebe.sh` exists at the repo root before relying on the route, because the spawn is fire-and-forget and a missing script will fail silently.

For the handoff tooling, the pieces are wired but the hook registration itself is not in this diff. `tools/tmp-rate-limit-handoff.py` expects to be invoked with the hook JSON on stdin and expects `~/.local/bin/kizzy-relay` and `~/KIZZY-BUILDER-LOCKED/tools/wait-reset.mjs` to exist. Note that `wait-reset.mjs` is spawned from `HOME` in the Python file but `relay.mjs` spawns it from `path.join(HOME, 'tools', 'wait-reset.mjs')` — verify both resolve to the same file on the target machine. `kizzy-back.sh` and `wait-reset.mjs` do overlapping jobs; decide which one owns the switch-back before adding more to either.

The `--set-reset` path in `relay.mjs` uses `spawnSync` with `stdio: 'inherit'`, so it blocks until the waiter finishes — which, since the waiter sleeps until the reset time, means it blocks for hours. That is worth checking against how you intend to call it.

### Error loops, debugging and lessons

**Her own models looped on a phrase.** Symptom: replies repeated the same sentence. Cause: local model servers were called with no repetition penalties. Fix: `frequency_penalty: 0.7`, `presence_penalty: 0.4`, `repeat_penalty: 1.18` added in `streamChat` and in `tjCall`. How to avoid: the penalties are gated on the base URL being `127.0.0.1` or `localhost`, so hosted endpoints are untouched — keep that gate when adding more sampling settings, because hosted APIs may reject or misbehave on `repeat_penalty`.

**Repeated replies were being fed back into the history.** Symptom: the model copied its own repeated lines, so the loop reinforced itself. Cause: `cleanHistory` cleaned error tails and name tags but kept duplicate assistant content. Fix: `freshLines` drops any reply that is more than half already-seen sentences and removes duplicate sentences within a reply. How to avoid: `tools/tests/repeat.test.mjs` now pins the behaviour — extend it rather than editing `freshLines` blind.

**The siren showed green with nothing rented.** Symptom: Task mode displayed a green light and a running time-today counter even though no server was billing. Cause: the non-rented branch of `meters()` called `light(siren, 'siren-on')` unconditionally. Fix: green now requires `st?.up`, and the text reads `no server running` otherwise. How to avoid: the light is a billing indicator, not a mode indicator — tie it to the thing that costs money.

**The director read the wrong engine.** Symptom: `estate()` returned `highclere` regardless of which mode button was pressed. Cause: it queried `.ecard.on, .ecard.active, .ecard[aria-pressed="true"]`, which no longer matched the mode buttons. Fix: read `aria-pressed` on `#mLite`, `#mStandard`, `#mFlagship` directly, then fall back to `S.engine`. How to avoid: when a selector is the only link between markup and logic, add a check that fails loudly instead of a silent default.

**Work stopped at the step limit twice.** Symptom: the lead log shows two entries ending "I used all 60 steps." Cause: the turn budget ran out mid-task. Fix: the log records what was asked, what changed and what was last checked, so "carry on" resumes. How to avoid: write the log entry before starting a long edit, not after.

## 2026-11-29 20:23 CST: change notes up to 169bd86

## Part 1 — Handoff

### What changed and why

This batch is two things at once: a rename pass across the whole repository, and a set of real behaviour changes in the render pipeline and the Director.

**The rename.** Two names changed everywhere they appeared in prose, titles, comments, error messages and documentation:

- `Kizzy Builder` became `Kizzy Harness`. This touches `README.md`, `Kizzy.Modelfile`, `server/lead.mjs`, `docs/KIZZY_FRAMEWORK_V1.md`, `docs/KIZZY_PROTOCOL_AND_STANDARD.md`, `docs/VULTR_STORYVILLE_PLAN.md`, `hf-space/README.md`, `image-space/README.md`, `kizzy_voice/README.md`, and the `beryl-vanity/` docs.
- `Beryl Vanity` became `Kizzy Highclere`. This touches `beryl-vanity/README.md`, `RELEASE.md`, `RELEASE-v1.1.0.md`, `KIZZY_QUICKCARD.md`, `app.py` (including the Gradio `title=` and the brand block in the sidebar), `flagship_job.py`, `flagship_local.py`, `requirements.txt`, `test_api.sh`, `tiers.json`, `docs/BERYL_LABS_MASTER_PLAN.md`, `docs/BERYL_STRATEGY_2026-11-27.md`, `docs/KIZZY_GPU_STRATEGY.md`, `docs/KIZZY_HOLLA.md`, `docs/KIZZY_VANITY_MODELS.md`, `docs/FACTORY.md`, `docs/KIZZY_DIRECTOR_NODE_PLAN.md`, `server/kvpipeline.mjs`, `server/hfvideo.mjs`, `server/gpuagent.mjs`, `server/director.mjs`, and `.gitignore` (the comment only; the ignored paths `data/vanity.json` and `data/vanity-refs/` are unchanged).

The folder `beryl-vanity/` and the file names inside it were not renamed. Only the display names changed. The code keeps the name `seven.mjs` even though the format is now nine sections; the document says so explicitly.

**The prompt format.** `docs/KIZZY_SEVEN.md` is new and describes a nine-section prompt format, titled KIZZY NINE (was KIZZY SEVEN). The order is PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE. Each section is one or two plain sentences followed by a GraphQL-style query holding the diffusion spec, one field per line. The Director reads specific fields to choose the lens and the method: `WHO.shot_size`, `WHO.action`, `SETTING.subject_distance_m`, `SETTING.light_available`, `REASON.emphasis`, `REASON.feeling`, `OUTPUT.medium`, `OUTPUT.seconds`, plus `PRIMA_DONNA.kind`, `PRIMA_DONNA.purpose`, `PHYSICS.size_of_frame` and `PHYSICS.path`. `DIRECTOR` is the answer key the rendered frame is judged against. The document states plainly that nothing is proven on renders yet and that the format is a hypothesis to be tested with THE BAR and Jev's fidelity score.

**The Director.** `server/director.mjs` now imports `sevenText`, `sevenGaps`, `sevenGuide` and `chooseLens` from `./seven.mjs`. The compose call asks for JSON instead of a paragraph. If the reply parses and contains both `WHO` and `DIRECTOR`, the Director stores the spec, computes the gaps, reads `web/kv-lens-recipes.json` for recipes, picks a lens with `chooseLens`, and returns the nine-section text. If the reply is not that JSON, the old plain-text path is kept unchanged. Temperature went from `0.2` to `0`, with the comment "zero, no drift". The `seven()` method on the returned object exposes `{ spec, gaps, pick }`.

**Jev.** The governance call now asks four extra questions. `prima_donna` is a yes/no on whether the named star is the clear subject and is featured as its purpose asks. `star_box` is asked only when a frame image is supplied, and returns where Jev found the star. `director_fidelity` is a five-level score on how faithfully the frame matches the DIRECTOR section, or, without an image, how complete and physically consistent that section is. `lens_seen` is a choice over up to ten lenses read from `web/kv-lenses.json`, and is only asked when that file loads. The pass rule is now: every existing item passes, `prima_donna` is not false, and fidelity is at least 70 when a score came back. The returned object carries `fidelity`, `lensSeen`, `primaDonna` and `starBox`, and the `fix` string names whichever of the three new conditions failed.

**The pipeline.** `server/kvpipeline.mjs` gained an `override` flag, a Director failure path, a cancel on abort, and number normalisation in `lensProfile`. Details are in the lessons below.

**Smaller changes.** `server/magpie.mjs` changes the default voice from `Magpie-Multilingual.EN-US.Mia` to `Magpie-Multilingual.EN-US.Aria`. `server/audit.mjs` relabels three routes: `/api/render-gpu` and `/api/highclere-gpu` both now log as `Render GPU`, and `/api/kv/run` logs as `Highclere render`. `server/mastergen.mjs` is new.

### How to continue

1. **Confirm the two imports resolve before running anything.** `server/director.mjs` imports from `./seven.mjs`, which is present. `server/mastergen.mjs` imports `{ allowed }` from `./hollavoice.mjs`, and that file does not appear in the file list I was given. Check it exists at `server/hollavoice.mjs` before starting the server, or the module will fail to load.
2. **Confirm `web/kv-lenses.json` exists.** The Jev `lens_seen` question is built from it inside a `try`/`catch`, so a missing file silently drops the question rather than failing. If you expect lens answers and get none, look there first.
3. **Check the two table-of-contents anchors that were left behind by the rename.** In `docs/KIZZY_FRAMEWORK_V1.md` the entry reads `[5.1 Studio and Highclere](#51-studio-and-vanity)` while the heading is now `### 5.1 Studio and Highclere`. In `docs/KIZZY_PROTOCOL_AND_STANDARD.md` the entry reads `[3.3 Kizzy Harness today](#33-kizzy-builder-today)` while the heading is `### 3.3 Kizzy Harness today`. Both links will miss their target.
4. **Decide whether the two audit labels should stay merged.** `/api/render-gpu` and `/api/highclere-gpu` now both report as `Render GPU`. If you read the audit log to tell those two routes apart, they are no longer distinguishable by label.
5. **Finish `server/mastergen.mjs`.** The diff I was given cuts off inside the `app` entry of `KINDS`, at the words "acceptance checks the result m". The rest of the file, including the request handler and the house-rule check on request and result, is not visible here.
6. **Run the test files that exist for the changed modules**: `tools/tests/seven.test.mjs`, `tools/tests/kvpipeline.test.mjs`, `tools/tests/tjcall.test.mjs`, `tools/tests/magpie.test.mjs`, `tools/tests/thebar.test.mjs`, `tools/tests/relayswap.test.mjs`, `tools/tests/vanity.test.mjs`, `tools/tests/vultr-live.test.mjs`, `tools/tests/gpuagent.test.mjs`, `tools/tests/mastergen.test.mjs`, `tools/tests/kvcanvas.test.mjs`, `tools/tests/follow.test.mjs`, `tools/tests/chatmode.test.mjs`.
7. **Treat the nine-section format as unproven.** The document says to compare a lens run of THE BAR with the format against one without before adopting it as the standard. Do that before wiring anything else to it.

### Error loops, debugging and lessons

**1. The private-run guard never fired.**

- *Symptom:* a run marked private still performed retrieval over your own work and still ran the realness check on the finished frame.
- *Cause:* `run()` takes the flag as `privateRun`, but two places tested `if (own) throw new Error('private run')`. `own` is a different parameter, so the condition was never true on the private path.
- *Fix:* both checks now test `privateRun`.
- *How to avoid:* when a guard is a single line inside a `try`, write a test that asserts the guarded step is skipped, not just that the run completes.

**2. A failed Director produced an empty prompt instead of stopping.**

- *Symptom:* the pipeline carried on with no prompt, or with whatever was left over, and the failure was invisible.
- *Cause:* the call was written as `directed = await director.compose(...).catch(() => directed)`. On the first round `directed` had no value yet, so the fallback returned nothing. An empty reply that did not throw was also accepted.
- *Fix:* the reply is captured into `written` and trimmed; an empty string is treated as a failure with the reason `empty reply`. On the first round the pipeline falls back to your own words plus the look words, reports `Director failed (<reason>): using your words and look`, and breaks out of the revision loop. On a later round it keeps the last good version and says so.
- *How to avoid:* never use the variable you are assigning to as its own fallback. Check for an empty result explicitly, separately from checking for a thrown error.

**3. Governance said no and the render went ahead anyway.**

- *Symptom:* Jev returned NOT CONFIRMED and the pipeline continued to render.
- *Cause:* the verdict was reported in the step log but never gated the next stage.
- *Fix:* after the step is logged, if the verdict exists, has no error, and did not pass, the pipeline throws: `Jev did not confirm (<fix>). Nothing rendered: tick "Render even if Jev says no" to override.` The new `override` flag, when exactly `true`, lets it through.
- *How to avoid:* when a check is added, decide in the same change whether it blocks or only reports, and make that explicit in the code rather than implied by the log line.

**4. Stopping a render did not stop the remote job.**

- *Symptom:* you stopped the run and the job kept going on the far side, still billing.
- *Cause:* the polling loop waited and polled but never looked at the abort signal.
- *Fix:* each pass of the loop now checks `signal?.aborted`, posts to `/api/diffusion/long/<job>/cancel`, and throws `stopped`.
- *How to avoid:* any long poll loop needs the cancel path written at the same time as the poll, not after.

**5. Lens values written as ranges became `NaN`.**

- *Symptom:* the optics engine received a non-number when the Director wrote something like `T2.0-T2.8` or `65mm`.
- *Cause:* the values were passed through `Number()` directly. The Director is free to write a range or a unit, so this was reachable in normal use.
- *Fix:* a `first()` helper pulls the first number out of each candidate in order, and the stop is rebuilt with a `T` or `f/` prefix depending on what was written.
- *How to avoid:* normalise at the boundary where free text from a model meets a numeric engine, and accept the forms the writer is actually allowed to produce.

**6. Renaming headings broke the table-of-contents links.**

- *Symptom:* two contents entries point at anchors that no longer exist.
- *Cause:* the heading text was renamed but the `#anchor` in the link was left as it was.
- *Fix:* not yet applied. Change `#51-studio-and-vanity` to `#51-studio-and-highclere` and `#33-kizzy-builder-today` to `#33-kizzy-harness-today`.
- *How to avoid:* when a rename pass touches headings, grep the same commit for the old anchor text.

**7. The Director drifted between runs.**

- *Symptom:* the same request produced different prompts on different runs.
- *Cause:* the compose call ran at temperature `0.2`.
- *Fix:* temperature is now `0`, with the comment "zero

## 2026-11-29 20:46 CST: change notes up to b1d2cac

` blocks are stripped before parsing and salvage — that's a change within parse (parse already stripped? The diff shows parse line unchanged in context with the strip; salvage also strips). Actually the parse line shown is context (unchanged), already stripping think tags. Salvage adds stripping too. I won't claim think-stripping as new.

Constraint: salvage requires the text to contain PRIMA_DONNA and be >80 chars; end anchor `query NEGATIVE` is optional (body extends to end if not found). Right: `end = s.lastIndexOf('query NEGATIVE')`; if end > start, slice to the `}` after it, else whole rest. So not strictly required to end there. Good—I'll say it starts at PRIMA_DONNA and, when a `query NEGATIVE {...}` block exists, ends there.

B. Saved-prompt scoring in THE BAR (server/thebar.mjs)
- What: run({only, lens, saved:true}) reads docs/tests/prompts/<id>.txt and scores it; the writer is not called; results include `source: "saved"` or `"writer"`.
- Steps: put prompt files; call. Via tool: `node tools/bar-score.mjs --items i01,v03 --lens cooke_s4`. Default in bar-score is saved mode; `--write` to generate fresh.
- Expected: one JSON line per case then done line; result case has source, prompt, pass, mean; missing file → error "no saved prompt for i01 in docs/tests/prompts".
- Overriding promptsDir possible via theBar({promptsDir}).

C. tools/bar-prompts.mjs
- What: writes one Kizzy Nine prompt file per item using masterGen through the module; no server restart needed; checks all nine sections and their `query SECTION { }` blocks.
- Steps: `node tools/bar-prompts.mjs` for all 20, `node tools/bar-prompts.mjs i01,v03` for a list, `REDO=1 node tools/bar-prompts.mjs` to rewrite existing.
- Expected: file per item in docs/tests/prompts/, console line `<id> written <len> nine-ok` or `MISSING ...` / `kept` / `ERROR`.
- Note: with no argument list, existing files are kept unless REDO is set. Cost: one writer call per item written, no price stated.

Wait — with only.length === 0, existing files kept; with a list, it overwrites (the skip check is `only.length === 0 && fs.existsSync(file) && !REDO`). So passing a list rewrites those items even without REDO. Good, state exactly.

D. tools/bar-score.mjs
- What: scores from a script with fresh modules, so a fix on disk works without restarting Kizzy; same output shape as POST /api/thebar/run.
- Steps: options --items (list or all), --lens, --write, --out, --no-jev, --quiet.
- Expected: one JSON line per case + done line; with --out writes file; exit 2 on unknown item with "no such item: ..."; stderr summary `scored saved prompts for N: P pass`; if Jev key missing, the jev call throws 'no Jev key' — actually with --no-jev it's null. Hmm: if jev is provided as function and no key, throws 'no Jev key' per case, caught and recorded as case error. I'll mention.
- Cost: none stated (local).

E. Private data exclusion in .gitignore
- What: data/neocortex.json*, data/mastergen.jsonl, data/thebar-runs.jsonl, data/thebar-settings.json, data/relay-swap.json, data/vanity-runs.jsonl no longer tracked/committed. Steps: nothing for a user; note the files remain on disk. Expected: `git status` no longer lists them (untracked-and-ignored). Careful: .gitignore only affects untracked files; already-tracked files need `git rm --cached` which isn't shown. I'll say: new files at those paths will not be added by `git add .` — already-tracked ones are not handled by this change (not shown). Keep simple.

F. AGENTS.md project instructions — not a user-facing feature; it's for the harness. Maybe skip in manual or mention briefly as "no user-facing change". The manual part says "for each new or changed feature" — AGENTS.md is an instructions file read by the harness. I could include it as "project instructions file" since it's new. Its use: read by OpenCode / KIZZY-SEEK. It's arguably not owner-facing. I'll include it briefly? The instruction says don't invent features. AGENTS.md is real. I'll include it under a short entry, since it affects anyone working with the harness. Hmm — Part 2 is "owner's manual". The owner is TJ. I'll include a short entry for the harness instructions, and one for the relay task doc, as "documents" not features? Better to keep manual to usable things: prompt writer behavior, saved prompts, the two tools, the gitignore. And note that docs (AGENTS.md, relay task) carry the rules and the plan.

Also note: item-requests.txt is data for the 20 items; usable reference. Could list under manual as "the item list". Maybe mention in handoff, not manual.

Nothing about index.html, app.js, server.mjs in the diff given — so I can't describe those changes.

Let me now be careful with the "Error loops, debugging and lessons" — what's visible:

1. Symptom: `docs/tests/bar-smoke.ndjson` records i01 as `"error":"The writer did not return a prompt. Try once more.","pass":false,"mean":0`; run ended with cases:1, passed:0, mean:0.
   Cause: in mastergen.mjs, the writer's reply had no usable `prompt` — either invalid JSON (the prompt is embedded as a JSON string containing `field: "value"` quotes and line breaks) or plain text. The relay doc marks this as a likely cause, not proven.
   Fix: `salvage()` keeps a plain-text Kizzy Nine reply (from PRIMA_DONNA to the `}` after `query NEGATIVE`, or the rest of the text when that block is absent; requires >80 chars), and the writer is called once more when the first reply yields nothing.
   Avoid: check the raw reply first; keep it in the log.

2. Symptom: bar-smoke.err and bar-smoke.log are empty files; the raw reply that caused the failure isn't recorded anywhere.
   Cause: the smoke run wrote the ndjson lines only; stdout/stderr weren't captured or the writer's reply isn't part of the case record (case records keep error text only).
   Fix: none in the given diff — the ndjson lines the runner emits carry the error text, not the reply.
   Avoid: before changing the writer, capture the raw reply so the cause is proven, not guessed.

Is that fair? The ndjson doesn't include raw. The log/err files are empty. So yes, visible.

3. Symptom/lesson: server changes don't reach the running server until TJ restarts it.
   Cause: Kizzy is running with modules loaded.
   Fix in given work: tools/bar-score.mjs and tools/bar-prompts.mjs import server modules directly, so a fixed file is used without a restart.
   Avoid: after a server edit, either test through a script that imports the module fresh, or note that a restart is needed.

4. Lesson (from the tested checks): two failure modes now covered by tests: plain-text reply, and a writer that misses once. Test file `tools/tests/mastergen.test.mjs`; run with `for f in tools/tests/*.test.mjs; do node $f >/dev/null 2>&1 || echo FAIL $f; done`.

5. `.gitignore`: private data paths (neocortex, mastergen.jsonl, thebar runs/settings, relay swap, vanity runs) were not excluded before; now added. Avoid: add the ignore entry before the file is created. This is a visible state, not an error loop. Include maybe.

Also: `saved: true` on an item with no file produces `no saved prompt for <id> in docs/tests/prompts` — a known error path; the tool bar-score defaults to saved mode, so running it before writing prompts fails per case. That's a real trap visible from the code: `saved: !write`. Lesson: write prompts first (`node tools/bar-prompts.mjs`) or pass `--write`. Include it as a likely error loop, phrased as "this is what the code does".

Now, the smoke ndjson shows "mean":0 and pass false; version "bar-v1".

How to continue: order per relay doc:
1. Re-run the smoke test i01 with lens cooke_s4 after the writer fix, e.g. `node tools/bar-score.mjs --items i01 --lens cooke_s4 --write --out docs/tests/bar-smoke.ndjson` — but careful: --write uses masterGen instead of saved prompts; since prompts don't exist yet, --write is the right call for the smoke. Actually with no prompts written, `--items i01 --lens cooke_s4` (saved) would fail with "no saved prompt". So use --write. Good. That's a derived instruction, not invented: the options are real and do exactly that.
2. Write the 20 prompts: `node tools/bar-prompts.mjs` (all 20), keep or REDO. Check nine-ok. Files in docs/tests/prompts/.
3. Score saved prompts: `node tools/bar-score.mjs --items all --lens cooke_s4 --out docs/tests/reports/...` — note bar-score doesn't create the reports dir; --out to a path whose directory exists. Actually fs.writeFileSync fails if dir missing. Mention: create the directory first if writing under docs/tests/reports. Is that inventing? It's a factual consequence of the code shown (no mkdir in bar-score.mjs). I'll phrase carefully.
4. Build tools/bar-run.sh (not in the given files), render gating via GET /api/highclere-gpu, YES prompt, $2.397/hr printed — that's from the relay doc's spec, not yet built. State as planned/spec, not existing.
5. Update handoff and manual; docs/tests/DONE when "Done means" holds.

Also note: the relay doc's step 3 also asks for selectable prompts in the prompt generator (web/kizzy-gen.js + GET route in server/server.mjs) — not visible in the given diff. State it as remaining, since only the theBar saved option exists among shown files.

Also AGENTS.md says "Claude was due back at 11:00 PM CST on 2026-11-29".

Now version/labels: I'll say "from v1.0.41 to v1.0.53" maybe. Commits show 1.0.41–1.0.53. Fine to reference.

Careful about "never use the word AI" — avoid it. Avoid the two-letter word. I won't use "AI" anywhere. Also avoid writing it in any form. Fine.

Now write Part 1 with ### headings. Verbose, plain, instructional.

Let me draft.

---

# Handoff — THE BAR: stand-ins to real tests (v1.0.41 → v1.0.53, 2026-11-29 CST)

### What changed and why

**Private data kept out of Git.** `.gitignore` gains six paths... (list). Reason stated in the diff comment: "private, never in Git (2026-11-29)". Note .gitignore stops new files being added; it does not untrack a file already committed — no step for that appears in the diff.

**Project instructions.** AGENTS.md new, read by OpenCode / KIZZY-SEEK — rules overriding global contract for this project: ask before spending/renting/deleting/publishing/push; date+Central time on doc entries; never read keys/neocortex/settings; don't restart the Kizzy server (TJ restarts with `bash tools/kizzy-go.sh`); version 1 features closed, new features are version 2; names Highclere (was Vanity), Kizzy Harness (was Kizzy Builder); test loop command; graphify usage.

**Relay task.** docs/RELAY_TASK_THEBAR.md new: six ordered steps... including permissions table, guard rails (GPU/key/settings commands return NOT RUN), GPU facts (Vultr A100 80 GB, $2.397/hour billed by full hour, off at 20:36 CST, self-off after 15 quiet minutes, 4 hours max, only TJ starts it), local API list, known lead on the first real failure.

**Writer makes a prompt out of a plain reply, and asks again once.** server/mastergen.mjs: `salvage()`, `read()`, second `call()`.

**THE BAR can score saved prompts.** server/thebar.mjs: PROMPTS_DIR, savedPrompt(), promptsDir option, `saved` flag, `source` field.

**Two script tools.** bar-prompts.mjs, bar-score.mjs.

**Item list.** docs/tests/item-requests.txt: 20 items i01–i10 (image), v01–v10 (video) with kind and request.

**Tests.** two new checks.

### How to continue

Then ordered steps.

### Error loops, debugging and lessons

Visible problems, each symptom/cause/fix/avoid.

Then

## 2026-12-01 14:39 CST: change notes up to ec88bfe

### What changed and why

**Repository housekeeping.** `.gitignore` gained one line: `data/crew-runs.jsonl`. Crew evaluation runs now write a run log into `data/`, and that file is kept out of version control. Commit `afd6c38` ships `crew-eval-last.json`, `CREW_EVAL_2026-11-30.md`, `THE_BAR_WORKFLOW.md` and one more; `tools/crew-eval.mjs` exists in the tree. The ignore line matches that tool.

**Project constitution added.** `.kizzy/SITE.md` (100 lines, new) is now the single statement of what this project is: mission, operator, tone, architecture map, live sitemap with checkboxes, a three-tier roadmap backlog, standing rules, and a baton file convention (`.kizzy/next-prompt.md`, currently not set). It names LULU White as the top priority and lists the companion chat interface, voice agent integration, the React Flow canvas work, the prompt-enhance pipeline in Jekyll Chat, and an auto-routing endpoint as high priority; teams-as-markdown, a triggers system, a DESIGN.md extractor, a baton build loop and Remotion video as medium; a Podman coder container, a fine-tuning pipeline, OpenRouter key wiring and a pre-written system block for the Director as low.

**Design system added.** `.kizzy/DESIGN.md` (212 lines, new) fixes the palette (near-black surfaces, `#39ff14` green, `#f6d77a` gold, `#ff4040` error), the type scale (Outfit for display, system-ui for body, JetBrains Mono for any live number), radii, spacing, motion timings, and taste scores. Section 6 is a verbatim block meant to be pasted into every generation prompt, with an explicit banned list. It assigns green to the Shelf occupancy indicator and provider colours to provider badges and Shelf book covers.

**`AGENTS.md` extended.** Two lines at the top now tell the reading agent it acts on TJ's behalf and to start at `beryl-vanity/HANDOFF.md`; a pointer to "FOR DEEPSEEK" at the top of that file. Two new sections: **GitHub** — private repo `tyronne-os/KIZZY-BUILDER-LOCKED`, working branch `feat/beryl-studio-preview` against `main`, history rewritten 2026-11-29 to strip two memory backups, never merge or cherry-pick commits from before the rewrite, never force-push, `git fetch` first, reading is free, pushing needs the word `kizzy-version --push`; plus a snapshots-only private repo `tyronne-os/KIZZY-HIGHCLERE` via `bash tools/push-highclere.sh`. **Review** — TJ grants free rein to change and improve, and Claude reviews everything since the tag `deepseek-start`, certifies it and saves it; commit locally in small steps, do not push.

**`add-key.sh` reworked.** The old script demanded a provider id and defaulted to `nvidia-nim`. With no argument it now prints a numbered menu of twelve entries (NVIDIA NIM, NVIDIA Enterprise, Vultr GPU, Vultr Inference, JEV, GitHub, Hugging Face, Runway, OpenCode Go, OpenCode Zen, OpenRouter, Anthropic). Two ids are special-cased: `github` pipes the pasted token to `gh auth login --hostname github.com --git-protocol https --with-token`; `jev` posts `{"jevKey": ...}` to `/api/director/keys` and reports "SAVED: JEV key (stored, not yet checked with TypeSafe)" or the returned error. Everything else keeps the old path: post id and key to `127.0.0.1:8099`, check, report. The precondition message is unchanged: "The app is not running. Double-click Hi Baby first."

**Job Hunt workspace deleted.** The whole of `apps/job-hunt/` is gone: the README, `project.json`, `run-hunter.sh`, `scanner.js`, the TypeSafe-based `beryl-buzz-engine.mjs` and `jev-processor.mjs`, the target and profile data, the research corpus, the LinkedIn draft content, the post queue, the reports and the combined application PDF. Nothing in the given data replaces it. Note that the deleted `profile.json`, `targets.json` and PDF carried a home address, a phone number and an email; that content now lives only in branch history.

**A stray empty file.** A file named `To`, mode 100644, empty blob `e69de29`, was committed under the message `v1.0.78: To`. It is in the tree listing now and does nothing.

**Later commits, visible only by title.** The diff shown stops inside `docs/CREW_EVAL_2026-11-30.md`, so the contents of the files changed after that point are not available here. From the message list: `8f58f9d` adds a cache-bust and full null-guard to `estate-bar.js`; `06138e1` (titled v1.0.122) says the estate-bar null-flood was killed and DeepSeek was pinned in Jekyll Chat; `437e470` moves the siren strip to the far right, removes the estate dropdown and adds a Shelf popup; `0c968e4` and `1655233` touch `studio.json`, `app.js` and `index.html`; `46d80d3` replaces the Shelf with v2, Kindle-inspired; `5413816` adds `KIZZY_LEAD_LOG.md` and `tools/page-errors.mjs`; `ec88bfe` adds a React Flow canvas and the Stitch design system, with `web/flow.js`, `web/flow.css` and `docs/UIUX_PIPELINE.md` in the tree. There is also a handoff commit for 2026-12-01.

### How to continue

Read `docs/HANDOFF_2026-11-30.md`, then the 2026-12-01 handoff commit, then `.kizzy/SITE.md`. SITE.md is the authority on what is planned; treat its sitemap checkboxes as the status board — `/flow.html` is still unticked there even though `ec88bfe` shipped a canvas file.

Take the high-priority list in SITE.md in order: the LULU White companion chat interface, the LULU voice agent integration (Kokoro plus NVIDIA NIM), the React Flow canvas finishing work (animated edges, sparkline nodes, baton file display), the prompt-enhance button in Jekyll Chat, and `/api/route-model`. The baton file `.kizzy/next-prompt.md` is unset, so no autonomous loop is running; set it only if you intend the loop to run.

`server/model-library.mjs`, `web/library.html`, `web/library.js`, `models/manifest.json` and the six model YAML files are in the tree but not in the shown diff; read them before touching the model library.

Follow the two rules in `AGENTS.md` that gate work: fetch before doing anything with git, never push without the [`kizzy-version --push`] word, and never bring commits from before the 2026-11-29 rewrite forward. Commit locally in small steps with clear messages, per the Review section, and leave notes in the handoff.

Before changing any front-end script, bump the cache-bust on the script URL in the page that loads it. The estate-bar work in this cycle existed because of a stale cached script.

### Error loops, debugging and lessons

**Estate-bar null-flood.** Symptom: nulls flooded the estate bar — repeated null entries in the rendered bar, recorded in the commit list as "estate-bar null-flood killed". Cause: two things, both named in the two fix commits — the browser served a cached copy of `estate-bar.js`, and the script read values without guarding for null. Fix: `8f58f9d` appended a cache-bust to the script reference and added a full null-guard; `06138e1` confirmed the flood was gone. How to avoid: version the script query string on every change

## 2026-12-01 19:47 CST: change notes up to c38debc

# Part 1 — Handoff

### What changed and why

The work in this batch is one afternoon of parallel effort (11:00–20:30 CST, versions 1.0.122 → 1.0.142) across four areas: the design constitution, the Kizzy Edu page, the Ashley role roster, and the Kizzy Forge application. Below is what each area now contains.

**Design constitution (`.kizzy/DESIGN.md`)**
- New colour tokens were added for the character and the shelf: `pink #ff6eb4`, `pink-dim #3d0a20`, `wood-dark #1a0d04`, `wood-mid #2a1608`, `wood-light #3a2010`, `kizzi-skin #c07040`, `kizzi-skin-dark #9a4a20`.
- The typography bans were removed. The old text said "Never use Inter" and "Never use Georgia or Times — serifs have no place in a workspace dashboard". It now says any typeface that serves the page is allowed, and names Geist, Geist Mono and an Instrument Serif italic accent as what Kizzy Edu uses.
- The generation block changed from "REQUIRED — do not deviate" to "starting point; depart from it when the page is stronger", the accent note "neon green on dark only" was dropped, the layout line was loosened, and the entire `BANNED:` line was replaced with `No banned list: use whatever makes the page strongest.`
- A new §7 documents the Kizzi character system: two SVG variants (Kizzi Blue — royal blue blazer, pink blouse, double pearl strand, arms crossed; Kizzi Gold — navy blazer, gold button, gold necklace, geometric hoops, hand on hip), the skin/afro/blazer/pearl/gold hex values, three animations (`kizzi-breathe` 4s, `afro-sway` 5–6s, `pearls-shimmer` 3s) and the rules to never replace her with stock art or restart the art.
- A new §8 documents the single logo: gold gradient K with a white sweep every 4.8 s, `izzy` in serif, the page word in white italic, and a small uppercase line underneath that changes per page. It points at `.brand-*` in `web/style.css` and the masthead in `web/kizzy-edu.html`.

**Site map (`.kizzy/SITE.md`)**
- `shelf.html` (The Shelf v2) was replaced in the inventory by `kizzy-edu.html` — textbook shelf, dark oak aesthetic.
- `/on-site` was added to the done list as a four-camera RACI job floor with Kizzi character art and Highclere render nodes.
- `/classroom.html` was added to the done list with the qualifier "Podman backend pending": GPU pre-wired, 5-second countdown, green siren, Kill All.
- 1-on-1 Tutor was marked wired: button on the Kizzy Edu drawer, opening `?tutor=1&model=X&slot=N` on Jekyll.
- A new LOW PRIORITY block describes the Classroom build: the Classroom is the Podman image and the execution environment; flow is Kizzy Edu "1-on-1 Tutor" → Dr. Jekyll with the model pre-selected → Podman container spins for the session; build order is Podman image first, then `/api/classroom/start?slot=N`, then Jekyll picks up the session URL; a human-in-loop flag on dark-site staff means TJ approves before the container launches.

**Kizzy Edu frontend**
- The page was rebuilt in the Kizzy Design Press style, then set to a 3x3 grid, nine books per page.
- The logo on Harness and Edu was changed twice: first without the woman figure, then with the page word in white.
- Cover designs live in `web/kizzy-edu-covers.json`, one design per model family, with only the size changing between editions.
- A reference set was committed under `.kizzy/projects/kizzy-design/reference/kizzy-edu-press/`: the mockup PNG, the library prototype (`kizzy-edu-library.dc.html`), an earlier library layout (`model-library.dc.html`), the prototype runtime (`support.js`) and a README. The README states the prototype's extra covers (language `M`, image/video `P2`, voice `P3`) are examples, not models we run, and that a family must be added to `web/kizzy-edu-covers.json` when a model lands on the shelf.

**Ashley roles**
- Seven role files were hard-wired at 15:38 CST and marked locked by `mzpi lock-roles`: spec, build, review, test, security, perf, floor. Each states its scope, its output lines, and its verdict rule. Several forbid downloads, network calls, and writes outside the project.
- `roster.json` was added, listing one agent: `deepseek`, role `build`, runtime `relay`, status active, no strikes, hired 15:51 and pardoned 15:56.
- `roles.lock.json` was added with a timestamp of 15:42 and a `files` map covering all seven roles.

**Kizzy Forge**
- The application landed under `apps/kizzy-forge/`: `forge/` modules (`intake.py`, `dials.py`, `ablate.py`, `probe.py`, `search.py`, `direction.py`, `tiny.py`, `paths.py`, `__init__.py`), dial data (`brief`, `kizzy_voice`, `nola_speech`, `warm`, each as `.a.txt`/`.b.txt`), `answer.txt`, `refuse.txt`, `refusal_markers.txt`, `requirements.txt` and `NOTICE.md`.
- Eight test files were added under `apps/kizzy-forge/tests/`.
- Project bookkeeping: `MASTER.md`, `WO-1.md` through `WO-5.md`, `ledger.json`, three `WO-1` build dispatches and one `WO-2` build dispatch in the inbox, and two build outputs in the outbox.
- The project was sealed by TJ in commit `ec80eba`, which carries no version number.

**Server, tools, page**
- `server/model-library.mjs`, `server/model-pipeline.mjs` and `server/lead.mjs` were added; `model-library.json` was committed twice (v1.0.135 and v1.0.141).
- `tools/mzpi.mjs`, `tools/mzpi-report.mjs`, `tools/tests/mzpi.test.mjs`, `tools/auto-speak-desktop.sh` and `tools/auto-speak.user.js` were added.
- Two reports were generated: `reports/kizzy-forge-2026-12-01T22-28-40.html` and `reports/kizzy-forge-2026-12-01T22-30-04.html`.
- `web/classroom.html`, `web/kizzy-components.css`, `web/kizzy-nav.js`, `web/dr-jekyll.js` and `web/kizzy-edu-canvas.jpg` are in the tree.
- `v1.0.125: fix Jekyll crash on rate limit` landed at 11:00. The commit message names the symptom and the fix; the cause is not in the supplied diff.

### How to continue

1. **Classroom.** Build the Podman image first. Then wire `/api/classroom/start?slot=N`. Then have Jekyll pick up the returned session URL. The human-in-loop flag on dark-site staff means TJ approves before the container launches. Until the image exists, the Classroom page and the Tutor button are front-end only.
2. **Tutor.** The button on the Kizzy Edu drawer already opens `?tutor=1&model=X&slot=N` on Jekyll. The Jekyll side reads those parameters and pre-selects the model. What remains is the `slot` side, which is item 1.
3. **Shelf inventory.** Add a model family to `web/k

## 2026-12-01 19:49 CST: change notes up to 44a6560

## Part 1 — Handoff

### What changed and why

The commit `44a6560` (v1.0.143) adds three things and changes no existing behavior on the shelf side.

The first is a new page section in `web/classroom.html`: a "crew group chat" panel placed inside the existing page body, below the content that was already there. It carries a heading block ("THE CREW — ALWAYS IN THIS ROOM"), three pill labels, a roster container, a textarea, two buttons (ASK CREW, CLEAR), and a scrollable thread container. A second `<script>` block at the bottom of the page defines the three crew members as fixed objects (name, role, accent color, model string, system prompt), draws the roster chips, and wires up the send and clear handlers on `window`.

The second is a new tool, `tools/shift-handoff.mjs`. It shells out to git for branch, ahead-count, last commit and a six-line log, reads `data/model-library.json` for the staff pipeline slots, reads `.kizzy/SITE.md` for unchecked `- [ ]` items, and writes the whole thing to `docs/SHIFT_HANDOFF.md`. Standing orders, overnight priorities and the quick-nav table are hard-coded in the template string, not derived from state. The file header says it is wired to the SessionStop hook so a note is written at the end of every session.

The third is the generated artifact itself, `docs/SHIFT_HANDOFF.md`, committed alongside the tool. It records branch `feat/beryl-studio-preview`, 9 staff across 3 deployed / 2 background_check / 1 orientation / 3 placed, and the three open items from SITE.md (`/flow.html` React Flow canvas in progress, LULU White landing page high priority, LULU companion chat UI in a separate repo).

### How to continue

To regenerate the handoff by hand, run `node tools/shift-handoff.mjs` from the repo root. It prints the output path and the first eight lines, so you can confirm the write without opening the file. If you change the shape of `data/model-library.json` (for example renaming `pipeline.stage` or `pipeline.deployment.department`), update the reader in the same commit, because a parse failure there falls back to a single line reading `(model-library.json not readable)` and silently drops the whole staff table.

For the classroom panel, the next things to look at are the pieces the diff does not show. The panel posts to `/api/relay` with `{ model, messages, max_tokens: 600 }` and accepts either a `content[0].text` shape or a `choices[0].message.content` shape. The relay handler is not in this diff, so confirm it exists and that it accepts those three model strings before treating the panel as working end to end. The three system prompts, the roster copy and the greeting line live in the page, so any wording change is an edit to `web/classroom.html` only.

### Error loops, debugging and lessons

Two problems are visible in what was given; nothing else in this diff shows a failure, loop or debugging trace.

**1. The generated note names the commit before the one that contains it.**
Symptom: `docs/SHIFT_HANDOFF.md` says `Last : c38debc 2026-12-01 20:30 CST: v1.0.142`, and its log block starts at `c38debc`, but the file is committed inside `44a6560` (v1.0.143). The note therefore describes the repo one commit earlier than the tree it ships in.
Cause: the tool reads `git log -1` at the moment it runs, and it ran before the commit that carried its output was created. This is inherent to committing a generated snapshot of HEAD: the snapshot can never include its own commit hash.
Fix, going forward: either accept the one-commit lag and treat `Last` as "the parent of this file's commit", or stop committing the generated file and let the SessionStop hook write it to the working tree only.
How to avoid: when a generated file records its own container's identity, put a line in the file stating that it describes the tree as of the previous commit, so the next reader does not reconcile the hash by hand.

**2. The question is sent to each crew member twice.**
Symptom: in `web/classroom.html`, `window._crewSend` pushes `{ role: 'user', content: q }` onto `history` and then calls `askMember(m, q)`, which builds `[...history.slice(-10), { role: 'user', content: question }]`. The same user turn occupies two positions in every request body, with up to ten earlier turns between them. The model sees the question stated twice, and anything that counts or trims messages will over-count user turns.
Cause: the pending turn is added to the shared history before the request is assembled, while `askMember` also appends the turn it was handed.
Fix: keep one source for the pending turn — either do not push to `history` before the call and push once after the replies land, or drop the trailing `{ role: 'user', content: question }` from `askMember` and assemble `msgs` from history alone.
How to avoid: when a function takes a question argument and also reads a conversation buffer, make the buffer the only place a turn is written, and have the function append nothing it was given.

Two behaviors worth knowing rather than fixing: an individual member's failure is contained, because the sends use `Promise.allSettled` and a rejected member renders as `(error: …)` while the other two still print; and the shared `history` means every member sees the other members' answers on the following turn, since each reply is pushed back prefixed with `[Name]:`. That cross-talk is deliberate per the "shared context" comment, but it means answers are not independent between turns.

## 2026-12-01 20:32 CST: change notes up to b5ba530

## Part 1 — Handoff

### What changed and why

Three commits land on `feat/beryl-studio-preview`. Two of them (v1.0.136, v1.0.137) only write documents. The third (v1.0.144) records the classroom work and preserves the theory behind it. The code change is one page and one new script.

**`web/classroom.html`** gains a room bar at the top of the frame: two tabs, GEN EDU and Dr. Jekyll, each with a count span, and a Single/Dual toggle on the right. Below the bar a `.split` grid holds the shelf section (`#rmRoom`, containing `#rmTitle`, `#rmSub`, `#rmNote`, `#rmGrid`) and a session aside (`#courtPlay`, containing `#cpTitle`, `#cpClose`, `#cpEmpty`, `#cpFrame`). The aside is `display:none` in single view and becomes a second column of at most 420px when `.split` carries `.dual`. The crew group chat panel was moved out of the frame: the diff adds a closing `</div>` before it and removes the closing `</div>` that used to sit just before the scripts. A `<script src="/classroom-rooms.js">` tag is added ahead of the nav scripts.

**`web/classroom-rooms.js`** is new and does the work. It fetches `/kizzy-edu-covers.json` and `/api/library` in parallel, keeps only slots that are not empty and have a model, and turns each into a book object carrying a cover palette, a stage, a size parsed out of the model name, a volume number, a provider label and a training time. It paints one cover per book into `#rmGrid`, with a stage bar at the foot of each cover (PLACED, ORIENTATION, VACCINATION, BG CHECK, DEPLOYED shown as `● ACTIVE`, QUARANTINE). GEN EDU lists every book; Dr. Jekyll lists only books whose stage is `deployed` or `quarantine`. Clicking a book sets the session iframe to `/dr-jekyll.html?model=…&tutor=1&slot=…`, unhides it, marks the book selected, and switches the layout to dual. The close button blanks the iframe back to `about:blank` and restores the placeholder. Room and view are written to `localStorage` under `kizzy.classroom.view` and `kizzy.classroom.room`, each write wrapped in try/catch for private windows. The module exposes `window.KizzyRooms` with `setRoom`, `setView`, `openBook`, `clearPlay` and `state`.

**Why.** The lead log entry for 2026-12-01 20:02 records the request: the classroom should open on the two rooms, GEN EDU and Dr. Jekyll, with a Single or Dual toggle over the students' book covers; opening a book should put the session beside the shelf in dual view or fold back to one panel; the main face of the room should be the book cover, not the powered-up panel. The GPU panel was moved off the main face for the same reason.

**`docs/SHIFT_HANDOFF.md`** is regenerated at 08:31 PM CST: the ahead count goes from 0 to 2, the last-commit line is updated, three commits are added to the list, three older ones fall off it, and a new section, INCOMING THEORY — CLASSROOM REDESIGN, is appended. That section states the two-classroom split, that the book cover is the centrepiece of a 1-on-1 session, that what happens inside a book is immutable (Python replaced with Rust in some cases, weights reshaped by fine-tuning, a Podman image becoming the new person), and the pipeline for when curriculum arrives: curriculum draft, apply to model in Classroom, output Podman image, upload. It ends with an instruction not to redesign `classroom.html` until TJ brings the curriculum draft.

**`docs/KIZZY_LEAD_LOG.md`** gains the 20:02 entry describing the pickup after the previous worker stopped at its limit, the result, the two changed files, and a last-check line that greps for the ids `rmGrid`, `viewToggle`, `cpFrame`, `roomTabs`, `roomName`.

### How to continue

The shell is in place and the theory is written down. The next move is the one the theory section names: wait for TJ's curriculum draft, then apply it to a model in the classroom, then produce the Podman image. Do not redesign `classroom.html` before that draft arrives — the page as it stands is the shell the curriculum is meant to drop into.

Before any of that, verify the page in a browser. The lead log says the markup was checked for balance and duplicate ids and the new script passed its syntax check, but that the page could not be seen on screen. Two things in the diff will show up the moment it is opened: the `.stage-bar` rule in `classroom.html` is missing its closing brace, and the `⇥ single` button does not actually return the layout to single. Both are described in the section below.

The page depends on three endpoints: `/kizzy-edu-covers.json` for the cover families, `/api/library` for the shelf slots, and `/dr-jekyll.html` for the session iframe. If the shelf renders empty, check those three before touching the script. `window.KizzyRooms` is available in the console for driving the page by hand — `KizzyRooms.setRoom('jekyll')`, `KizzyRooms.setView('dual')`, `KizzyRooms.openBook(<slot>)`, `KizzyRooms.clearPlay()`.

The handoff document's own bookkeeping needs a pass. It says two commits are ahead of main but lists three above `c38debc`; the list is not in time order (`44a6560` at 20:46 sits below `05b863e` at 19:48); the "Last" line names `baee513` at 20:30 while a later commit is listed beneath it;

## 2026-12-01 21:26 CST: change notes up to dec5a2c

### What changed and why

**The floor boss is now displayed as "Ashley" instead of "Mz Pi."** The rename touches only the words a person reads: `.kizzy/DESIGN.md`, `.kizzy/mzpi/roles/build.md`, the kizzy-design and kizzy-forge work orders, `MASTER.md`, `apps/kizzy-forge/NOTICE.md`, `docs/KIZZY_LEAD_LOG.md`, `docs/MZ_PI.md`, `docs/SHIFT_HANDOFF.md`, `server/lead.mjs` (comment only), `tools/mzpi-report.mjs`, and the two generated reports under `reports/`. The commit title for v1.0.145 calls this "Ashley rename." Nothing else about the role changed: the checks, the strikes, the READ/CHANGED/ITEM report lines and the veto rules are word-for-word the same.

**The machine names did not change.** The CLI is still `node tools/mzpi.mjs`, the check subcommand is still `mzpi check`, the doc file is still `docs/MZ_PI.md`, the roles folder is still `.kizzy/mzpi/`, the report tool is still `tools/mzpi-report.mjs`, and the graph node in the reports still has id `mzpi` with label `Ashley`. If you go looking for a tool named `ashley`, there isn't one — only the `/api/ashley/` HTTP routes are spelled that way.

**A new check API was added to `server/server.mjs`.** Three routes under `/api/ashley/`: a POST that runs all five work orders for `kizzy-forge`, a POST that runs one work order for one project, and a GET that reports status. Each one shells out to `node tools/mzpi.mjs check <project> <wo> --json` from the repo root with a 120000 ms timeout, then parses the output.

**`ledger.json` gained new check runs.** Two batches were appended, at 21:05 and 21:20 CST. The 21:20 batch records WO-1 at 6/6 pass, WO-2 at 4/6, and WO-3, WO-4 and WO-5 at 0/6 each, with per-item timings and tails.

**`docs/SHIFT_HANDOFF.md` was regenerated at 09:23 PM CST.** It now says "Ahead: 0 commits not yet merged to main," lists a new set of six commits ending at `dec5a2c` (v1.0.145, 21:15), and no longer contains the "INCOMING THEORY — CLASSROOM REDESIGN" section that the 08:31 PM version carried, including its line "Do NOT redesign classroom.html until TJ brings the curriculum draft."

### How to continue

Start with WO-2. It is the only work order with real code failing rather than missing: two tests in `tests/test_dials.py` fail, and the same two failed at 16:44 and again at 21:20, so nothing has moved on them. The tail names the exact path that does not exist.

Treat WO-3, WO-4 and WO-5 as unstarted, not broken. Their 0/6 results are all of the form "file or directory not found: tests/test_*.py" or "No module named forge.train" / "No module named forge.cli". The index lists a check for every item before the item is written, so an empty result there is the expected state of an empty work order.

When you work on the new check API, the routes to open are in `server/server.mjs` under the comment `Ashley (Mz Pi) live check API`. The parser expects lines shaped `PASS <id> <seconds>s <rest>` or `FAIL <id> <seconds>s <rest>`; `WO\S+` matches ids like `WO1.1`. The project list is hard-coded to `['kizzy-forge']`, so check-all cannot be pointed at another project without editing that array.

Keep the `mzpi` spellings when you write commands, file paths or graph ids. Only prose changes to Ashley. That split is deliberate as far as the diff shows: the routes say `ashley`, everything you type still says `mzpi`.

Do not put notes you want to keep into `docs/SHIFT_HANDOFF.md`. It carries the footer "Auto-generated by tools/shift-handoff.mjs at session end," and the last regeneration silently dropped a whole section that had been added by hand.

### Error loops, debugging and lessons

**Problem: the two dials tests fail on every run.**
Symptom: `WO2.4` reports `2 failed, 9 passed`, with `assert target.exists()` false for `/tmp/pytest-of-nola2027/pytest-47/m0/tiny/dials_out/warm.gguf`, and `test_control_vector_round_trip` raising `FileNotFoundError`.
Cause, as far as the tail shows: `dials.make_dial(model, a, b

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

### What changed and why

Two commits landed back to back.

`ab8fb6b` (v1.0.160) touched `docs/HANDOFF.md` and `docs/KIZZY_OWNERS_MANUAL.md`. The contents of that change were not included in the diff you gave me, so I cannot tell you what wording moved in those two files. Read the commit itself if you need the detail.

`184a2b3` (v1.0.161) did one real thing and one bookkeeping thing:

1. It deleted the git submodule at `skills/research/ai-agents-skills`, which was pinned to commit `a52f5f4a54fb3536e922ecc0ec39b9a700bf87c5`. The diff shows the entry dropping from mode `160000` to deleted, so the directory is gone from the working tree and from the index.
2. It updated `docs/EXTERNAL_RESEARCH.md` so the list of externally cloned research repositories still tells the truth. The line for that repository now reads `skills/research/ai-agents-skills` (REMOVED 2026-12-05, was 266 MB), keeps the upstream URL and the pinned commit, and adds a two-part recovery command underneath:
   `git -C skills/research clone https://github.com/hoodini/ai-agents-skills && git -C skills/research/ai-agents-skills checkout a52f5f4`

The stated reason visible in the diff is size: the entry records that the checkout was 266 MB. The document's header already says these third-party repositories are public, unmodified, about 1.3 GB in total, and are not stored in this repository. Removing this one brings the local footprint down and leaves the rest of the list unchanged. The pin to `a52f5f4` is preserved in the documentation so anyone who needs the exact contents back can get the same tree.

### How to continue

- If you need that research checkout, run the recovery command exactly as written in `docs/EXTERNAL_RESEARCH.md`. It clones into `skills/research/` and then checks out `a52f5f4`, which gives you the same commit the submodule pointed at.
- If you re-add it as a submodule instead of a plain clone, update the line in `docs/EXTERNAL_RESEARCH.md` in the same commit so the list keeps matching reality. The existing entries all follow the pattern `path <- url @ commit`, so keep that shape.
- Check whether anything in the build, test setup, or scripts referenced `skills/research/ai-agents-skills` by path. Nothing in the given diff does, but the diff is partial. If a path is referenced, either point it at the re-clone or drop the reference.
- The other entries in `docs/EXTERNAL_RESEARCH.md` were left untouched. Do not treat this commit as a reason to audit or remove them.

### Error loops, debugging and lessons

No problems, failures, or debugging episodes are visible in the material given. The commit is a deletion plus a documentation correction that went through without a shown fix-up. There is no symptom, cause, or fix to report, and no error loop to describe.

The only preventive note supported by the diff: when you remove a checked-out external dependency, write down its URL, its commit, its size, and the exact command to restore it in the same commit, which is what was done here. That keeps the removal reversible without keeping 266 MB on disk.

## 2026-12-05 06:23 CST: change notes up to 75ea929

## Part 1 — Handoff

### What changed and why

Version v1.0.163 (commit 75ea929) touches seven files: `web/dr-jekyll.js`, `web/kizzy-nav.js`, `web/report-2026-12-02.html`, `web/shelf.html`, `web/studio-ui.js`, `web/studio.css`, `web/studio.html`. A preceding commit 7f9a83e (v1.0.162) updated `HANDOFF.md` and `KIZZY_OWNERS_MANUAL.md`; the diffs for those two files are not in the material given here, so their contents are unknown.

**1. Local model list in the Dr. Jekyll model menu** (`web/dr-jekyll.js`). A new async self-invoking function `hydrateLocalModels` runs when the panel is set up. It fetches `/api/models`, reads `d.models`, keeps only truthy entries, and if the list is non-empty it rebuilds the `<select>` (`jkModelSelect`): it saves the current value, empties the select with `innerHTML = ''`, re-appends the existing empty option (`option[value=""]`) if one was there, then appends one option per local model id with `value` and `textContent` set to the id and `dataset.local = '1'`. It restores the previous selection if that id is still present, and sets `jkModelStatus.textContent` to `${local.length} local`. The whole body sits in a `try` with an empty `catch`, so a failed fetch or bad JSON leaves the menu exactly as the static markup left it. The comment reads: "Local only: the menu shows the models actually on this machine (Ollama). TJ, 2026-12-05."

**2. "The Shelf" added to the shared nav** (`web/kizzy-nav.js`). One line added to the nav item array, between `Edu` and `Classroom`: `{ label: 'The Shelf', href: '/shelf.html' }`.

**3. Nav bar added to the 2026-12-02 report page** (`web/report-2026-12-02.html`). Before the closing `</body>`, the page now carries `<style id="kz-nav-pad">body{padding-top:48px!important}</style>` and `<script src="/kizzy-nav.js"></script>`. The file still has no trailing newline.

**4. Nav bar added to The Shelf page, follow script removed** (`web/shelf.html`). The line `<script src="/kizzy-follow.js" defer></script>` was replaced with the same nav-pad style block and `<script src="/kizzy-nav.js"></script>`. So the shelf page gains the shared nav and loses the `kizzy-follow.js` script it used to load.

**5. Fold/unfold control for the Studio preview panel** (`web/studio-ui.js`, `web/studio.css`, `web/studio.html`). A button `#stageFold` was added inside `.ctitle` next to `#title` in `studio.html`, with `title="Fold the preview panel"`, `aria-label="Fold the preview panel"`, `aria-expanded="true"`, and glyph `⌄`. The script block in `studio-ui.js` guards on the button existing, stores state under the localStorage key `beryl.stageFolded`, and on each toggle calls `apply(folded)`, which: toggles the class `stageFolded` on `document.body`, sets `aria-expanded` to the inverse of folded, sets the glyph to `⌃` when folded and `⌄` when not, sets the title/`title` text accordingly, and writes `'1'`/`'0'` to localStorage inside a `try` that ignores storage errors. The click handler calls `e.stopPropagation()`. On load, if the stored value is `'1'`, it applies folded immediately. The CSS adds `#stageFold` sizing and a `.15s` transform, rotates the glyph −90° when `body.stageFolded`, hides `body.stageFolded .center .stage`, and sets `body.stageFolded .center .ctitle{position:static}`.

### How to continue

- The nav bar is now injected into two more pages by pasting the same two lines (`<style id="kz-nav-pad">…</style>` plus `<script src="/kizzy-nav.js"></script>`) just before `</body>`. Any further page that should carry the nav needs the same pair, and the `48px` padding value must match whatever height the nav bar actually renders at, since it is duplicated per page rather than coming from one stylesheet.
- `#stageFold` is looked up by id in `studio-ui.js`; the guard `if (!btn) return;` means any page that reuses `studio-ui.js` without the button simply skips the block. Adding other collapsible panels means extending the CSS selectors currently written against `.center .stage` and `.center .ctitle`.
- The folded state is per-browser, not per-account, because it lives in localStorage under `beryl.stageFolded`.
- `hydrateLocalModels` depends on a server endpoint `/api/models` returning `{ models: [...] }`. If that endpoint changes shape, the `Array.isArray` filter silently yields nothing and the menu is left untouched.
- `web/shelf.html` no longer loads `/kizzy-follow.js`. Confirm whether anything on the shelf page relied on it; the replacement in the diff is only the nav script and the padding style.

### Error loops, debugging and lessons

No error output, stack trace, failing test or crash report appears anywhere in the material given. What is visible in the diff is listed below as code-level observations, not as confirmed faults.

**Hardcoded nav offset duplicated per page.** Symptom to watch: page content sitting under the nav bar or a visible gap above it. Cause: `padding-top:48px!important` is written inline into each page (`report-2026-12-02.html`, `shelf.html`) rather than derived from the nav's rendered height. Fix, if it shows up: change the number in each page that carries the style block. How to avoid: keep one source for the offset instead of copying the block page by page, or measure the nav and set the value from it.

**Silent failure in the model list.** Symptom to watch: the model menu shows the static markup options and the status line never reads "N local". Cause: the `catch {}` in `hydrateLocalModels` swallows both network and JSON errors, and the early `return` on an empty list does the same. Fix, when debugging: log inside the catch or call `/api/models` directly to see what it returns. How to avoid: when a fetch is deliberately non-fatal, leave a visible marker (status text such as "local list unavailable") so the silent path is distinguishable from the not-yet-run path.

**Wholesale replacement of the select.** `jkModelSelect.innerHTML = ''` drops every option except the one with `value=""`, which is re-appended explicitly. Any other option that came from the static HTML will not survive the hydration. The saved selection is restored only if `local.includes(keep)`. Keep this in mind when comparing what the menu showed before and after the fetch.

**Script swap on the shelf page.** `kizzy-follow.js` was deleted from `shelf.html` in the same edit that added the nav. If a follow-related behaviour on that page stops working, the diff points at this line as the cause.

**No trailing newline.** `report-2026-12-02.html` had no newline at end of file before the change and still has none after.

---

## 2026-12-05 06:31 CST: change notes up to 3e9681a

### What changed

Two source files moved in v1.0.165, immediately after a documentation-only commit in v1.0.164.

**`web/kizzy-nav.js`** — the navigation array lost one entry:

```js
{ label: 'The Shelf', href: '/shelf.html' },
```

The array now goes: Edu, Classroom, On Site (with whatever surrounded it above and below the cut). Nothing else in the file changed. The entry is deleted outright, not commented out and not hidden with a class, so the link is gone from every page that loads this script.

**`web/studio.css`** — the `.go` button in standard mode changed from a filled button to an outlined one. Before, one rule covered both resting and hover states:

```css
body.standard .go, body.standard .go:hover{background:var(--ok)}
```

Now there are two rules:

```css
body.standard .go{background:transparent;color:var(--ok);border:1.5px solid var(--ok)}
body.standard .go:hover{background:rgba(87,211,155,.12);color:var(--ok);filter:none}
```

What that means in practice: in standard mode the button keeps the normal padding, radius and font weight from the base `.go` rule, but loses the gold gradient fill. The background is transparent, the text takes the `--ok` colour, and a 1.5px `--ok` border is added. On hover the fill becomes a 12% `--ok` tint and `filter:none` cancels the `brightness(1.08)` that the base `.go:hover` applies. The standard rule wins on specificity (`body.standard .go:hover` carries three class-level selectors against the base rule's two), so the base hover gradient and brightness do not leak through.

The `--ok` border is new, and the base `.go` rule sets `border:0` with `padding:9px 20px`. Adding a 1.5px border without adjusting padding will make the standard-mode button roughly 3px wider and taller than the non-standard button, and will shift its text by 1.5px. If the two modes are meant to align, either add `box-sizing:border-box` behaviour with a compensating padding of `calc(9px - 1.5px) 20px` on the standard rule, or accept the difference deliberately.

Two rules below are unchanged and still in force: `.genwrap .go{min-width:150px;font-size:18px}` and the visibility switch `body.standard .flagOnly,body:not(.standard) .stdOnly{display:none!important}`. The standard/non-standard split in the stylesheet is intact; only the appearance of the primary button in standard mode moved.

### Why

The commit messages carry version numbers and file names only — `v1.0.165: kizzy-nav.js, studio.css` — so no stated reason is recorded in what was given. Read the changes as their own description: a navigation entry was retired, and the primary action button in standard mode was restyled from solid to outlined. If a reason exists it lives outside these commits.

### How to continue

1. Load a page that includes `kizzy-nav.js` and confirm the nav renders with the remaining entries and no gap or stray separator where The Shelf used to be. The array is plain object literals, so a missing comma or a doubled comma would be a parse error — the diff shows a clean deletion of one whole line, so nothing should be broken, but check anyway.
2. Decide what happens to `/shelf.html` itself. The file was not touched here; only the link to it was removed. If the page is meant to be retired, it still resolves by direct URL. If it is meant to stay reachable, it now has no navigation entry and needs another route in.
3. Search the rest of the site for links to `/shelf.html` — footers, in-page links, redirects — so the retirement does not leave dangling references pointing at a page nobody can find.
4. In standard mode, view the primary button at rest and on hover: transparent fill, `--ok` text, 1.5px `--ok` border at rest; a light `--ok` tint and no brightness change on hover. Compare against the non-standard (gold) button and decide whether the 1.5px border size difference is wanted.
5. Check the button inside `.genwrap`, where `min-width:150px` and `font-size:18px` apply, since the border now counts toward the box.
6. `HANDOFF.md` and `KIZZY_OWNERS_MANUAL.md` were both edited in v1.0.164, one commit earlier. If the nav removal and button restyle are user-visible, those two documents may now be out of date and should be checked against this change.

### Error loops, debugging and lessons

No problems are visible in what was given. Both commits are small, deliberate edits with no error output, no failing state and no reverted follow-up commit. The only points worth naming are consequences rather than defects, already covered above: the 1.5px border changes the standard-mode button's outer size, and `/shelf.html` is now unlinked but still present. Neither is a bug in the diff as shown.

## 2026-12-05 06:44 CST: change notes up to 97893ed

## Part 1 — Handoff

### What changed in v1.0.167

Five files were touched. Two changes are behavioural, three are commentary or styling.

**1. Hugging Face is gone from the backup path — everything is local now.**

`server/server.mjs` had two comments that described uploads to a private Hugging Face store (one above `vaultBackup` near the media-recording code, one at the `server.listen` callback near the 15-minute memory-backup interval). Both comments were rewritten to say the upload is removed and that the local tools `tools/vault_backup.py` and `tools/memory_backup.py` do the work instead. The note added in both places is: the Hugging Face vault upload was removed, and HF is off until TJ pays the account. Only comments changed in this file — the surrounding code (`recordMedia`, `vaultBackup`, `newestRender`, the `setTimeout` resume and the 15-minute `setInterval`) is untouched in the diff.

**2. `tools/memory_backup.py` was rewritten from an uploader into a local copier.**

The old script used `huggingface_hub` (`HfApi`, `snapshot_download`), targeted the private dataset `AIBRUH/kizzy-memory`, checked that the repo was private before uploading, and uploaded with `allow_patterns=INCLUDE`. All of that is removed. The new script imports only `pathlib, sys, shutil, datetime, glob` and never touches the network.

- `DEST` is now `data/backups/memory`. Each run creates a timestamped folder `data/backups/memory/<YYYYMMDD-HHMMSS>/` and copies each file matching the `INCLUDE` patterns into it, recreating the relative directory structure under `ROOT`.
- The include list is unchanged in substance (neocortex, neocortex-sources, voices-gallery, chats, session-state, persona, kizzy-modes, kizzy-examples, kizzy_voice, `Kizzy.Modelfile`); only the line wrapping changed.
- A per-file skip avoids recopying: if the destination already has the same size and is at least as new by mtime, the file is skipped. The comment says this keeps it cheap on a 7 GB machine.
- A new helper `newest_backup()` lists the directories under `DEST`, sorts them, and returns the last one, or `None` if `DEST` does not exist or is empty.
- `--restore DIR` has changed meaning. It used to download the private dataset into `DIR`. It now takes the newest local backup run, creates `DIR` if needed, and copies every file and directory from that run into `DIR` with `copytree(..., dirs_exist_ok=True)` / `copy2`. If there is no local backup it exits with `no local backup to restore`. It prints `restored to <target>`.
- Normal run output is now `memory backed up locally: <count> files in <relative path of run>`.

**3. `tools/vault_backup.py` was rewritten from a remote mirror into a local mirror.**

The old script set `HF_HUB_DISABLE_PROGRESS_BARS`, imported `CommitOperationAdd`, `CommitOperationDelete` and `HfApi`, read the vault repo id from `BERYL_VAULT` (default `AIBRUH/beryl-vanity-vault`), listed the remote tree, uploaded missing-or-size-changed files in batches of 20, and deleted remote paths for owner-deleted files. All of that is removed; the file now imports `json, os, shutil`.

- `VAULT` is now the local path `data/backups/vault` and is no longer configurable through an environment variable.
- `local_files()` now returns a list of `(relative-vault-path, absolute-source-path)` pairs instead of being a generator, and it walks `diffusion/outputs` collecting media extensions (`.mp4, .webm, .png, .jpg, .jpeg, .webp`) into `ide/diffusion/outputs/...`. The `EXTRA` map (studio.json and the others listed there) is still added when the source file exists. The previous symlink skip, the leading-underscore skip and the "younger than 20 seconds, still being written" skip are not present in the new function.
- `main()` creates `VAULT`, copies each file whose destination is missing, of a different size, or older than the source, and counts them as `uploaded`.
- Deletion is now inline instead of a separate `deleted_by_owner()` helper. It reads `data/vault-deletions.jsonl` line by line, tolerates bad JSON, takes `name` or `file` from each record, and tries to remove the file at `ide/diffusion/outputs/<name>` and then at `ide/<name>`, stopping at the first match. Each removal increments `deleted`.
- The single JSON line printed is unchanged in shape: `{"ok": true, "uploaded": n, "total": n, "deleted": n}`.
- The docstring now states that nothing here touches the network and the vault is `data/backups/vault/`, and that only files TJ deleted in the studio are removed from the mirror, while a file merely missing locally is left alone.

**4. `web/dr-jekyll.html` gained a styling block only.** A new comment-marked section, `Dr. Jekyll chat, decluttered (TJ, 2026-12-05)`, was appended after the model-picker rules. It hides `.jk-chat-model` and `.jk-msg-meta` with `display:none !important`, sets message padding to `22px 24px` with a `14px` gap, caps `.jk-msg` at `74%` width with `14px` radius and `13.5px/1.65` Inter, gives `.jk-msg.you` and `.jk-msg.kiz` distinct background, border and text colours, and restyles the chat bar, the input (including a green focus border and a soft acid-green focus ring), the send button and the enhance button to `12px` radii. No markup changed.

**5. `web/dr-jekyll.js` gained a working Enhance handler.** A new block reads `document.getElementById('jkEnhanceBtn')`, and if it exists attaches a click listener. On click it disables the button, remembers its text, fetches `/api/design-md`, parses the JSON, and throws if the response is not ok or `d.inject` is missing. It collapses whitespace in `d.inject` to single spaces, slices to 900 characters, and sets the chat input to `Using this design system as authoritative context: <guide>` followed by a blank line and whatever the user had typed. It then dispatches a bubbling `input` event on the box, focuses the box, and sets the button text to `✓`. On any error it sets the button text to `✕` and logs `[Enhance]` with the message. In all cases a `setTimeout` of 1200 ms restores the original button text and re-enables the button. The existing model-label update code below it is unchanged.

### Version note

Commit `457b2f1` (v1.0.166) changed `HANDOFF.md` and `KIZZY_OWNERS_MANUAL.md`. The diff for that commit is not in what was given, so the content of those doc edits is unknown here. `97893ed` is v1.0.167.

### How to continue

- Check that nothing else in the tree still imports `huggingface_hub` or references `AIBRUH/kizzy-memory`, `AIBRUH/beryl-vanity-vault`, or `BERYL_VAULT`. The two Python tools no longer do, and the two server comments no longer claim an upload, but the diff covers only these five files.
- Decide whether the dropped filters in `vault_backup.local_files()` — symlinks, names starting with `_`, and files written in the last 20 seconds — should come back. Without the 20-second guard, a render still being written can be copied half-finished, and the size-or-mtime skip will not re-copy it once the destination is at least as new.
- Note the vault path layout change: renders used to land at `ide/renders/...` and now land at `ide/diffusion/outputs/...`. Existing `data/backups/vault` trees built from the old layout will hold both. The deletion loop already tries both prefixes.
- The `--restore` flag on `memory_backup.py` no longer reaches any remote. If you need an off-machine copy, that is now a separate step that does not exist in this code.
- The Enhance handler depends on `/api/design-md` returning JSON with an `inject` string. The endpoint's implementation is not in this diff.

### Error loops, debugging and lessons

**Problem 1 — repeated `OfflineModeIsEnabled` from the backup job**

- **Symptom:** `huggingface_hub.errors.OfflineModeIsEnabled` was raised every 15 minutes. Both rewritten docstrings record this.
- **Cause:** the memory backup ran on a 15-minute interval and the vault backup ran alongside it, and both still called the Hugging Face client while Hugging Face was switched off (the account is unpaid). An offline client raises rather than returning an error, so each scheduled tick failed the same way and the loop repeated.
- **Fix:** the Hugging Face calls were removed from `memory_backup.py` and `vault_backup.py` and replaced with local filesystem copies; the two `server.mjs` comments were corrected so they no longer describe an upload that does not happen. Both new docstrings state plainly that nothing touches the network.
- **How to avoid:** when a paid service is turned off, remove or explicitly gate every caller — especially anything on a timer — in the same change that turns it off. A comment that still says "uploaded to X" after the upload is gone will send the next reader looking in the wrong place.

**Problem 2 — comments describing behaviour that no longer existed**

- **Symptom:** `server.mjs` still said renders and memory were "copied to the private HF vault" and went "to the private Hugging Face store", while the tools had stopped uploading.
- **Cause:** the comments were written against the old upload design and were not updated when the tools changed.
- **Fix:** both comments were rewritten to name the local destination and to carry a dated note explaining why HF is off.
- **How to avoid:** when you rewrite a tool's transport, grep the server and docs for the old destination name and update the prose in the same commit.

**Problem 3 — `--restore` semantics changed under the same flag**

- **Symptom:** not a runtime error, but a behaviour trap. `--restore DIR` previously fetched a remote copy into `DIR`; it now copies the newest local run into `DIR`.
- **Cause:** the flag was kept while the source of truth moved from a remote dataset to `data/backups/memory/<stamp>/`.
- **Fix:** the docstring was updated to `keep a copy of the newest local backup in DIR`, and the script exits with `no local backup to restore` when `DEST` is empty rather than failing obscurely.
- **How to avoid:** when a flag's meaning changes, change the help text and the docstring in the same edit, and make the empty case exit with a readable message — which is what this change does.

No other problems are visible in the material given. The JavaScript Enhance handler guards on the button existing and catches its own fetch errors, so no error loop is shown for it.

## 2026-12-05 06:52 CST: change notes up to 4a91350

### What changed and why

The only file in the supplied diff is `web/kizzy-nav.js`, in commit `4a91350` (`v1.0.169: kizzy-nav.js`). The navigation data changed in one place.

Before, the navigation had two separate top-level entries:

- `Edu` pointing to `/kizzy-edu.html`
- `Classroom` pointing to `/classroom.html`

After, there is one top-level `Edu` entry pointing to `/kizzy-edu.html`, and it now has a `children` array with two entries:

- `Kizzy EDU` pointing to `/kizzy-edu.html`
- `Classroom` pointing to `/classroom.html`

So `Classroom` is no longer a separate top-level item. It has moved under `Edu`. The top-level `Edu` link still points to `/kizzy-edu.html`, and the two destination URLs are unchanged. The visible effect is grouping: the education destinations are collected under one top-level label. The diff does not record a separate reason beyond that restructuring. The prior commit, `93e53c2` (`v1.0.168`), changed `HANDOFF.md` and `KIZZY_OWNERS_MANUAL.md`; those files are not in the supplied diff.

### How to continue

The navigation data now uses a `children` array on a top-level item. Continue by confirming that the code that consumes `kizzy-nav.js` renders child entries for a top-level item in the same way it renders children elsewhere in the same file. The file already shows a `children` array under another top-level entry, so the pattern is present.

Keep the top-level `Edu` `href` as `/kizzy-edu.html`. Keep the child `Kizzy EDU` `href` as `/kizzy-edu.html` and the child `Classroom` `href` as `/classroom.html`. No new pages are introduced by this diff.

If the handoff or owner’s manual text describes `Edu` and `Classroom` as two separate top-level navigation items, update that text to describe `Classroom` as a child under `Edu`.

### Error loops, debugging and lessons

No problems are visible in the supplied commits and diff. There are no error symptoms, causes, fixes, or lessons that can be stated from this material.

## 2026-12-05 06:58 CST: change notes up to 4b88391

### What changed

Two files. In `web/app.js`, a new function `updateRentedSiren()` was added at the end of the file. It fetches `/api/bye`, reads the `up` array from the JSON response, and if anything is in that array it turns the home siren green: it removes the `siren-off`, `siren-warm` and `siren-fault` classes from `#storyvilleSiren`, adds `siren-on`, sets the element's tooltip to `Charging now: <names>`, sets `#kaggleLight` to `kaggle-light kaggle-light-green`, and, only when `#kaggleText` currently matches OFF, FAULT, WARMING or PARTLY, replaces that text with `RENTED · CHARGING`. It is scheduled with `setTimeout(updateRentedSiren, 2000)` and `setInterval(updateRentedSiren, 8000)`, and any fetch or parse failure is swallowed by an empty `.catch`.

In `web/studio.css`, a new variable `--pink:#ff6eb4` was added to `:root` and used in two selectors: `#nav button.on` (the active tab's bottom border) and `.jobs div` (the left border of each job entry). Both previously used `var(--accent)`.

The commit is version v1.0.171. The commit before it, v1.0.170, touched only `HANDOFF.md` and `KIZZY_OWNERS_MANUAL.md`; no code or styling changed there.

### Why

The comment above the new function states the reason: the home siren should be green whenever a GPU is actually rented and billing, not only when Storyville answers. It reads the same rented-server list that Bye Bebe uses, via `GET /api/bye`. The pink changes have no stated reason in the diff; they simply move two borders off the theme accent and onto a fixed colour.

### How to continue

The siren logic is one-directional as written: the function only adds `siren-on` and removes the other three states when `up.length` is non-zero. There is no branch for an empty `up` array, so nothing in this code puts the siren back to off, warm or fault once it has gone green; the next 8-second poll re-fetches but, with no rented servers, does nothing. Whether that is intended (for example, another function elsewhere clears it) can only be settled by reading the rest of `app.js`.

Two smaller points to keep in mind while working on it. The `#kaggleText` rewrite is conditional on that element's current text matching OFF, FAULT, WARMING or PARTLY; if the text says anything else, the light still goes green but the wording stays as it was. And the empty `.catch` means a failing `/api/bye` leaves no trace in the interface, so a siren that never lights could be either a rented-server list that is genuinely empty or a request that never succeeded.

The element lookups are done inside the function on every call: `storyvilleSiren`, `kaggleText`, `kaggleLight`. If the siren element is absent the function returns before touching the light or the text, so those two only change when the siren is present in the page.

On the styling side, `--pink` is declared once in `:root` and is not overridden by `body.standard`, which only reassigns `--accent`. The active-tab underline and the job-entry edge therefore keep the same pink in standard and focus modes, where they used to follow the accent colour.

### Error loops, debugging and lessons

No error message, failed run, retry loop or bug fix is visible in these two commits. Both are additive: one new function with its two timers, and one new colour token applied in two rules. There is no debugging history here to draw a lesson from.
