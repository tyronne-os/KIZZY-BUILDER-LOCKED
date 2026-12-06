# THE BAR · progress
Updated 2026-11-29 21:10 CST by KIZZY-SEEK, working `docs/RELAY_TASK_THEBAR.md`.

## Done, with the evidence
- **Step 1, smoke.** `docs/tests/bar-smoke.ndjson` holds one real run of i01 with the `cooke_s4` recipe:
  DeepSeek mean 9.0, Jev `pass:false`, `director_fidelity` 68, `lens_seen:true`. The case fails because Jev is
  below 70 and its items did not all pass. That is a real verdict from both officials, not a stand-in.
- **The first failure, fixed.** The writer's reply is cut off when reasoning eats the answer budget, and the relay's
  first `salvage` accepted the partial text (a 639-character prompt that stopped at SETTING). `server/mastergen.mjs`
  now keeps a reply only when all nine sections and their query blocks are present, asks once more otherwise, raises
  the budget to 9000, normalises the saved text (`normalizeNine`), and gives the writer the exact query keys.
  Tests: `tools/tests/mastergen.test.mjs` (7 pass, including the cut-off case).
- **Step 3, saved prompts.** `server/thebar.mjs` has `savedPrompt`, `PROMPTS_DIR` and `run({saved:true})`; it passes
  the case id to the writer and records `saved` in the run. `server/server.mjs` serves `GET /api/mastergen/saved?id=`
  and lists saved items in `GET /api/mastergen`; `GET /api/thebar` lists saved ids; `POST /api/thebar/run` accepts
  `saved:true`. `web/kizzy-gen.js` has a saved-prompts picker in the generator and a "saved prompts" box in THE BAR.
  Tests: `tools/tests/thebar.test.mjs` (11 pass, saved/missing/writer-not-called).
- **Step 4 tool, free checks.** `tools/bar-lint.mjs` parses a saved prompt and faults what the judge faults (missing
  section or field, medium, seconds, frame box, padding, banned words). Tests: `tools/tests/barlint.test.mjs` (10 pass).
- **Step 5 tool, the runner.** `tools/bar-score.mjs` scores from the modules (no restart needed), `tools/bar-prompts.mjs`
  drafts/fixes/history, `tools/bar-report.mjs` writes the dated table, `tools/bar-render.mjs` renders one at a time
  behind the ready check, the price and a typed YES, `tools/bar-run.sh` ties them together. `bash -n` passes and the
  stand-in test `tools/tests/bar-run.test.mjs` passes 8 checks (clip plus three judged frames in the report, refusal
  when not ready, refusal without YES, no start/stop calls).
- **Guard rails.** `server/providers.mjs` passes `reasoning_effort` only when a caller asks for it; the writer does not,
  the judge does. Nothing points at Hugging Face; no server or GPU was started; no keys, chats or `data/` read.

## In progress
- Step 2: all 20 saved prompts exist (`docs/tests/prompts/`). The first drafts were 1.2 to 6.8 KB; `--fix` is rewriting
  the ones with free-check faults (about half done). Every rewrite is kept in `docs/tests/prompts/history/`.

## Next
1. Finish `--fix`, then `node tools/bar-lint.mjs --strict`.
2. Score all 20 (`bash tools/bar-run.sh --items all --rounds 3`), report in `docs/tests/reports/`.
3. Handoff in `beryl-vanity/HANDOFF.md` and `docs/KIZZY_OWNERS_MANUAL.md`, then `docs/tests/DONE`.

## Things TJ should know
- `kizzy-thebar.service` (the relay loop) was stopped at 20:52 CST: it and this session were writing the same prompt
  files at the same time. Start it again with `systemctl --user start kizzy-thebar` if the relay is wanted.
- Kizzy's running server still has the old modules; nothing here needs a restart to score (the scripts load
  `server/` fresh), but the new route and the generator picker appear only after TJ's next `bash tools/kizzy-go.sh`.
