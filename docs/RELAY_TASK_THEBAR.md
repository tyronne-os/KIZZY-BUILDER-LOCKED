# Relay task: take THE BAR from stand-ins to real tests
Written 2026-11-29 20:35 CST by Claude for DeepSeek. TJ asked for this. Claude returns at 11:00 PM CST.

## Read first
`docs/KIZZY_SEVEN.md` (the nine-section template, "Kizzy Nine"), `server/seven.mjs`, `server/thebar.mjs`,
`server/mastergen.mjs`, `server/director.mjs`. Kizzy is already running at http://127.0.0.1:8099 with real DeepSeek
and Jev keys. You cannot and must not read keys; call the local API.

## Rules
- Do NOT rent, start or wake any server or GPU. Do NOT push, publish or delete. Do not restart Kizzy.
- Nothing points at Hugging Face. Never write the two-letter word for artificial intelligence.
- Never print or read keys, chats, data/neocortex.json or settings.
- Say something works only when a run shows it. Date and Central time on every doc entry.

## Local API (curl, no extra headers)
- GET  /api/thebar               suite (items i01-i10, v01-v10), rubric, settings, lenses, last run
- POST /api/thebar/run           {"only":["i01"],"lens":"cooke_s4"}  streams one JSON line per case, then {"done":...}
- POST /api/mastergen            {"request":"...","mode":"task","kind":"people","target":"image"}
- POST /api/director/confirm     {"prompt":"...","frame":"data:image/png;base64,..."}  Jev on a prompt or a frame
- POST /api/kv/run               renders (needs TJ's own Highclere server already ready)

## Work, in order
1. **Smoke test:** run item i01 with lens cooke_s4. Save the raw lines to docs/tests/bar-smoke.ndjson. If anything
   errors, find the cause in the code, fix it with a test in tools/tests/, and note that Kizzy needs a restart.
   If a server fix is needed, stop the live runs there and report.
2. **Template and prompts:** for every item i01-i10 and v01-v10, write the prompt in Kizzy Nine (PRIMA_DONNA, WHO,
   SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE; each section one or two sentences then its
   `query SECTION { field: "value" }`). Get a first draft from POST /api/mastergen, then improve it yourself.
   Save one file per item: docs/tests/prompts/<item>.txt. Item numbers never change: they are how improvement is tracked.
3. **Into the generator:** make the 20 saved prompts selectable by item number in the prompt generator
   (web/kizzy-gen.js, a GET route in server/server.mjs), and let THE BAR score a saved prompt instead of writing a new
   one (an option in server/thebar.mjs). Add tests.
4. **Collaborate with Jev:** score all 20 saved prompts. For each failure, change the prompt using the judge's "fix"
   and Jev's items, then score again, at most 3 rounds per item. Keep every round.
5. **Script:** tools/bar-run.sh
   - `bash tools/bar-run.sh --items i01,v03 --lens cooke_s4` scores saved prompts and writes a report.
   - Report per run: docs/tests/reports/<YYYYMMDD-HHMM>.md with a table: item, round, DeepSeek mean, Jev pass,
     director_fidelity, prima_donna, lens_seen, result, fix; plus change against the previous run for the same item.
   - `--render` renders asynchronously: queue the items, one render at a time in the background, poll, save the clip
     name per item, take frames with ffmpeg (start, middle, end), send each to /api/director/confirm, add results to
     the report. It must refuse unless GET /api/highclere-gpu says ready is true, print the hourly price, and ask TJ to
     type YES. Never start or stop the server from the script. Use privateRun:true so the saved prompt renders word for
     word. Test `--render` only against a stand-in local server, never the real one.
6. **Handoff:** update beryl-vanity/HANDOFF.md ("Pick up here") and docs/KIZZY_OWNERS_MANUAL.md with what ran, the
   scores, what failed, and what is not verified.

## Done means
Smoke test saved, 20 prompt files, a first scored report from real DeepSeek and Jev, tools/bar-run.sh passing
`bash -n` and a stand-in test, all of tools/tests passing, and the handoff updated.
