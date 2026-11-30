# KIZZY NINE (was KIZZY SEVEN): the Highclere prompt format
2026-11-29 CST. Owner: TJ. Code: `server/seven.mjs`. Map: `web/assets/kizzy-seven-map.svg`.

## Why seven sections, each ending in a query (revised 2026-11-29)
Each section is one or two plain sentences that tell the story, then ends with a GraphQL-style query: the diffusion
spec for that section, one field per line, so a model that skims cannot drop a detail. The queries connect: the
Director reads WHO.shot_size, WHO.action, SETTING.subject_distance_m, SETTING.light_available, REASON.emphasis,
REASON.feeling, OUTPUT.medium and OUTPUT.seconds to choose the lens and the method (still, motion, 3D turntable, 4D).
DIRECTOR's query is the answer key the frame is judged against.

| # | Section | Query fields |
|---|---|---|
| 1 | WHO | subject, age, look, wardrobe, expression, action, shot_size, subject_count |
| 2 | SETTING | place, time_of_day, weather, foreground, background, light_available, subject_distance_m |
| 3 | REASON | feeling, story_beat, first_look, emphasis |
| 4 | FACTS | hands, eyes, hair, skin, fabric, props, text_on_screen, colours |
| 5 | DIRECTOR | camera, lens, focal_mm, t_stop, focus, shutter, key, fill_ratio, rim, white_balance_k, grade, grain, movement, method, why |
| 6 | OUTPUT | medium (still, motion, 3d_turntable, 4d), ratio, seconds, fps, resolution, seed, audio |
| 7 | NEGATIVE | skin, hands, face, light, text, other |

## Example
```
WHO: A welder in her fifties lifts her mask, a tired proud half-smile.
query WHO {
  age: "fifties"
  action: "lifts her mask"
  shot_size: "close-up"
}

SETTING: A steel workshop at dusk, haze, the bay door glowing behind her.
query SETTING {
  light_available: "bay door, frame left"
  subject_distance_m: "1.5"
}

REASON: The last weld of a long job; pride and relief.
query REASON {
  feeling: "intimate pride"
  emphasis: "her eyes"
}

FACTS: Gloved hands, sparks still falling.
query FACTS {
  hands: "two, leather gloves"
  skin: "sweat at the hairline, visible pores"
}

DIRECTOR: Cooke warmth on a close face, slow push as she looks up.
query DIRECTOR {
  camera: "ARRI Alexa 35"
  lens: "Cooke S4"
  focal_mm: "75"
  t_stop: "T2.0"
  key: "bay door light, 45 degrees"
  fill_ratio: "4:1"
  grade: "35 mm print emulation"
  movement: "slow push-in"
  method: "motion"
  why: "WHO.shot_size close-up and REASON.emphasis eyes"
}

OUTPUT: Ten seconds of motion, widescreen.
query OUTPUT {
  medium: "motion"
  ratio: "16:9"
  seconds: "10"
}

NEGATIVE: Nothing synthetic.
query NEGATIVE {
  skin: "plastic or waxy"
  hands: "extra fingers"
}
```

## Two more sections (TJ, 2026-11-29): PRIMA_DONNA and PHYSICS
Nine sections now, in this order: PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE.
The code keeps the name `seven.mjs`.

- **PRIMA_DONNA** (opera's "first lady"; TJ's "pre-Madonna"): the star of the shot and the purpose of the prompt.
  Query: star, kind (person, people, place or thing), purpose, must_read_as, featured_by. Everything else serves it.
  Jev asks whether the star was featured correctly; a no fails the shot.
- **PHYSICS**: exactly where the star sits. Still: `frame_box` as left,top,right,bottom fractions of the frame
  (0 top-left, 1 bottom-right). Video: from, to, path, timing, and the space it covers. Plus fine_detail.
  On a rendered frame Jev's Box question returns where it found the star, to compare with frame_box.
- The Director also reads PRIMA_DONNA.kind, PRIMA_DONNA.purpose, PHYSICS.size_of_frame and PHYSICS.path when it
  picks the lens and method. A place as the star goes wide.

```
PRIMA_DONNA: The welder is the star: her pride after the last weld.
query PRIMA_DONNA {
  star: "the welder"
  kind: "person"
  purpose: "pride after a long job"
}

PHYSICS: She rises from the lower third into the centre as she stands.
query PHYSICS {
  from: "lower third, left of centre"
  to: "centre"
  path: "rises as she stands"
  timing: "0-6 s"
  covers: "left half of the frame"
}
```

## How it runs
- Director (DeepSeek, temperature 0) writes the Seven as JSON; `sevenText` turns it into the text above; `sevenGaps` lists anything missing; `chooseLens` proposes the lens and method from the queries (the Director may override it, saying why).
- Jev judges in one call: eight yes/no items, `director_fidelity` (score, 5 levels) and `lens_seen` (choice over the lens library).
- THE BAR runs its 20 fixed cases, optionally with a lens recipe from `web/kv-lens-recipes.json` as the answer key.
- Kizzy 3D and 4D: `OUTPUT.medium: 3d_turntable` or `4d` is reserved for TRELLIS.2 once it is wired.

## What is proven
Nothing yet on renders. The format is a hypothesis; THE BAR and Jev's fidelity score on real frames will show whether it beats plain prose. Compare a lens run of THE BAR with the format against one without before treating it as the standard.
