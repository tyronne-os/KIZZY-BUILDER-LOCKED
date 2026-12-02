---
wo: 3
station: spec
agent: kizzy-memory-agent
budget: recall over 10,000 memories under 50 ms; store write under 5 ms
---
# WO-3 Memory Layer on the Neocortex

## Goal
Give every crew agent a persistent memory that keeps what was verified, forgets what was not, and never injects a
memory without saying how sure it is and why it was recalled. Source design:
skills/research/awesome-prompts/prompts/agentmemory_persistent_memory_architect.txt. Substrate: server/neocortex.mjs
and server/local-memory.mjs. Nothing here touches Kizzy's personal Neocortex leaves except to read them for recall.

## Read in full first
MASTER.md, this work order, the source design above, server/neocortex.mjs, server/local-memory.mjs,
tools/shift-handoff.mjs, tools/mzpi.mjs (check and the ledger).

## Build
- `server/memlayer.mjs` with a store at `data/memlayer.jsonl` (ignored by git).
  - Types: user, project, procedural, episodic, working.
  - Confidence: observed-once, cross-validated, human-confirmed, inferred.
  - Lifecycle: an observed-once memory seen again from a second source becomes cross-validated; TJ's word makes it
    human-confirmed; a contradiction demotes the older memory to inferred and links the two; working memories
    expire after 24 hours, episodic after 30 days unless promoted.
  - Dedupe on normalized text.
- `recall(query, { budget })`: BM25 over the store, graph neighbors from graphify-out/graph.json, and Neocortex
  leaves; merged into one ranked list; each item carries `confidence` and `reason`; total stays under the token budget.
- `GET /api/memlayer/recall?q=` and `POST /api/memlayer/remember`.
- Capture: tools/shift-handoff.mjs writes one episodic memory per shift; every Ashley check result becomes a
  procedural memory (pass) or an episodic failure memory (fail) so agents remember what broke.
- Privacy: a scrubber drops keys, tokens and passwords before any write.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO3.1 | Store with five types, four confidence tags, promote, demote, expire and dedupe rules | C9 | build | `node tools/tests/memlayer.test.mjs` |
| WO3.2 | Hybrid recall with budget cap; every item has confidence and reason | C10 | test | `node tools/tests/memlayer-recall.test.mjs` |
| WO3.3 | Recall over 10,000 memories under 50 ms | C10 | perf | `node tools/tests/memlayer-perf.test.mjs` |
| WO3.4 | Shift handoff and Ashley results land as memories | C11 | test | `node tools/tests/memlayer-capture.test.mjs` |
| WO3.5 | Scrubber removes planted keys; store files are git-ignored | C12 | security | `node tools/tests/memlayer-privacy.test.mjs && git check-ignore -q data/memlayer.jsonl` |

## Done
Every check passes under `mzpi check harness-catchup 3`.
