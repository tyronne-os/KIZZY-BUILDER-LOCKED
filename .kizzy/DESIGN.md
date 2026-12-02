---
name: Kizzy Harness
description: "Operator-grade LLM orchestration workspace — dark, dense, alive."
colors:
  primary: '#39ff14'
  primary-dim: '#1a7a00'
  primary-muted: '#0d3d06'
  on-primary: '#000000'
  secondary: '#f6d77a'
  on-secondary: '#1a1200'
  surface: '#0a0a12'
  surface-1: '#12121e'
  surface-2: '#1a1a2a'
  surface-3: '#222236'
  on-surface: '#e8e8f0'
  on-surface-secondary: '#a0a0c0'
  on-surface-muted: '#6b6b8a'
  error: '#ff4040'
  error-dim: '#3d0000'
  warning: '#f59e0b'
  success: '#39ff14'
  border: 'rgba(255,255,255,0.08)'
  border-strong: 'rgba(255,255,255,0.18)'
  nvidia: '#39ff14'
  ollama: '#60a5fa'
  openrouter: '#a78bfa'
  vultr: '#009bde'
  pink: '#ff6eb4'
  pink-dim: '#3d0a20'
  wood-dark: '#1a0d04'
  wood-mid: '#2a1608'
  wood-light: '#3a2010'
  kizzi-skin: '#c07040'
  kizzi-skin-dark: '#9a4a20'
  siren-on: '#39ff14'
  siren-warm: '#f59e0b'
  siren-fault: '#ff4040'
  siren-off: '#3a3a55'
typography:
  display-lg:
    fontFamily: 'Outfit'
    fontSize: '48px'
    fontWeight: '800'
    lineHeight: '52px'
    letterSpacing: '-0.03em'
  display-sm:
    fontFamily: 'Outfit'
    fontSize: '32px'
    fontWeight: '700'
    lineHeight: '36px'
    letterSpacing: '-0.02em'
  headline-md:
    fontFamily: 'Outfit'
    fontSize: '20px'
    fontWeight: '600'
    lineHeight: '24px'
  headline-sm:
    fontFamily: 'Outfit'
    fontSize: '16px'
    fontWeight: '600'
    lineHeight: '20px'
  body-base:
    fontFamily: 'system-ui, -apple-system, sans-serif'
    fontSize: '14px'
    fontWeight: '400'
    lineHeight: '1.6'
  body-sm:
    fontFamily: 'system-ui, -apple-system, sans-serif'
    fontSize: '12px'
    fontWeight: '400'
    lineHeight: '1.5'
  label:
    fontFamily: 'system-ui, -apple-system, sans-serif'
    fontSize: '11px'
    fontWeight: '600'
    letterSpacing: '0.08em'
    textTransform: 'uppercase'
  mono:
    fontFamily: 'JetBrains Mono, Fira Code, monospace'
    fontSize: '13px'
    fontWeight: '400'
    lineHeight: '1.5'
rounded:
  xs: '4px'
  sm: '6px'
  DEFAULT: '10px'
  lg: '14px'
  xl: '20px'
  full: '9999px'
spacing:
  unit: '4px'
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '24px'
  xl: '40px'
  gutter: '20px'
  panel-pad: '20px'
motion:
  spring:
    stiffness: 100
    damping: 20
  default-dur: '180ms'
  fast-dur: '100ms'
  ease: 'cubic-bezier(0.2, 0, 0.2, 1)'
taste:
  density: 6
  variance: 8
  motion: 5
  note: "Dense enough for professionals, alive enough to feel like a command center."
---

## 1. Visual Theme & Atmosphere

Kizzy Harness is a **command center** — not a consumer app, not a marketing site. The visual
language is operator-grade: near-black backgrounds, neon green pulse indicators, gold accents for
power events, tight information density with breathing room exactly where it matters. Every element
should feel like it belongs in a live production environment that someone is actively watching.

The atmosphere is **alert but controlled**. The siren indicators and live clocks signal that real
processes are running. The dark palette lets the green and gold accents sing without fatigue. Motion
is purposeful — a node lights up when it receives data, a siren pulses when it is alive. Nothing
decorative, nothing that moves without meaning.

## 2. Color Palette & Roles

- **Primary Green `#39ff14`** — life, readiness, go signals. Used on active sirens, the Hi Bebe
  button when a server is running, the Shelf occupancy indicator, and "Talk Now" CTAs. Neon but
  grounded — always on dark backgrounds. Never on light surfaces.

- **Gold `#f6d77a`** — power, TJ MODE, premium actions. Used on TJ MODE badge, the Send button
  active state, and starred/favorite models. Warm against the cool-dark palette.

- **Surface gradient `#0a0a12 → #12121e → #1a1a2a`** — three layers of depth. Deep background,
  panel surface, card/input surface. Never pure black.

- **On-surface muted `#6b6b8a`** — labels, placeholders, metadata. Readable but recessive.

- **Error red `#ff4040`** — fault states only. Siren fault, failed renders, auth errors.

- **Provider colors** — NVIDIA green matches primary, Ollama blue `#60a5fa`, OpenRouter purple
  `#a78bfa`, Vultr cyan `#009bde`. Used only for provider badges and book covers on The Shelf.

## 3. Typography Rules

- **Display headings**: Outfit (Google Fonts CDN), 700–800 weight, tight negative letter-spacing.
  Used for page titles, major section headers, model names on The Shelf covers.
- **UI text**: system-ui — whatever the user's OS ships. Fast, legible, native feel.
- **Data / code / latency / tokens**: JetBrains Mono. Any number that is live-updating should be
  monospace so it doesn't shift layout.
- **Labels / badges**: 11px, 600 weight, 0.08em letter-spacing, uppercase. Used sparingly — only
  for categorical tags, not running prose.
- Any typeface that serves the page is allowed. Kizzy Edu uses Geist, Geist Mono and an Instrument Serif italic accent.

## 4. Component Stylings

**Buttons:**
- Primary (CTA): green fill `#39ff14`, black text, 10px radius, 600 weight, 0.04em tracking.
  Shadow: `0 0 12px rgba(57,255,20,0.3)` on hover — a subtle glow, not neon explosion.
- Secondary: transparent, `1px solid rgba(255,255,255,0.15)`, white text, hover fills to surface-2.
- Destructive: red border, red text. Never red fill in production — only in confirmation modals.
- Pill shape (`border-radius: 9999px`) for filter chips, provider badges, status pills only.

**Cards:**
- Background: surface-2 (`#1a1a2a`), `1px solid rgba(255,255,255,0.08)` border, 14px radius.
- No drop shadows on cards — depth comes from the border and darker background.
- Hover: border brightens to `rgba(255,255,255,0.18)`, subtle `transform: translateY(-2px)`.

**Inputs / textareas:**
- Background: surface-3 (`#222236`), border matches card default.
- Focus: border becomes `rgba(57,255,20,0.5)` — a green ring, not blue.
- Monospace font for code/prompt inputs.

**Siren indicators:**
- 10px circle. `siren-on`: `#39ff14` with `box-shadow: 0 0 8px #39ff14`. `siren-warm`: amber
  pulsing. `siren-fault`: red fast-pulse. `siren-off`: `#3a3a55` no shadow.
- Pulse animation: `animation: siren-pulse 1.4s ease-in-out infinite`.

**Empty states:**
- Dashed border `1px dashed rgba(255,255,255,0.15)`, centered `+` icon in muted color.
  Text: "Open slot" or "Nothing here yet." — short, never apologetic.

## 5. Layout Principles

- **3-pane workspace**: left (chat/controls), center (directors view), right (voice/live). Fixed
  heights, no page scroll. Each pane scrolls internally.
- **Tab bars**: compact, 12px labels, no underlines — use background change for active state.
- **No centered hero**: the workspace has no landing hero. The home state IS the workspace.
- **Grid over flex math**: use CSS Grid for all multi-column layouts. No `calc()` percentage hacks.
- **`min-h-[100dvh]` not `height: 100vh`** — avoids iOS Safari address bar jump.
- **Staggered cascade**: list items get `animation-delay: calc(N * 60ms)` for reveal animations.
- **Motion rule**: animate only `transform` and `opacity`. Never `width`, `height`, `top`, `left`.
- **Spring physics default**: CSS `transition` with `cubic-bezier(0.2, 0, 0.2, 1)` at 180ms.
  For JS-driven motion: `stiffness: 100, damping: 20`.

## 6. Design System Notes for Stitch / Generation Prompts

When generating any new Kizzy Harness page or component, inject this block. It is a starting point, not a cage:
Kizzi Design may depart from any of it (light pages, serif accents, new layouts, new motion) whenever the page is stronger.
The sections above describe the workspace's defaults, not limits on internal pages.

```
DESIGN SYSTEM (starting point; depart from it when the page is stronger):
Background: #0a0a12 (page), #12121e (panels), #1a1a2a (cards/inputs)
Accent: #39ff14 (primary CTA, active states, sirens)
Gold: #f6d77a (secondary accent, TJ MODE, power events)
Text: #e8e8f0 (primary), #6b6b8a (muted/labels)
Error: #ff4040 | Warning: #f59e0b
Display font: Outfit (Google Fonts) — 700-800 weight, tight letter-spacing
Body: system-ui | Code/data: JetBrains Mono
Border radius: 10px cards, 6px inputs, 9999px pills
Border: 1px solid rgba(255,255,255,0.08) resting, rgba(255,255,255,0.18) hover
Buttons: green fill (#39ff14) + black text for primary; transparent + white border for secondary
Layout: dark workspace, 3-pane, dense, operator-grade by default; any layout the page needs
Motion: 180ms ease cubic-bezier(0.2,0,0.2,1) | Spring stiffness:100 damping:20
Taste scores: density 6/10, variance 8/10, motion 5/10
No banned list: use whatever makes the page strongest.
```

## 7. Kizzi Character System

Kizzi is the visual face of Kizzy Harness. She appears as a consistent SVG character across all
pages — never stock art, never replaced, never photorealistic. She is a 3D-animated-style Black
woman with a large natural afro. Two canonical variants:

**Kizzi Blue (friendly / overseer):** Royal blue blazer, pink blouse visible at collar, pearl
necklace (double strand), gold stud earrings, arms crossed, warm confident smile. Used on
oversight and check pages (Mz Pi camera, Kizzy Edu librarian).

**Kizzi Gold (power / director):** Navy blazer with single gold button, gold statement necklace,
large geometric gold hoop earrings, hand on hip, bold plum lips, black clutch in other hand,
stilettos. Used on command and design pages (TJ camera, landing headers).

**Character tokens:**
- Skin: `#c07040` base, `#9a4a20` shadow
- Afro: `#1a0e08` outer mass, `#221208` inner, `#2a1810` texture nodes
- Blazer (blue): `#1a3a9a` body, `#152f80` lapels
- Blazer (navy): `#152880` body, `#101e60` lapels
- Pearls: `#f8f4ee` with `#d4c8b0` stroke
- Gold jewelry: `#f6d77a` with `#c8a830` shadow

**Animation:**
- Body: `kizzi-breathe` — 4s ease-in-out translateY(-4px) + scale(1.01)
- Afro: `afro-sway` — 5–6s ease-in-out rotate(0.5deg) + scaleX(1.015)
- Pearls: `pearls-shimmer` — 3s ease-in-out opacity .85→1

**Rules:**
- Never replace Kizzi with an image placeholder or generic avatar
- Always use the established SVG art — extend it, never restart it
- Graduation mortarboard variant for Kizzy Edu professor role
- Scale and position adjust per page; proportions stay locked

## 8. The Kizzy Logo (2026-12-01 CST)

One logo on every page: the landing page mark from `web/index.html`. Only the page word changes.

- Gold gradient **K** (800 weight) with a white light sweep every 4.8 s, then **izzy** in the serif.
- The page word follows in gold italic (`#d6a84b`): Harness on the landing page, Edu on Kizzy Edu, and so on.
- The woman figure (`/assets/kv/woman.png`) stands to the right with a soft gold glow.
- A small uppercase line sits underneath and also changes per page (Kizzy Edu: SMARTER MODELS).
- Reference implementation: `.brand-*` rules in `web/style.css` and the masthead in `web/kizzy-edu.html`.
