# Project protocol: every new Kizzy project follows this
Set by TJ, 2026-12-01. Start a project with `node tools/mzpi.mjs new <project>`; print this file with `node tools/mzpi.mjs protocol`.
Ashley (`tools/mzpi.mjs`) enforces the parts that can be checked. She checks work; she never blocks it.

## 1. Spec with tests, before any code
Every work order is written together with its checks (the Index table: ID, deliverable, serves, role, check command).
Before any code starts, three things happen, in this order:
1. `mzpi lint <project>` is clean for that work order.
2. The Code Review Agent reviews the SPEC and its CHECKS (`mzpi dispatch <project> <n> --role review --phase spec --send --to deepseek`). Can each check fail? Does it test the deliverable? Is anything vague? The reply lands in the project inbox as `WO-<n>.spec-review.<agent>.<ts>.md`.
3. `mzpi activate <project> <n>` runs the checks once as a baseline (red is expected; a check that passes on an empty folder is flagged), gives every item an ETA, and writes the plan.
A work order that is not activated is still at the `spec` station, whatever else passes. Spec means: spec written, tests activated, spec reviewed.

## 2. The fixed line
`spec > build > review > test > security > perf > shipped`. It is hard-coded in Ashley (`LINE`). The code review goes in right after build and before any test, security or perf item.

## 3. Every item has an ETA, and Ashley holds the clock
At activation Ashley assigns a time to every item (minutes: spec 10, build 30, review 10, test 15, security 20, perf 15) and sets due times in line order. `mzpi eta <project> <ID> <minutes>` changes one. `mzpi clock <project>` shows what is due and what is late. Each newly late item is written once to the project's `OVERDUE.md` and the ledger, with the owning agent. Late work is reported, never stopped.

## 4. RACI for every work order
Responsible: the building agent. Accountable: TJ. Consulted: Ashley and the Code Review Agent. Informed: TJ and the Kizzy board. The table is the project's `RACI.md`, shown unrestricted on the On-Site page; TJ can change any cell at any time.

## 5. Done means a folder
`mzpi close <project> <n>` runs every check itself, requires the code review reply, and writes `done/WO-<n>/` with `ASHLEY.md`, `STATE.json`, `checks/` and an exact copy of the code review. No folder, not done.

## 6. Security is a work order, not an afterthought
Every project has a Security Agent work order (`WO-3` in the template): first wall and an internal code scan. The network defense in `docs/NETWORK_DEFENSE_2026-12.md` applies to the computer itself.

## 7. Authority
Nothing can stop an agent except TJ. There are no seals and no locks. Ashley and the CLI check work and report; if either one holds up work, that is a bug in it. Spending money, deleting, publishing and pushing wait for TJ's word.

## 8. House rules
- No outside model hubs: no downloads, no hub addresses. NVIDIA free API or the Vultr inference account for models.
- Never the two-letter word, in code, docs, copy or output.
- No GPU and no spend without TJ's word.
- No keys, tokens or private files in logs, reports or commits.
- Every entry carries the date and Central time.
