---
project: harness-catchup
workdir: .
owner: TJ
boss: Ashley
builder: assigned crew agents (see .claude/agents/), each send approved
written: 2026-12-01 21:40 CST
---
# Harness Catch-up: everything that was missed on 2026-12-01

## Why this exists
Three pieces of the day's work were never put on the board: the Security Agent, Web Performance Testing (with the
Kizzy Design finish), and the Memory Layer from the prompt library. This project puts each one under Ashley.
A deliverable is done only when its check passes under `mzpi check harness-catchup <n>`. An agent saying "done"
counts for nothing.

## House rules (Ashley rejects any work that breaks one)
- No outside model hubs: no downloads, no hub addresses. NVIDIA free API for inference.
- No GPU until TJ says, and each start confirms the price.
- Never the two-letter word in code, docs, help text, UI copy or output.
- Every log entry carries the date and Central time.
- Keys, chats, voices and neocortex.json are never read into logs and never committed.
- Read every file in full before changing it.
- First responder rule: no agent starts the next item while the one before it has a red X.

## Scope
1. Security Agent. The server is the first wall. Every request passes a gate that throttles, rejects and bans
   probes and attacks before any route runs; a scanner audits our own code for secrets, injection and hub
   addresses. Elimination means the attacker is cut off: connection dropped, address banned, ban escalates,
   every event logged. It never attacks back.
2. Web Performance Testing. Lighthouse (Google's open-source web performance auditor) scores every page;
   budgets fail the build; a load test proves the API holds under concurrency. Kizzy Design's unfinished D4
   (the taste pass on index.html with the Kizzi avatar) ships here.
3. Memory Layer. The agentmemory-style persistent memory design
   (skills/research/awesome-prompts/prompts/agentmemory_persistent_memory_architect.txt) built on top of the
   Kizzy Neocortex: a typed, confidence-scored, lifecycle-managed store with hybrid recall, so every crew agent
   remembers verified workflows and past failures across sessions.

## Master Index
| ID | Deliverable | Work order |
|---|---|---|
| C1 | First wall: server/firstwall.mjs gate before every route; rate limit, body cap, traversal and probe block, escalating bans, data/firstwall.jsonl log | WO-1 |
| C2 | Security headers on every response: Content-Security-Policy, X-Frame-Options, nosniff, Referrer-Policy | WO-1 |
| C3 | Internal code scanner tools/seccheck.mjs: secrets, eval and shell injection from request input, hub addresses; zero findings in server/ and web/ | WO-1 |
| C4 | Forge Python audit: bandit clean on apps/kizzy-forge/forge at medium severity and above | WO-1 |
| C5 | tools/webperf.mjs: Lighthouse run over the main pages with scores, Core Web Vitals and a dated report | WO-2 |
| C6 | Performance budgets enforced: score 80+, LCP under 2.5 s, CLS under 0.1, TBT under 300 ms | WO-2 |
| C7 | tools/loadtest.mjs: 200 concurrent requests, p95 under 300 ms, zero 5xx | WO-2 |
| C8 | Kizzy Design D4: index.html taste pass with Outfit type and the Kizzi avatar in the header | WO-2 |
| C9 | server/memlayer.mjs: five memory types, four confidence tags, promote, demote and expire rules | WO-3 |
| C10 | Hybrid recall: keyword BM25 plus graph neighbors plus Neocortex leaves, token-budget cap, every result tagged with confidence and reason | WO-3 |
| C11 | Session capture: shift handoff and every Ashley result written as episodic and procedural memories | WO-3 |
| C12 | Memory privacy: secret scrubber on write, store files ignored by git | WO-3 |

## Work orders
- WO-1 Security Agent: first wall and internal code (C1, C2, C3, C4)
- WO-2 Web Performance Testing and the Kizzy Design finish (C5, C6, C7, C8)
- WO-3 Memory Layer on the Neocortex (C9, C10, C11, C12)
