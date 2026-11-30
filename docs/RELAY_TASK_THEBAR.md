# Relay task: take THE BAR from stand-ins to real tests
Written 2026-11-29 20:35 CST by Claude for DeepSeek. TJ asked for this. Claude returns at 11:00 PM CST.

## Read first
`docs/KIZZY_SEVEN.md` (the nine-section template, "Kizzy Nine"), `server/seven.mjs`, `server/thebar.mjs`,
`server/mastergen.mjs`, `server/director.mjs`. Kizzy is already running at http://127.0.0.1:8099 with real DeepSeek
and Jev keys. You cannot and must not read keys; call the local API.

## Rules
- Do not rent, start or wake any server or GPU. Leave GitHub untouched. Publish nothing. Erase nothing. Do not restart Kizzy.
- Nothing points at Hugging Face. Never write the two-letter word for artificial intelligence.
- Never print or read keys, chats, data/ or settings. Programs may use them through the local API or Kizzy's own modules.
- Say something works only when a run shows it. Date and Central time on every doc entry.

## Permissions: already in place (checked 2026-11-29 20:36 CST by Claude)
| Item | State |
|---|---|
| Shell and file writing in Kizzy | on |
| DeepSeek key (Vultr Inference, free tier) | saved and working |
| Jev key | saved; no real verdict seen yet |
| Kizzy server at 127.0.0.1:8099 | running with THE BAR loaded |
| curl, jq, ffmpeg | installed |
| Return to Claude | kizzy-back timer set for 11:00 PM |

Nothing else needs TJ for steps 1 to 6. Do not ask for permissions again.

**Your guard rails.** Commands that touch the GPU routes, Vultr, keys or settings come back `NOT RUN`. That is on
purpose: do not look for another way round. Put the command in your answer for TJ and carry on with the next step.

## Our GPU (facts for the script and the report; you cannot query or start it)
- Highclere server: Vultr A100 80 GB, $2.397 an hour, billed by the full hour from the moment it starts.
- State at 20:36 CST: off, nothing spent. It shuts itself off after 15 quiet minutes; 4 hours at most.
- TJ approved rentals for testing on 2026-11-29, with a price confirm at every start. Only TJ starts it, from Kizzy's
  page, and only after the prompt scores look good. First setup includes a large model download.
- It is not needed for steps 1 to 4. Real renders and Jev frame checks (`--render`) wait for TJ.

## How you work within your limits
- A command is cut off after 3 minutes: start long runs with `nohup ... > docs/tests/<name>.log 2>&1 &` and poll.
- You have 60 steps per run. Write short helper scripts instead of one step per item. After each piece of work,
  update docs/tests/PROGRESS.md (done, next). Read PROGRESS.md first: another run of you may have started the work.
- When everything under "Done means" is true, create the file docs/tests/DONE.
- The running server will not see your server changes until TJ restarts it. For step 4, score from a script
  (tools/bar-score.mjs) that imports theBar() and director() from server/ directly, with a writer that returns the
  saved prompt. See how server/server.mjs wires /api/thebar.

## Local API (curl, no extra headers)
- GET  /api/thebar               suite (items i01-i10, v01-v10), rubric, settings, lenses, last run
- POST /api/thebar/run           {"only":["i01"],"lens":"cooke_s4"}  streams one JSON line per case, then {"done":...}
- POST /api/mastergen            {"request":"...","mode":"task","kind":"people","target":"image"}
- POST /api/director/confirm     {"prompt":"...","frame":"data:image/png;base64,..."}  Jev on a prompt or a frame
- POST /api/kv/run               renders (needs TJ's own Highclere server already ready)

## Known lead on the first real failure (20:38 CST, not yet proven)
"The writer did not return a prompt" on a lens run. Likely cause, from Claude's own code: server/mastergen.mjs asks for
the whole Kizzy Nine text inside a JSON string, and its `field: "value"` quotes and line breaks can leave the JSON
invalid. Check the raw reply first. A sturdy fix is to have the writer return the sections as JSON objects and build
the text with sevenText() from server/seven.mjs.

## Work, in order
1. **Smoke test:** run item i01 with lens cooke_s4. Save the raw lines to docs/tests/bar-smoke.ndjson. If anything
   errors, find the cause in the code, fix it with a test in tools/tests/, and note that Kizzy needs a restart.
   If a server fix is needed, make it and test it, then carry on from a script (which loads the
   fixed modules fresh) without waiting for a restart.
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
