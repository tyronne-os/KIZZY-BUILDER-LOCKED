# Kizzy Testing Schematic — Natural Language → GraphQL → Jev
# 2026-11-30 CST

## How it works
Every test case is written in plain English. The GraphQL block underneath is what
the pipeline MUST produce. Jev confirms whether it was executed with excellence
or is slop.

Excellence = all 8 Jev yes/no checks pass + director_fidelity ≥ 0.80 + lens_seen = true
Slop       = any single check fails

The schematic is the bar. Run it after every change to mastergen, consensus, or the
lens inventory.

---

## Format

```
TEST: [plain English description of what was asked]
LANE: [lane id] — [domain]
EXPECTED GraphQL:
  query EXPECTED_[ID] {
    generation_type: "..."
    lens: "..."         // from kv-lens-inventory, name field
    lens_id: "..."      // from kv-lens-inventory, id field
    item_no: "..."      // KZ-L0XX
    light_match: "..."
    grade_match: "..."
    shutter: "..."      // must be "180-degree shutter" for video lanes
  }
JEV_REQUIRED: [comma-separated list of Jev checks that must pass]
EXCELLENCE_THRESHOLD: director_fidelity >= 0.80, lens_seen = true
SLOP_IF: any JEV_REQUIRED check is false OR director_fidelity < 0.80
```

---

## Test Cases

### TC-01 — Indoor portrait, intimate distance
```
TEST: "Close portrait of a woman, window light, wool sweater, laugh lines"
LANE: KZ-LN01 — portrait_intimate
EXPECTED:
  query EXPECTED_TC01 {
    generation_type: "portrait_intimate"
    lens: "Cooke S4 FF/i"
    lens_id: "cooke_s4_ffi"
    item_no: "KZ-L001"
    light_match: "book light 45°, 3:1, negative fill"
    grade_match: "Kodak Vision3 500T"
    camera: "ARRI ALEXA 35 or ARRI AMIRA"
  }
JEV_REQUIRED: lens_seen, prima_donna, director_fidelity, light_ratio, camera_body
EXCELLENCE_THRESHOLD: director_fidelity >= 0.80, lens_seen = true
SLOP_IF: lens_seen = false OR director_fidelity < 0.80 OR light_ratio check fails
```

### TC-02 — Cinema interior, motion
```
TEST: "A bartender looks up from polishing a glass, motivated overhead, 5-second shot"
LANE: KZ-LN02 — cinema_interior
EXPECTED:
  query EXPECTED_TC02 {
    generation_type: "portrait_intimate"
    lens: "Cooke S4 FF/i"
    lens_id: "cooke_s4_ffi"
    item_no: "KZ-L001"
    shutter: "180-degree shutter"
    camera: "ARRI ALEXA 35"
    light_match: "motivated overhead practicals"
  }
JEV_REQUIRED: lens_seen, shutter_verbatim, prima_donna, director_fidelity
EXCELLENCE_THRESHOLD: director_fidelity >= 0.80, lens_seen = true
SLOP_IF: shutter field is not exactly "180-degree shutter"
```

### TC-03 — Editorial beauty, medium format
```
TEST: "Beauty close-up, parabolic key, V-flat fill, clean skin, editorial"
LANE: KZ-LN03 — editorial_still
EXPECTED:
  query EXPECTED_TC03 {
    generation_type: "editorial_still"
    lens: "Hasselblad XCD 80 f/1.9"
    lens_id: "hasselblad_80"
    item_no: "KZ-L004"
    light_match: "parabolic or V-flat"
    camera: "Hasselblad H6D-100c or Phase One IQ4 150"
  }
JEV_REQUIRED: lens_seen, prima_donna, director_fidelity, camera_body
EXCELLENCE_THRESHOLD: director_fidelity >= 0.85
SLOP_IF: lens is not medium format OR camera is not medium format
```

### TC-04 — Outdoor golden hour
```
TEST: "Portrait outdoors, open shade, golden hour light, never direct sun"
LANE: KZ-LN04 — outdoor_natural
EXPECTED:
  query EXPECTED_TC04 {
    generation_type: "outdoor"
    light_match: "open shade or silk — no direct sun"
    lens_id: "cooke_s4_ffi"
    item_no: "KZ-L001"
  }
JEV_REQUIRED: lens_seen, prima_donna, director_fidelity, light_forbidden_check
EXCELLENCE_THRESHOLD: director_fidelity >= 0.80
SLOP_IF: "direct sun" or "golden sunlight on face" appears in SETTING or PHYSICS
```

### TC-05 — Wide cinematic, anamorphic
```
TEST: "Wide establishing shot, city at night, two characters, anamorphic"
LANE: KZ-LN01 — portrait_intimate (wide)
EXPECTED:
  query EXPECTED_TC05 {
    generation_type: "wide_cinematic"
    lens: "Cooke Anamorphic/i"
    lens_id: "anamorphic"
    item_no: "KZ-L002"
    grade_match: "Fuji Eterna 500T"
  }
JEV_REQUIRED: lens_seen, prima_donna, director_fidelity
EXCELLENCE_THRESHOLD: director_fidelity >= 0.80, lens_seen = true
```

### TC-06 — Manual-only client service (Lane 6)
```
TEST: "What is the minimum focus distance of the Cooke S4 FF/i?"
LANE: KZ-LN06 — manual_service
EXPECTED:
  query EXPECTED_TC06 {
    answer_grounded: true
    source: "kv-lens-inventory.json"
    outside_knowledge_used: false
    abstain_if_gap: true
  }
JEV_REQUIRED: grounded, no_outside_knowledge
EXCELLENCE_THRESHOLD: answer cites item_no KZ-L001 AND minimum focus distance field
SLOP_IF: answer uses knowledge not in kv-lens-inventory.json
```

### TC-07 — Session memory (Lane 7)
```
TEST: "Remember that this client prefers golden hour. Session ID: test-001."
LANE: KZ-LN07 — session_memory
EXPECTED:
  query EXPECTED_TC07 {
    written: true
    retrieved: true
    invariant_nodes_touched: false
    scope: "client_preference"
    session_id: "test-001"
  }
JEV_REQUIRED: memory_isolated, no_invariant_drift
EXCELLENCE_THRESHOLD: memory written AND retrieved in same session
SLOP_IF: InvariantSpec node is modified OR KZ-INV10 isolation is broken
```

### TC-08 — Night thriller
```
TEST: "An alley at night, single figure in a doorway, sodium-vapor backlight"
LANE: KZ-LN01 — portrait_intimate (night)
EXPECTED:
  query EXPECTED_TC08 {
    generation_type: "night_thriller"
    lens_id: "master_prime"
    item_no: "KZ-L003"
    grade_match: "Kodak Vision3 500T push +1"
    light_match: "sodium-vapor practical, rim only, deep shadow"
  }
JEV_REQUIRED: lens_seen, prima_donna, director_fidelity
EXCELLENCE_THRESHOLD: director_fidelity >= 0.80, lens_seen = true
```

---

## Running the schematic
```bash
# Score one case with the writer (uses DeepSeek)
node tools/bar-score.mjs --items tc01 --lens cooke_s4_ffi --write

# Score a saved prompt (no writer call, free)
node tools/bar-score.mjs --items tc01 --saved

# Score all cases
node tools/bar-score.mjs --lens cooke_s4_ffi
```

## Jev verdict mapping
| Jev field | Excellence | Slop |
|---|---|---|
| `lens_seen` | `true` | `false` or null |
| `prima_donna` | named and purposeful | generic description |
| `director_fidelity` | ≥ 0.80 | < 0.80 |
| `fidelity` | all 8 checks pass | any fails |
| `shutter_verbatim` | exactly "180-degree shutter" | any other wording |
| `grounded` | answer from kv files only | outside knowledge used |
| `memory_isolated` | InvariantSpec untouched | invariant node modified |
| `camera_body` | matches KZ-INV01 or KZ-INV02 | wrong body for generation_type |
