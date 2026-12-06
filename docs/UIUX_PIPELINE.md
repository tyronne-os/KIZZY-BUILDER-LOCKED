# UI/UX Design Tracker — Top 3 Designers in the Pipeline
# 2026-11-30 CST
# Rule: the ONLY job of UI in this system is to NOT look like it was generated.

## Why this doc exists
Every model in the pipeline outputs something. At key render and display points,
the visual output passes through a design filter. We track the top 3 designers
whose work defines "excellence" at that point. Their work is the reference signal,
not a template. The question Jev asks at each design gate: "Does this look like
them, or does it look like a machine?"

---

## Slots (fill in during the break hunt)

### Designer 1 — PROPOSED (TJ to confirm)
```
Name:         David Carson
Known for:    Deconstructed typography; Ray Gun magazine layouts (1992-1995); type as texture, not label.
Portfolio:    https://www.davidcarsondesign.com/
Not machine-made because: overlaps, cut-off baselines, deliberate illegibility; no centred grid anywhere.
Pipeline injection point: PRIMA_DONNA display / card layout
Reference works:
  - Ray Gun magazine, issue 30 (1994), interview layout
  - Beach Culture, issue 3 (1990), spread typography
Jev check: "Does the PRIMA_DONNA render card carry the visual weight of this designer's work?"
```

### Designer 2 — PROPOSED (TJ to confirm)
```
Name:         Erik Spiekermann
Known for:    FF Meta and Berliner Grotesk; grids used kindly, with real optical spacing.
Portfolio:    https://spiekermann.com/
Not machine-made because: optical correction by eye, generous but uneven white space, restrained palette.
Pipeline injection point: Kizzy UI chrome / overlay typography
Reference works:
  - FF Meta type family (1991), specimen book
  - Berliner Verkehrsbetriebe sign system (1990s)
Jev check: "Does the UI chrome feel designed or generated?"
```

### Designer 3 — PROPOSED (TJ to confirm)
```
Name:         Giorgia Lupi
Known for:    Data humanism; hand-drawn marks carry the numbers; Dear Data (2014-2015).
Portfolio:    https://giorgialupi.com/
Not machine-made because: texture and pencil variance in every mark, no default chart palette, annotation by hand.
Pipeline injection point: THE BAR results display / data visualization
Reference works:
  - Dear Data, with Stefanie Posavec (2014-2015), postcard series
  - Pentagram data projects (2019 onwards)
Jev check: "Does the scoring display have editorial judgment or is it a default chart?"
```

**Status 2026-11-30 CST:** three names proposed from published work, not from TJ's list. TJ confirms or replaces before any gate is enforced.

---

## Pipeline Injection Points (where design quality is enforced)

| Point | What it gates | Designer slot |
|---|---|---|
| PRIMA_DONNA card | The star's reveal frame — first thing a viewer sees | Designer 1 |
| Kizzy UI chrome | Overlay, typography, motion, button states | Designer 2 |
| BAR results display | Score cards, lens run comparison, Jev verdict | Designer 3 |
| Index page | 25-item card grid (already published as artifact) | All 3 as reference |
| Highclere render frame | The final output frame border and metadata overlay | Designer 1 |

---

## How to use once filled in

1. When building or reviewing any UI at an injection point, open this doc first.
2. Pull one reference work from the designer's portfolio.
3. Ask: "What would they never do here?" — that's your avoid list.
4. Ask: "What is the one thing that makes this theirs?" — that's your must-have.
5. Jev gets a `design_gate: true` flag at injection points; it asks the question
   in the Jev check column above.

---

## Candidate names to research during the break
(TJ fills this in — these are starting points, not confirmed picks)

- Research: who is doing the most un-machine editorial web design right now?
- Research: who is the best typographer working in motion + still hybrid layouts?
- Research: who designs data visualization that reads like a magazine, not a dashboard?

Fill in the three slots above once found. Commit with:
`git commit -m "UIUX_PIPELINE: top 3 designers filled in"`
