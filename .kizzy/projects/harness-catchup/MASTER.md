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
Five pieces of the day's work were never put on the board: the Security Agent, Web Performance Testing (with the
Kizzy Design finish), and the Memory Layer (mem0). This project puts each one under Ashley.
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
1. Security Agent (first wall in the server). The server is the first wall. Every request passes a gate that throttles, rejects and bans
   probes and attacks before any route runs; a scanner audits our own code for secrets, injection and hub
   addresses. Elimination means the attacker is cut off: connection dropped, address banned, ban escalates,
   every event logged. It never attacks back.
2. Web Performance Testing. Lighthouse (Google's open-source web performance auditor) scores every page;
   budgets fail the build; a load test proves the API holds under concurrency. Kizzy Design's unfinished D4
   (the taste pass on index.html with the Kizzi avatar) ships here.
3. Memory Layer. TJ's memory project is mem0 (github.com/mem0ai/mem0, installed here as mem0ai 2.2.1).
   server/mem0-client.mjs is its Lane 7 session-memory bridge (Qdrant store at ~/.config/kizzy/mem0_store) and the
   lane schema web/kv-lane-schema.json names the three engines: mem0 (session), cognee (manuals and invariants),
   graphiti (temporal). Only mem0 is installed and nothing in the server calls it yet. This work order makes mem0 real
   and tested; cognee and graphiti wait for TJ's word (see WO-3). Nothing is designed from outside sources.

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
| C13 | Kizzy Design D1 and D2: .kizzy/DESIGN.md with valid front matter, six prose sections and every color role as a 6-digit hex | WO-2 |
| C14 | Kizzy Design D2 and D3: Kizzy Edu shelf page whose covers show family, size, publisher and field; kizzy-components.css with the eight component classes | WO-2 |
| C15 | Kizzy Design house rules: no two-letter word and no outside hub address in the design files and index.html | WO-2 |
| C9 | mem0 bridge round trip on a test session (add, search, get_all, delete_all) with an embedder that touches no outside hub | WO-3 |
| C10 | Isolation proof: text naming ManualProduct, ManualRule, InvariantSpec or CrewAuthority never comes back from search | WO-3 |
| C11 | Server routes /api/mem0/add and /api/mem0/search, session-scoped, behind the first wall | WO-3 |
| C12 | mem0 config and store path contain no outside hub address; store lives outside the repo | WO-3 |
| C16 | tools/netdefense/ helpers: inspect.sh (no sudo), apply-baseline.sh with --dry-run, whitelist.yaml, suricata.yaml.diff; nothing runs sudo by itself | WO-4 |
| C17 | tools/netdefense.mjs exposure check: no non-loopback TCP listener, ufw enabled with default incoming DROP | WO-4 |
| C18 | Suricata eve.json and CrowdSec decision parser plus GET /api/netdefense/status and an On-Site Network Defense panel | WO-4 |
| C19 | Deployed state proven by tools/netdefense/inspect.sh --verify: ufw deny incoming, pinned gateway, arpwatch, Suricata and CrowdSec with the nftables bouncer all active (needs TJ's sudo steps) | WO-4 |
| C20 | Project protocol: docs/PROJECT_PROTOCOL.md, mzpi new, spec with tests activated and reviewed before code | WO-5 |
| C21 | Ashley's estimated completion times and on-time enforcement: mzpi eta and clock, OVERDUE.md, due times on the On-Site board | WO-5 |
| C22 | RACI for every work order, unrestricted and editable on the On-Site page; Code Review Agent shown with its spec and code reviews | WO-5 |
| C23 | The 2026-12-02 investigative report with RACI, security investigation and timeline, written to docs/ and served on the board | WO-5 |

## Work orders
- WO-1 Security Agent: first wall and internal code (C1, C2, C3, C4)
- WO-2 Web Performance Testing and Kizzy Design (C5, C6, C7, C8, C13, C14, C15)
- WO-3 Memory Layer: mem0 (C9, C10, C11, C12)
- WO-4 Network Intrusion Defense: lock down incoming (C16, C17, C18, C19)
- WO-5 Protocol, RACI, estimated times and the report (C20, C21, C22, C23)
