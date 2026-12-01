---
wo: WO-1
project: kizzy-design
title: Kizzy Harness — Kick-Ass UI Design System
role: design
agents:
  - claude          # design system architecture, component specs, HTML/CSS
  - google-stitch   # Stitch design engine, Material 3 tokens, taste-design pass
dispatched: 2026-12-01 17:00 CST
dispatched_by: TJ
status: open
priority: high
---

# WO-1 · KIZZY HARNESS UI DESIGN SYSTEM

**Director:** TJ  
**Accountable:** TJ  
**Responsible:** Claude (component system) + Google Stitch (taste layer)  
**Consulted:** Mz Pi (checks)  
**Informed:** TJ  

---

## Mission

Design and ship a world-class UI design system for Kizzy Harness.  
No slop. No defaults. No generic SaaS blue. This is Kizzi Design — obsidian and neon, operator-grade density, every pixel intentional.

The reference character is Kizzi: 3D animated, Black woman, natural afro, navy blazer, pearls or gold statement jewelry, power stance. Her energy IS the design system.

---

## Deliverables

### D1 — `.kizzy/DESIGN.md` — The Design Constitution
Full YAML frontmatter schema (Material 3 tokens, Kizzy brand) + prose sections:

```yaml
name: Kizzy Harness
character: Kizzi Design
colors:
  primary:        '#39ff14'   # neon green — life / active / pass
  primary-dim:    '#1a7a00'
  on-primary:     '#000000'
  secondary:      '#f6d77a'   # gold — TJ MODE / power
  on-secondary:   '#1a0a00'
  tertiary:       '#b97cff'   # purple — oversight / Mz Pi
  error:          '#ff3344'
  surface:        '#060608'   # near-black
  surface-1:      '#0a0a10'
  surface-2:      '#0f0f1a'
  on-surface:     '#d0d0ee'
  on-surface-muted: '#3a3a5a'
  pink:           '#ff6eb4'   # Highclere / render requests
typography:
  display:   { family: 'Outfit', weight: 900, size: '48px' }
  headline:  { family: 'Outfit', weight: 700, size: '24px' }
  body:      { family: 'system-ui', weight: 400, size: '14px' }
  mono:      { family: 'JetBrains Mono', weight: 400, size: '12px' }
rounded:  { sm: '4px', md: '8px', lg: '12px', pill: '999px' }
spacing:  { unit: '4px', xs: '4px', sm: '8px', md: '16px', gutter: '20px' }
density:  6   # operator density — tight, no wasted whitespace
variance: 8   # visual richness — gradients, glows, animated states
motion:   5   # purposeful animation — not decorative
```

Prose sections required:
1. Visual Atmosphere — dark workspace, surveillance aesthetic, neon pulse, operator density
2. Color Roles — green=live/pass, gold=power/TJ, purple=oversight, pink=creative/Highclere, red=danger
3. Typography — Outfit for all display/UI, JetBrains Mono for data/code
4. Component Patterns — camera panels, ticker bars, badge chips, render queue rows, nav links
5. Layout Rules — 100vh grid, no centered hero, sticky nav, camera-style panels
6. **Generation Prompt Block** — injected into every Dr Jekyll generation prompt

### D2 — Kizzy Edu page (`web/kizzy-edu.html`)
Rename of Kizzy Shelf. Each model/resource appears as a **college academic textbook** on a shelf:
- Spine visible: title, author (model creator), subject color-coded by domain
- Book cover on hover: full metadata card, download/load button
- Domains: Engineering (blue), Language (gold), Vision (purple), Audio (pink), Reasoning (green)
- Dark oak bookshelf aesthetic — warm wood tones against obsidian background
- Kizzi character in corner as librarian/professor — same SVG art system

### D3 — Component Library (`web/kizzy-components.css`)
Reusable CSS custom properties + component classes derived from DESIGN.md:
- `.kz-cam` — surveillance camera panel
- `.kz-badge` — colored chip badges
- `.kz-ticker` — scrolling ticker bar
- `.kz-render-panel` — Highclere request drawer
- `.kz-nav` — top navigation bar
- `.kz-job-row` — render queue row with progress bar
- `.kz-btn-primary` / `.kz-btn-ghost` — button variants

### D4 — Google Stitch taste-design pass on `web/index.html`
Run the taste-design quality gate against the main workspace:
- Upgrade any `Inter` font → `Outfit`
- Replace pure `#000000` blacks → `#060608`
- Remove generic equal-width card grids → asymmetric layouts
- Add staggered `animation-delay` cascade to list items
- Animate only via `transform` / `opacity`
- Add Kizzi Design character avatar to the workspace header

---

## Checks (Mz Pi verifies all 6)

| # | Check | Pass Condition |
|---|-------|----------------|
| 1 | DESIGN.md exists | File at `.kizzy/DESIGN.md`, valid YAML frontmatter, all 6 prose sections |
| 2 | Color tokens complete | All Material 3 role names present, all values valid hex |
| 3 | Kizzy Edu page renders | `web/kizzy-edu.html` loads, shows textbook shelf layout |
| 4 | Books have correct metadata | Each book spine shows title + creator + domain color |
| 5 | Component classes present | `.kizzy-components.css` exports all 7 component classes |
| 6 | No slop | No `Inter`, no `#ffffff` pure white backgrounds, no equal-3-card grids, no generic blue buttons |

---

## Notes

- Nothing points at Hugging Face. NVIDIA free API for any inference.
- Never use or market the two-letter word.
- No GPU until TJ approves.
- Kizzi character SVG must be reused consistently — not regenerated or replaced with stock art.
- Google Stitch integration: use the `taste-skill:design-taste-frontend` skill for the taste-design pass on existing pages.

---

**TJ approval required before dispatch.**  
`node tools/mzpi.mjs dispatch kizzy-design WO-1 --role design --to claude+google --approve "TJ: ..." --send --rounds 3`
