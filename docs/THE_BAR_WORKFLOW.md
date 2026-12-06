# Kizzy Highclere crew and THE BAR, v2

Written 2026-11-30 20:06 CST. Replaces the four-member crew (Director, Stylist, Camera, Jev).

## The crew, in order

```
                 ┌──────────── INTAKE (the drive-thru) ────────────┐
 request ──►     │  🎨 ART DIRECTOR  ──brief──►  ✨ STYLIST  ──look── │ ──► work order
 + photo         │        └──── one shared reference library ────┘  │
                 └──────────────────────────────────────────────────┘
 work order ──► 🎬 DIRECTOR (Kizzy Nine) ──► THE BAR gates + ⚖️ JEV ──► render ──► 📷 CAMERA + ⚖️ JEV on the frame
                        ▲                         │
                        └── one revision round ◄──┘  (intake stands, Director rewrites with the fix)
```

| Seat | Job | Model (own) | Fallbacks, in order (from the evaluation) |
|---|---|---|---|
| 🎨 Art Director | Reads the request and the photo. Names the star and its purpose, what must survive (must-keep), what would break it (must-not), what the photo shows and whether it is usable, which references apply. Decides every open choice herself. | Qwen 3.8 27B, Vultr | Nano Omni 30B (9/10, 6 s) → Kimi K3.1 Pro (10/10, 70 s) → VL 120B |
| ✨ Stylist | Paired with the Art Director at intake. Sets wardrobe, palette, texture, skin, set, atmosphere, light mood, and 4 to 8 must-include phrases. No camera settings. | DeepSeek Flash, Vultr | Lightning 30B (7/7, 3 s) → Bolt (6/7) |
| 🎬 Director | Writes the Kizzy Nine from the work order and the Highclere standard. | DeepSeek Flash, Vultr | Ultra 550B (7/7, Jev 8/8, fidelity 88, 36 s) → Kimi K3.1 Pro (7/7, 98 s) |
| 📷 Camera | Reads a rendered frame against its prompt. Renders only, never the input photo. | NVIDIA VL 120B | none |
| ⚖️ Jev | Governance: 8 standard items, the star, DIRECTOR fidelity, lens. | TypeSafe System One | none |

The browser does a free pre-pass on the photo before intake (exposure read and correction, downscale to 1600 px) and tells the Art Director what it did.

**What changed from v1**
- The Stylist used to rewrite the finished prompt. That pass could change technical specs, and when DeepSeek was down it passed the prompt through untouched while the panel showed green. She now works at the front, and her look is checked in the prompt.
- The reference photo used to be sent to Camera and Jev as if it were the render. It now goes to the Art Director only.
- Every seat records the model that actually answered. A fallback shows orange in the crew panel and is named in gate G5.

## Shared reference library (collab RAG)

`server/refs.mjs`. One library, read by both intake seats: lens recipes (`web/kv-lens-recipes.json`), the lens inventory (`web/kv-lens-inventory.json`), the lens context lake (`docs/training/lake/`), and the sections of `beryl-vanity/director/STANDARD.md`. 26 entries today. Plain word-overlap ranking on this computer, no outside service. Both seats cite reference ids, and the Director receives only the cited ones.

## THE BAR: what is mandatory

A prompt passes only when **every** gate passes. A high judge average never buys back a failed gate. Code: `server/bar-gates.mjs`. Tests: `tools/tests/bar-gates.test.mjs`.

| Gate | Passes when |
|---|---|
| G1 Intake | The brief names the star and its purpose; a photo, if given, is usable; nothing makes the shot impossible. |
| G2 Work order | Every must-keep is in the prompt; no must-not is; at least 60% of the Stylist's must-include phrases are carried. |
| G3 Structure | All nine Kizzy Nine sections, each with its query block. |
| G4 Banned | None of: photorealistic, 8K, hyper-detailed, masterpiece, perfect, flawless, beautiful, CGI, render (the NEGATIVE section is exempt). |
| G5 Crew | Every seat got an answer from a real model. A fallback passes but is named. |
| G6 Jev | All 8 standard items, the star featured, DIRECTOR fidelity 70 or more. |

THE BAR suite (`server/thebar.mjs`) is now **bar-v2**: each of the 20 cases runs intake first, the writer gets the work order, and the gates apply on top of the DeepSeek judge and Jev. bar-v1 scores are not comparable with bar-v2.

## Routes

- `POST /api/director/intake` · `{ request, image, photoNote }` → brief, look, refs, crew log
- `POST /api/director/compose` · `{ request, image, photoNote, intake?, fix? }` → prompt, brief, look, refs, crew log (runs intake unless given)
- `POST /api/director/confirm` · `{ prompt, frame?, run? }` → pass, gates, Jev items, fix

With `Accept: text/event-stream`, crew events stream with the model that answered; an error mid-stream arrives as a final `{ ok: false }` event.

## Model evaluation

`node tools/crew-eval.mjs` runs every candidate in every seat on the same shot and writes `docs/CREW_EVAL_<date>.md`. See that file for the full ranking. First run, 2026-11-30 19:58 CST: 22 candidates. Gemma 3 and Cosmos are listed on NVIDIA but answer 404. Mistral Large 4 and Step 5 spend their whole answer on thinking and return nothing usable, and GLM 5.3 Flash timed out at 180 s. Second run 2026-11-30 20:45 CST, after the Vultr key was recreated and thinking turned off (`reasoning_effort: 'none'`): Qwen 3.8 27B scored 10/10 as Art Director (7 s); DeepSeek Flash 7/7 as Stylist (3 s) and 6/7 as Director (6 s). Every Director model missed one Jev item, the camera rule.

## Open items for TJ

- **Jev still fails the camera item** on some shots (63% sure on the portrait) even with the rule matched to STANDARD.md. Upgrade 1 is the fix.
- **qwen-image-2.1** (Vultr) can repair a bad photo before intake. Not wired: the price per image is not confirmed.
- `tools/tests/kvpipeline.test.mjs` had 5 failures before this work; unchanged by it.

## Next upgrades, ranked (2026-11-30 20:15 CST)

Each one came from something seen while building or testing v2.

1. **One source of truth for the standard.** Jev's rules live in `server/director.mjs` and the standard lives in `STANDARD.md`. They disagreed on cameras, so every medium-format still failed Jev. Generate Jev's rules from `STANDARD.md`, and add a test that fails when the two drift.
2. **Key health check at startup.** A one-token ping per provider, plus a red banner in Kizzy when a key is rejected. The Vultr 401 hid behind fallbacks until today.
3. **Self-tuning roster.** `tools/crew-eval.mjs` already writes `data/crew-eval-last.json`. Let the director seat the top-ranked model per role from that file, and rerun the evaluation weekly.
4. **Semantic references.** Swap word overlap for embeddings (qwen3-embedding-4b on Vultr, or NVIDIA's embed models). Index every prompt that passed THE BAR as a new reference, so the crew learns from its own passes.
5. **Prose is mandatory in the Kizzy Nine.** The Director often writes `PRIMA_DONNA:` with an empty line and only the query. The format says prose, then query. Make G3 require both.
6. **Likeness gate (G7).** When a photo is given, the Art Director writes an identity description. After render, Camera compares the face to the reference, and a mismatch fails. This guards identity across a series (Lane 5).
7. **Closed render loop.** Camera's "one fix" after a render goes back to the Director for a re-render prompt, judged by the gates on the frame. It's the same revision round as the prompt, one step later.
8. **Run ledger for the benchmark story.** Write every run's crew log, gates, model, latency and pass to `data/crew-runs.jsonl`, with a page showing pass rate per seat and per model over time. That's the evidence for launch claims.
9. **Golden set in every commit.** Freeze today's 20 bar-v2 work orders and saved prompts as fixtures, and run the gates on them in the tests (no model cost). Any change that drops a gate fails before it ships.
10. **Photo repair seat.** When the Art Director marks a photo unusable, send it to qwen-image-2.1 once, then re-read it. This waits on a price per image from Vultr.
11. **Faster intake.** Start the Stylist on the request and references while the Art Director reads the photo, then reconcile. Cache intake by request and photo hash, so a revision costs one call.
12. **Revision rounds inside THE BAR.** The page now revises once. Do the same in the 20-case suite, and record first-pass and after-revision scores separately, so you can see how much the revision round adds.

## Done 2026-11-30 21:35 CST
- Upgrade 1: Jev's rules are read from `beryl-vanity/director/STANDARD.md` (`standardRules()`); a missing invariant stops the load.
- Upgrade 2: `GET /api/director/health` pings each provider; a rejected key shows a banner on every page with the menu.
- Upgrade 5: G3 requires prose in every section (NEGATIVE exempt). The Director is told the banned words.
- Upgrade 8 (first half): every confirm is logged to `data/crew-runs.jsonl` (models, gates, pass; no prompt text).
- First live run in the page with all six gates passing.
