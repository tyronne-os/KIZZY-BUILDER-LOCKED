---
wo: 1
station: spec
agent: kizzy-security-agent
budget: gate adds under 2 ms per request; scanner over the repo under 60 s
---
# WO-1 Security Agent: first wall and internal code

## Goal
Make the server the first wall. Hostile traffic is cut off before any route runs, and our own code is scanned so we
never ship a hole.

## Read in full first
MASTER.md, this work order, server/server.mjs (request handler top and the static file path), server/nohf.mjs.

## Build
- `server/firstwall.mjs` exporting `firstWall(req, res)` that returns true when the request may continue.
  - Per-address token bucket: 120 requests a minute for /api, 600 for static; over the limit gets 429.
  - Body cap 2 MB on POST (uploads route excepted by name); over the cap gets 413 and the socket is destroyed.
  - Instant strike for probes: `..` or encoded traversal, /.env, /.git, /wp-admin, /phpmyadmin, `<script` in the
    query, SQL patterns (`union select`, `' or 1=1`), shell metacharacters in path segments.
  - Three strikes bans the address: 15 minutes, then 1 hour, then 24 hours; a banned address gets its socket
    destroyed with no reply.
  - Every strike and ban appended to `data/firstwall.jsonl` with Central time, address, path and reason.
  - `GET /api/firstwall/status` for the On-Site board: active bans, strikes in the last hour.
- Wire it as the first line of the server's request handler.
- Security headers on every response (C2).
- `tools/seccheck.mjs`: walks server/, web/, tools/, apps/; flags hard-coded keys (NVIDIA nvapi-, sk-, ghp_,
  Vultr, Kaggle), `eval(`/`new Function(` and `exec`/`execSync` built from request data, hub addresses; `--only hub`
  narrows to hub addresses; exits 1 on any finding, prints file:line.
- Remove every hub address the scanner finds in server/ and web/.
- Install bandit into apps/kizzy-forge/.venv and fix anything medium or above.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO1.1 | firstwall.mjs: limits, probe strikes, escalating bans, jsonl log, tested with a fake request stream | C1 | build | `node tools/tests/firstwall.test.mjs` |
| WO1.2 | Gate wired first in the server handler; live probe of /.env from a test client gets banned | C1 | test | `node tools/tests/firstwall-live.test.mjs` |
| WO1.3 | Security headers present on html, js and api responses | C2 | security | `node tools/tests/secheaders.test.mjs` |
| WO1.4 | Scanner finds planted secrets and injection in a fixture folder and nothing in the real tree | C3 | security | `node tools/tests/seccheck.test.mjs && node tools/seccheck.mjs` |
| WO1.5 | Zero hub addresses in server/ and web/ | C3 | review | `node tools/seccheck.mjs --only hub server web` |
| WO1.6 | bandit clean at medium and above on the Forge | C4 | security | `apps/kizzy-forge/.venv/bin/python -m bandit -q -ll -r apps/kizzy-forge/forge` |

## Done
Every check passes under `mzpi check harness-catchup 1`.
