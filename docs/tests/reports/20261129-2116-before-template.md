# THE BAR · 11/29/2026, 09:15 PM CST

`bash tools/bar-run.sh --items all --rounds 3  (stopped after round 2 on TJ's word: build the real template first)`

Saved prompts scored. 2 rounds, 20 items.

| item | round | DeepSeek mean | Jev pass | director_fidelity | prima_donna | lens_seen | result | change | fix |
|---|---|---|---|---|---|---|---|---|---|
| i01 | 1 | 8.6 | no | 48 | yes | — | FAIL | -0.4 | Remove the banned terms 'CGI' and 'perfectly' from NEGATIVE, rephrasing them as non-banned equivalents such as 'synthetic illustration look' and 'unnaturally symmetrical'. (Jev: light, camera, banned_words) |
| i02 | 1 | 8.7 | no | 41 | yes | — | FAIL | — | Remove the banned term 'CGI' from the NEGATIVE section and query block; replace it with a non-banned phrasing such as 'synthetic imagery' so the banned-word check passes. (Jev: light, camera, colorist, life, banned_words |
| i03 | 1 | 8.4 | no | 54 | yes | — | FAIL | — | Remove the banned word 'perfect' from the NEGATIVE query block: change 'studio-perfect' to 'artificial studio light'. (Jev: camera, colorist, life) |
| i04 | 1 | 7.8 | no | 31 | yes | — | FAIL | — | Remove the banned word 'perfect' from NEGATIVE (delete 'no perfect rim' and keep 'no unbroken rim') to clear the banned-word check. (Jev: framing, light, camera, colorist, texture, life) |
| i05 | 1 | 9.1 | no | 31 | yes | — | FAIL | — | Replace 'Photoreal commercial product still' in OUTPUT with 'Commercial product still' to remove the near-banned 'Photoreal' term and secure the banned-word check. (Jev: framing, light, camera, colorist, texture, life, b |
| i06 | 1 | 9.1 | no | 34 | yes | — | FAIL | — | Remove the added bicycle and ROYAL sign so the prompt stays strictly to the requested New Orleans street, thick impasto, and gas lamps without extra narrative props. (Jev: framing, light, camera, colorist, texture, life) |
| i07 | 1 | 8.9 | no | 45 | yes | — | FAIL | — | Add a white bounce card as the 4:1 fill so the single raking tungsten lamp plan is physically consistent. (Jev: framing, light, camera, colorist, texture, life) |
| i08 | 1 | 8.6 | no | 28 | yes | — | FAIL | — | Remove the banned word 'CGI' from NEGATIVE (including 'no CGI') and replace it with 'synthetic illustration' so the banned-words check passes. (Jev: framing, light, camera, colorist, life, banned_words) |
| i09 | 1 | 8.2 | no | 34 | yes | — | FAIL | — | Remove the banned word 'render' from PRIMA_DONNA's must_read_as (e.g., 'not a synthetic 3D model') so the banned-word check passes. (Jev: framing, light, camera, colorist, texture, life) |
| i10 | 1 | 8.2 | no | 50 | yes | — | FAIL | — | Remove the banned word 'CGI' from the NEGATIVE section and its query block; replace it with a non-banned descriptor such as 'synthetic illustration'. (Jev: camera, colorist, life, banned_words) |
| v01 | 1 | 8.2 | no | 60 | yes | — | FAIL | — | Remove the banned terms from NEGATIVE: replace 'no CGI look' with 'no synthetic look' and 'symmetry-perfect face' with 'symmetrical face'. (Jev: colorist) |
| v02 | 1 | 8.6 | no | 52 | yes | — | FAIL | — | Remove the banned terms from NEGATIVE — replace 'CGI sheen' with 'computer-generated sheen' and 'symmetry-perfect face' with 'overly symmetrical face' — so the banned-words check passes. (Jev: camera, banned_words) |
| v03 | 1 | 9.3 | no | 48 | yes | — | FAIL | — | Cut the prompt to the 180-word limit by removing duplicated query-block fields while preserving the 10 s dolly timing and strip-light sweep. (Jev: framing, light, camera, colorist, texture, life) |
| v04 | 1 | 8.2 | no | 30 | yes | — | FAIL | — | Replace the key light's '45 degrees elevation' with '3–5 degrees above the treeline' so the hard sunrise is physically low and matches the stated time of day. (Jev: light, camera, colorist, banned_words) |
| v05 | 1 | 9.1 | no | 41 | yes | — | FAIL | — | In PHYSICS, replace the ambiguous 'flicks at 0.62' with an explicit time and coordinate, e.g. 'tail flick at 5 s / x=0.62', so the 10-second motion timing is unambiguous. (Jev: light, camera, colorist, texture, life) |
| v06 | 1 | 9 | no | 53 | yes | — | FAIL | — | Replace 'continuous AF on the eyes' with a manual focus pull to the eyes, keeping the feet inside the depth of field; the Alexa 35 and Cooke S4/i are manual-focus cinema tools, so the current focus instruction is technic |
| v07 | 1 | 8.3 | no | 52 | yes | — | FAIL | — | Remove the banned term 'CGI' from PRIMA_DONNA and NEGATIVE; replace it with 'no synthetic liquid' so the banned-word check passes. (Jev: framing, light, camera, colorist, texture, life, banned_words) |
| v08 | 1 | 8.8 | no | 52 | yes | — | FAIL | — | Remove the banned word 'perfect' from NEGATIVE (e.g. change 'symmetry-perfect mask' to 'over-symmetrical mask') to clear the banned-word check. (Jev: camera) |
| v09 | 1 | 9 | no | 35 | yes | — | FAIL | — | Replace the 50 mm at f/5.6 with a 35 mm macro at f/11 so the stated deep-focus wide shot of a 0.6 m miniature is physically plausible. (Jev: framing, light, camera, colorist, texture, life) |
| v10 | 1 | 8.3 | no | 44 | yes | — | FAIL | — | Remove the banned terms from NEGATIVE ('CGI look', 'symmetry-perfect') and replace them with 'synthetic look' and 'over-symmetrical face'. (Jev: light, camera, colorist, texture, banned_words) |
| i01 | 2 | 9 | yes | 72 | yes | — | PASS | +0 | Change subject distance from 0.9 m to about 1.5 m so the 85 mm head-and-shoulders framing and collar knit detail are physically consistent at T2.5. (Jev: ) |
| i02 | 2 | 8.7 | no | 45 | yes | — | FAIL | — | Remove 'CGI' from NEGATIVE and its query block; banned words must not appear even as exclusions. (Jev: light, camera, colorist, life, banned_words) |
| i03 | 2 | 8.7 | no | 65 | yes | — | FAIL | — | Remove the banned terms 'CGI' and 'render' from NEGATIVE and its query block, replacing them with a non-banned phrase like 'synthetic 3D look'. (Jev: banned_words) |
| i04 | 2 | 9.7 | no | 55 | yes | — | FAIL | — | Remove the unrequested linen napkin edge and dust motes so the frame stays strictly on the cup and walnut table; this tightens intent without weakening the product read. (Jev: framing, light, camera, texture, life) |
| i05 | 2 | 9.2 | no | 62 | yes | — | FAIL | — | Remove the unrequested 'dive watch/water resistance' framing and keep the star as a generic luxury watch; that tightens intent without losing any requested detail. (Jev: framing, colorist, texture, life) |
| i06 | 2 | 9 | no | 50 | yes | — | FAIL | — | Make the near gas lamp the single PRIMA_DONNA and give its exact frame coordinates in PHYSICS; keep the street as the setting. (Jev: framing, light, camera, colorist, texture, life) |
| i07 | 2 | 8.9 | no | 57 | yes | — | FAIL | — | Remove the invented venue/date line and keep the poster copy to 'JAZZ NIGHT' plus a neutral date, so the prompt adds no unrequested content. (Jev: light, camera, colorist, texture, life) |
| i08 | 2 | 9.2 | no | 65 | yes | — | FAIL | — | In PHYSICS, give the suspended flour cloud a precise frame position and size (e.g., x 0.55–0.85, y 0.15–0.45) so the requested 'flour in the air' is placed on the canvas, not only named. (Jev: life) |
| i09 | 2 | 9.1 | no | 61 | yes | — | FAIL | — | Add a concrete shadow length and angle (e.g., 'shadow runs 2.5 shoe-lengths to lower right at 35 degrees') so the requested long shadow is numerically specified rather than only described as 'long raking.' (Jev: framing, |
| i10 | 2 | 9 | yes | 72 | yes | — | PASS | — | Replace vague descriptors like 'lean, unremarkable, real' with concrete physical details (e.g., build, jawline, posture) to tighten specificity without changing the scene. (Jev: ) |
| v01 | 2 | — | — | — | — | — | FAIL | — | the judge did not return scores |
| v02 | 2 | 9.1 | no | 66 | yes | — | FAIL | — | Change the 75 mm lens to a wider 40–50 mm (or move the camera back) so the stated medium close-up two-shot at 1.1 m is physically possible; this raises camera and physics consistency most. (Jev: ) |
| v03 | 2 | 8.8 | no | 68 | yes | — | FAIL | — | Make the PHYSICS frame_box match the stated 44% frame height (e.g., y 0.28–0.72) so the star's placement is internally consistent. (Jev: framing, colorist, texture, life) |
| v04 | 2 | 8.9 | no | 48 | yes | — | FAIL | — | Change SETTING's impossible phrase 'The sun sits 3–5 degrees above the treeline, 2.4 m from camera' to 'The subjects stand 2.4 m from camera; the sun sits 3–5 degrees above the treeline.' (Jev: light) |
| v05 | 2 | 8.4 | no | 73 | yes | — | FAIL | — | Remove the banned word "CGI" from NEGATIVE and replace it with a non-banned equivalent such as "no plastic sheen" so the banned-word check passes. (Jev: colorist, texture, life, banned_words) |
| v06 | 2 | 8.3 | no | 76 | yes | — | FAIL | — | Remove the word 'CGI' from NEGATIVE (replace 'no CGI dust' with 'no synthetic dust') so the banned-word check passes. (Jev: banned_words) |
| v07 | 2 | 8.4 | no | 65 | yes | — | FAIL | — | Add explicit high-speed slow-motion capture (e.g. 120 fps conformed to 24 fps) so the pour actually reads as slow motion. (Jev: framing, camera, colorist, texture, life) |
| v08 | 2 | 8.8 | no | 68 | yes | — | FAIL | — | Replace 'no synthetic rendered look' in NEGATIVE with 'no synthetic look' to remove the banned term 'render/rendered'. (Jev: light) |
| v09 | 2 | 8.8 | no | 61 | yes | — | FAIL | — | Remove the banned token “CGI” from PRIMA_DONNA.must_read_as and NEGATIVE.other (use “not synthetic” / “no plastic sheen”); this is the only clear rule break. (Jev: framing, camera, colorist, texture, life, banned_words) |
| v10 | 2 | 8.8 | no | 63 | yes | — | FAIL | — | Correct the sodium key light: motivate it as the overhead sodium lamp and set white balance/grade to sodium's ~2200K amber, not 3200K, while keeping the 3:1 ratio with cool spill. (Jev: light) |

**2 of 20 pass · mean 8.4 · whole-run change -0.2 against the last run of the same size.**

Free checks: `node tools/bar-lint.mjs` · prompts: `docs/tests/prompts/<item>.txt` (history kept beside them).
