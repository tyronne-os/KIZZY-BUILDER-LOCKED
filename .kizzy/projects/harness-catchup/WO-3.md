---
wo: 3
station: spec
agent: kizzy-memory-agent
budget: round trip under 30 s on this computer; no network beyond 127.0.0.1 and the NVIDIA free API
---
# WO-3 Memory Layer: mem0

## Goal
TJ's memory project is mem0. Make it real in Kizzy Harness: the bridge that already exists gets proven to work, kept
isolated from the invariant nodes, and wired to the server. Nothing in this work order comes from outside sources.

## What exists now (read it, do not assume past it)
- `server/mem0-client.mjs` (2026-11-30): Python bridge to mem0ai 2.2.1 for Lane 7 session memory. Exports
  `addMemory`, `searchMemory`, `getAllMemories`, `clearSession`. Qdrant store at `~/.config/kizzy/mem0_store`.
  A guard refuses results that mention ManualProduct, ManualRule, InvariantSpec.
- `web/kv-lane-schema.json`: names the engines per lane: mem0 for client session state, cognee for ManualProduct,
  ManualRule, InvariantSpec and CrewAuthority, graphiti for temporal facts. Lanes 6, 7 and 8 use mem0.
- Installed: mem0ai 2.2.1, qdrant-client 1.20.0. NOT installed: cognee, graphiti. No server route calls mem0 today.
- The bridge config sets no embedder, so mem0 falls back to its own default, which is not guaranteed to run offline
  or without an outside hub. Find out what it does on this computer and fix it: the embedder must run from a local
  folder or through the NVIDIA free API.

## Read in full first
MASTER.md, this work order, server/mem0-client.mjs, web/kv-lane-schema.json (the `_memory_engines`, `routing_policy`
and `invariant_nodes` blocks and lanes 6 to 8), docs/CHANGELOG.md line 462.

## Build
- Fix the bridge config in `server/mem0-client.mjs` so the embedder and any model it loads are local or NVIDIA free API.
  Keep the isolation guard. Pass the bridge its input without building shell quotes around source text.
- `GET`/`POST` routes in server/server.mjs: `/api/mem0/add` (sessionId, text) and `/api/mem0/search` (sessionId,
  query, limit). Input checked at the route; session id letters, digits, dash, underscore, 64 max.
- Tests, each building its own session id and deleting it afterwards: round trip; isolation; route behavior with a
  stand-in bridge so the route tests need no model.
- Do NOT install cognee or graphiti, and do not touch lanes, ManualProduct, ManualRule or InvariantSpec. Open
  question for TJ, listed on the board: install cognee and graphiti next, and where each memory type gets read.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO3.1 | Round trip: add, search, get_all, delete_all on a test session | C9 | test | `node tools/tests/mem0-roundtrip.test.mjs` |
| WO3.2 | Isolation: text naming the four protected node types never returns from search | C10 | test | `node tools/tests/mem0-isolation.test.mjs` |
| WO3.3 | /api/mem0/add and /api/mem0/search validate input and scope to the session | C11 | test | `node tools/tests/mem0-routes.test.mjs` |
| WO3.4 | Config and store path hold no outside hub address; store is outside the repo | C12 | security | `node tools/tests/mem0-config.test.mjs` |

## Done
Every check passes under `mzpi check harness-catchup 3`.
