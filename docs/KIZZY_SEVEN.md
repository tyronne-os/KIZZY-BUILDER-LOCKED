# KIZZY SEVEN: the Highclere prompt format
2026-11-29 CST. Owner: TJ. Code: `server/seven.mjs`. Map: `web/assets/kizzy-seven-map.svg`.

## Why seven sections
Prose tells the story. Field sections (in braces, like a GraphQL query) give every hard detail its own line, so a
model that skims cannot lose it. DIRECTOR is the answer key: the frame is judged against it.

| # | Section | Form | Holds |
|---|---|---|---|
| 1 | WHO | prose | subject, age, look, wardrobe or material, expression, the one action |
| 2 | SETTING | prose | place, set texture, foreground, background separation, time, weather |
| 3 | REASON | prose | the feeling and story beat; what the viewer notices first |
| 4 | FACTS | fields | hands, eyes, hair, skin, fabric, props, on-screen text, colours, subject count |
| 5 | DIRECTOR | fields | camera, lens, focal_mm, t_stop, focus, shutter, key, fill_ratio, rim, white_balance_k, grade, grain, movement |
| 6 | OUTPUT | fields | ratio, seconds, fps, resolution, seed, audio, asset (2d or 3d_turntable for Kizzy 3D) |
| 7 | NEGATIVE | fields | what must not appear, one per line |

## Example
```
WHO: A welder in her fifties lifts her mask, a tired proud half-smile.
SETTING: A steel workshop at dusk, haze in the air, a vice in the foreground, the bay door glowing behind.
REASON: The last weld of a long job; pride and relief, her eyes first.
FACTS {
  hands: two, leather gloves, left hand on the mask
  sparks: still falling behind her
  skin: sweat at the hairline, visible pores
}
DIRECTOR {
  camera: ARRI Alexa 35
  lens: Cooke S4
  focal_mm: 75
  t_stop: T2.0
  key: bay door light from frame left, 45 degrees
  fill_ratio: 4:1
  grade: 35 mm print emulation, warm skin
  movement: slow push-in
}
OUTPUT {
  ratio: 16:9
  seconds: 10
  asset: 2d
}
NEGATIVE {
  skin: plastic or waxy
  hands: extra fingers
  light: HDR halos
}
```

## How it runs
- Director (DeepSeek, temperature 0) writes the Seven as JSON; `sevenText` turns it into the text above; `sevenGaps` lists anything missing.
- Jev judges in one call: eight yes/no items, `director_fidelity` (score, 5 levels) and `lens_seen` (choice over the lens library).
- THE BAR runs its 20 fixed cases, optionally with a lens recipe from `web/kv-lens-recipes.json` as the answer key.
- Kizzy 3D: `OUTPUT.asset: 3d_turntable` is reserved for TRELLIS.2 once it is wired.

## What is proven
Nothing yet on renders. The format is a hypothesis; THE BAR and Jev's fidelity score on real frames will show whether it beats plain prose. Compare a lens run of THE BAR with the format against one without before treating it as the standard.
