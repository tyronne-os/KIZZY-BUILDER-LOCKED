---
wo: 2
station: spec
agent: kizzy-webperf-agent
budget: full Lighthouse sweep under 5 minutes; load test under 60 s
---
# WO-2 Web Performance Testing and Kizzy Design

## Goal
Every page is measured the same way every time with Lighthouse, budgets fail anything slow, the API is proven under
load, and the main workspace gets the Kizzy Design pass it was promised.

## Read in full first
MASTER.md, this work order, .kizzy/DESIGN.md, web/index.html, web/kizzy-nav.js, web/kizzy-components.css.

## Build
- `tools/webperf.mjs`: runs Lighthouse (npm packages lighthouse and chrome-launcher; Chromium from the local
  Playwright cache) against http://127.0.0.1:8099 for index.html, on-site.html, classroom.html, kizzy-edu.html,
  shelf.html, dr-jekyll.html, krewe.html. Writes `data/webperf/<YYYY-MM-DD_HHMM>.json` and `report.md` with
  performance, accessibility and best-practices scores, LCP, CLS and TBT per page.
  `--json` prints the latest result; `--budget` exits 1 if any page misses a budget.
- `GET /api/webperf/latest` and a Web Performance panel on web/on-site.html showing each page's scores.
- `tools/loadtest.mjs`: 200 concurrent requests split across /api/ashley/status, /on-site.html and /kizzy-nav.js;
  prints p50, p95, p99 and error counts; exits 1 on p95 over 300 ms or any 5xx.
- Kizzy Design D4 on web/index.html: Outfit for display type, Kizzi avatar (the existing SVG art, not new art) in the
  workspace header, taste-design pass per .kizzy/DESIGN.md.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO2.1 | webperf.mjs writes a dated report with scores and vitals for all seven pages | C5 | build | `node tools/tests/webperf.test.mjs` |
| WO2.2 | Every page meets the budgets | C6 | perf | `node tools/webperf.mjs --budget` |
| WO2.3 | Load test passes at 200 concurrent | C7 | perf | `node tools/loadtest.mjs --concurrency 200` |
| WO2.4 | On-Site shows the Web Performance panel from /api/webperf/latest | C5 | test | `node tools/tests/onsite-webperf.test.mjs` |
| WO2.5 | index.html uses Outfit and shows the Kizzi avatar in the header | C8 | review | `node tools/tests/design-d4.test.mjs` |
| WO2.6 | DESIGN.md: valid front matter and six prose sections | C13 | review | `node tools/designcheck.mjs 1` |
| WO2.7 | DESIGN.md: every color role present as a 6-digit hex (tertiary is missing today) | C13 | test | `node tools/designcheck.mjs 2` |
| WO2.8 | Kizzy Edu renders a shelf of books | C14 | test | `node tools/designcheck.mjs 3` |
| WO2.9 | Covers show family, size, publisher and field | C14 | review | `node tools/designcheck.mjs 4` |
| WO2.10 | kizzy-components.css exports the eight component classes | C14 | review | `node tools/designcheck.mjs 5` |
| WO2.11 | Design files and index.html pass the house rules | C15 | security | `node tools/designcheck.mjs 6` |

Design checks are `tools/designcheck.mjs` (already written, already run: WO2.7 fails on the missing `tertiary` role, the rest pass).
Source for the design deliverables: `.kizzy/projects/kizzy-design/inbox/WO-1.design.claude+google.*.md`.

## Done
Every check passes under `mzpi check harness-catchup 2`.
