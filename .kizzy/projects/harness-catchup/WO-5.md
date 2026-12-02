---
wo: 5
station: spec
agent: kizzy-code-review-agent
budget: every check under 60 s
---
# WO-5 Protocol, RACI, estimated times and the report

## Goal
Put the rules TJ gave on 2026-12-02 under Ashley so they are checked, not remembered: the project protocol (spec with tests activated and reviewed before code), Ashley's estimated completion times and on-time enforcement, RACI shown unrestricted on the On-Site page, and the investigative report on what failed.

## Read in full first
MASTER.md, this work order, docs/PROJECT_PROTOCOL.md, tools/mzpi.mjs, docs/INVESTIGATION_TIMELINE_2026-12-02.md, docs/SECURITY_INVESTIGATION_2026-12-02.md.

## Build
- Protocol and Ashley's CLI: `docs/PROJECT_PROTOCOL.md`, `mzpi new`, `mzpi protocol`, `mzpi activate`, `mzpi eta`, `mzpi clock`, `mzpi dispatch --phase spec`.
- RACI: `.kizzy/RACI.json` (every work order: Responsible, Accountable, Consulted, Informed), `GET/POST /api/raci`, an editable RACI table on web/on-site.html with no restriction on who edits what, and the Code Review Agent card (spec reviews and code reviews attached per work order).
- Report: `docs/REPORT_2026-12-02.md` in investigative-article form (what, when, where, how, who, reporting), a full RACI, the security investigation, served at /report-2026-12-02.html.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO5.1 | Protocol file and mzpi new, protocol, activate, spec-review phase | C20 | test | `node tools/tests/mzpi-protocol.test.mjs` |
| WO5.2 | A section that is not activated sits at the spec station | C20 | test | `node tools/tests/mzpi-close.test.mjs` |
| WO5.3 | ETAs assigned in line order, eta override, clock marks OVERDUE once | C21 | test | `node tools/tests/mzpi-clock.test.mjs` |
| WO5.4 | RACI data covers every work order of every project and the route reads and writes it | C22 | test | `node tools/tests/raci.test.mjs` |
| WO5.5 | The report exists with the who, what, when, where, how and RACI sections and no secrets | C23 | review | `node tools/tests/report.test.mjs` |

## Done
Every check passes under `mzpi check harness-catchup 5`.
