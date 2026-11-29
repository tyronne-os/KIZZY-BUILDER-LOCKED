# KIZZY PROTOCOL & STANDARD

## Node summary

KIZZY PROTOCOL & STANDARD (2026-11-29 CST): the engineering standard every web property is held to. Engineering only.
1. Under Git, private remote.
2. docs/KIZZY_OWNERS_MANUAL.md with a numbered index: what, when, steps, result, cost, troubleshooting.
3. beryl-vanity/HANDOFF.md: "Pick up here" plus lessons (symptom, cause, fix, avoid).
4. VERSION and docs/CHANGELOG.md kept by kizzy-version.
5. Tests exist and pass; untested things are marked "not yet tested".
6. New features have spec files in .kizzy/specs.
7. No keys or private files in Git.
8. Rented servers: price and confirm, destroy not stop, idle, session and setup limits, hourly cap, files home first, one destroy-all, usage recorded.
9. Entries start with date and Central time.
Check: kizzy-standard [folder] reports items 1 to 4, a tests folder and 7; the rest are checked by hand. It reports only; it never changes or blocks. Only TJ changes this standard.

## About this document

Revision 2026-11-29 06:46 CST. This is the standard the regulatory agent **KIZZY PROTOCOL & STANDARD** holds every web property to. It is an engineering standard only; nothing outside chapter 2 is a requirement. The agent reports to TJ. It does not change files or block work. The companion is `docs/KIZZY_FRAMEWORK_V1.md`.

## Index

- **[1. How the standard works](#1-how-the-standard-works)**: who checks, how and when
  - [1.1 Scope](#11-scope): which properties
  - [1.2 Running the check](#12-running-the-check): the command and its output
  - [1.3 What is automatic and what is by hand](#13-what-is-automatic-and-what-is-by-hand): coverage of the tool
  - [1.4 The report](#14-the-report): format of a hand review
- **[2. Requirements](#2-requirements)**: the nine engineering requirements
  - [2.1 Git](#21-git): version control and mirrors
  - [2.2 Indexed owner's manual](#22-indexed-owners-manual): a manual a builder can use
  - [2.3 Handoff with lessons](#23-handoff-with-lessons): pick up here and error history
  - [2.4 VERSION and change log](#24-version-and-change-log): kept by kizzy-version
  - [2.5 Tests that pass](#25-tests-that-pass): proof by running
  - [2.6 Spec files for new features](#26-spec-files-for-new-features): requirements, design, tasks
  - [2.7 No secrets in Git](#27-no-secrets-in-git): keys and private data stay out
  - [2.8 Cost controls for rented servers](#28-cost-controls-for-rented-servers): no surprise bills
  - [2.9 Time-stamped entries](#29-time-stamped-entries): date and Central time
- **[3. Applying it](#3-applying-it)**: new and existing properties
  - [3.1 A new property](#31-a-new-property): meet it from the start
  - [3.2 An existing property](#32-an-existing-property): close gaps in order
  - [3.3 Kizzy Harness today](#33-kizzy-builder-today): state at writing

## 1. How the standard works

### 1.1 Scope

Every website and app of TJ's, from 2026-11-29. Only TJ adds, removes or changes a requirement. A proposal for a new one is put to TJ in one line and waits for an answer.

### 1.2 Running the check

```bash
kizzy-standard                 # the project in this folder
kizzy-standard ~/Projects/site # another folder
```

Each line reads `meets` or `MISSING`. Exit code 0 means every automatic line is met, 1 means at least one is missing. Cost: none; it reads files and Git only.

### 1.3 What is automatic and what is by hand

| Requirement | Checked by `kizzy-standard` | What the tool looks for | By hand |
|---|---|---|---|
| 2.1 Git | yes | Git lists files | remote is private |
| 2.2 Manual | partly | a heading containing "index" or "contents" in `docs/KIZZY_OWNERS_MANUAL.md`, `docs/OWNERS_MANUAL.md` or `README.md` | links work, content complete |
| 2.3 Handoff | partly | the word "lessons" in `beryl-vanity/HANDOFF.md`, `docs/HANDOFF.md` or `HANDOFF.md` | "Pick up here" current |
| 2.4 Version | yes | `VERSION` and `docs/CHANGELOG.md` or `CHANGELOG.md` | |
| 2.5 Tests | partly | a `tools/tests`, `tests` or `test` folder exists | they pass |
| 2.6 Specs | no | | yes |
| 2.7 Secrets | yes | tracked key or private file names, key-shaped strings (files with "test" in the name skipped) | history, other kinds of secret |
| 2.8 Server costs | no | | yes |
| 2.9 Time stamps | no | | yes |

Where the tool accepts several paths, use the first one named: the builder and `kizzy-docs` read only those.

### 1.4 The report

Date and Central time; property; one line per requirement: meets, MISSING, or not applicable with the reason; what was run; what was not checked. No scores, no advice nobody asked for.

## 2. Requirements

### 2.1 Git

**Required:** the property is a Git repository with a private remote; deletions are committed; `main` is kept current.
**Check:** `git status`, `git remote -v`.
**Fix:** `git init`, add `.gitignore` before the first commit, add the remote. Push only on TJ's order.

### 2.2 Indexed owner's manual

**Required:** `docs/KIZZY_OWNERS_MANUAL.md` with a title and revision stamp, how to use it, a numbered index with working links, and for each feature: what, when, exact steps, expected result, cost, troubleshooting. The first 160 lines orient a builder. No feature without an entry.
**Check:** open it, click the index, compare with the pages and tools that exist.
**Fix:** write the missing sections; mark unproven ones "not yet tested".

### 2.3 Handoff with lessons

**Required:** `beryl-vanity/HANDOFF.md` with "Pick up here" within its first 70 lines, and a lessons chapter giving symptom, cause, fix and how to avoid.
**Check:** a builder who reads only the top can start the next task.
**Fix:** rewrite "Pick up here" after each piece of work; add a lesson for every fault that took more than one attempt.

### 2.4 VERSION and change log

**Required:** `VERSION` (like 1.0.0) and `docs/CHANGELOG.md`, newest first.
**Check:** both exist and the latest entry matches the latest work.
**Fix:** `kizzy-version`, or `kizzy-version --install` to make it automatic.

### 2.5 Tests that pass

**Required:** tests for the property's behaviour; all pass before work is called done; tests never spend money or rent servers (use fakes, and name the engine so nothing falls to a paid route).
**Check:**
```bash
for t in tools/tests/*.test.mjs; do node "$t" || echo "FAILED $t"; done
```
**Fix:** fix the code or the test, and record why. Anything tried only against a fake is marked so.

### 2.6 Spec files for new features

**Required:** each new feature has `.kizzy/specs/<name>/requirements.md`, `design.md` and `tasks.md`; tasks are ticked only after a passing check. Features built before 2026-11-29 do not need one.
**Check:** `kizzy-spec status`.
**Fix:** `kizzy-spec new|design|tasks <name>`. Make sure `.kizzy/specs` is not ignored by Git.

### 2.7 No secrets in Git

**Required:** no keys, tokens, `.env`, provider or settings files, private memory, chats or voice samples tracked.
**Check:** `kizzy-standard`; `git ls-files` for private folders.
**Fix:** remove from tracking, add to `.gitignore`, and have TJ replace any key that was ever committed (history keeps it).

### 2.8 Cost controls for rented servers

**Required** for any code that rents a server:
1. The price is shown and a confirm given before creation.
2. One server per kind, tagged; a leftover is detected.
3. Stop destroys, and destruction is confirmed with the provider.
4. Idle limit, session limit and setup limit; an hourly cap TJ set.
5. Finished files copied home and checked before destroy.
6. Its tag is in the destroy-all (`server/bye.mjs`).
7. Leftover snapshots and volumes are reported.
8. Minutes used are recorded.

**Check:** the code and its fake-provider test; after real use, the provider console.
**Known limit:** the watchdog runs on the laptop; if it sleeps, billing continues.

### 2.9 Time-stamped entries

**Required:** every handoff, manual change, log and change-log entry starts with date and US Central time.
**Check:** read the newest entries.
**Command:** `TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z'`.

## 3. Applying it

### 3.1 A new property

Follow chapter 6 of the Framework, then run `kizzy-standard`.

### 3.2 An existing property

Order: 2.7 secrets, 2.8 server costs, 2.1 Git, 2.3 handoff, 2.2 manual, 2.5 tests, 2.4 version, then 2.9 and 2.6 for new work.

### 3.3 Kizzy Harness today

2026-11-29 06:46 CST: manual and handoff rewritten to this standard; the 29 test files present at 06:38 passed; `VERSION` and `docs/CHANGELOG.md` did not exist yet (kizzy-version had not run here); `.kizzy/specs` did not exist. Server cost controls exist in code; several server types have never been booted. Running `node tools/kizzy-standard.mjs .` at 06:45 CST showed two MISSING lines: VERSION and change log, and tracked key or private file. The second is a false match: `kizzy-standard` reports a tracked key for `docs/VOICE_UPGRADE_PLAN.md` line 16: it is a web address that happens to contain `sk-` inside a word, not a key (the tool drops the word-boundary mark when it searches).
