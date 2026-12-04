# ZKIZZY — the 2026 conversion of the Kizzy Harness

2026-12-03 23:38 CST. Owner: TJ. Status: Phase 1 landed (design language + KIZZY FLASH seed).

This is the working order for turning the existing Kizzy UI (built for Kizzy Vanity, renamed
Kizzy Harness) into one coherent 2026 surface, plus **KIZZY FLASH**, the preloaded marketplace
that ships with the harness: **Podman instead of Docker, Rust instead of Python**.

---

## 1. What is being converted

Every screenshot TJ supplied is an existing page in `web/`. Nothing is being thrown away;
the features stay and the shell gets rebuilt around them.

| Page | File | Keep | Change |
|---|---|---|---|
| Home / harness | `web/index.html` | Kizzy panel, composer, mode bar, status strip | chrome, spacing, type scale |
| Highclere studio | `web/studio.html` | parameter rails, render bay, gold panel | three-column → rail + stage + inspector |
| Backend cluster | `web/vanity-backend.html` | node graph, 1st AC … Render, Jev | node card language, launch strip |
| Edu / The Shelf | `web/kizzy-edu.html`, `web/shelf.html` | covers, curriculum rail | card system, filters |
| On Site | `web/on-site.html` | WOs, RACI, Ashley checks, DeepSeek panel | density, table, badges |
| Holla | `web/holla.html` | voice console, library, agent team | section rhythm, mixer |
| Nav | `web/kizzy-nav.js` | one menu on every page | pill → bar with section indicator |

## 2. The design language (`zx` — ZKIZZY shell)

Rules, in priority order. These are the hard-coded orchestration rules TJ asked for.

1. **One accent per surface.** Gold `#e8c46a` is the harness accent. A page may add exactly one
   signal colour (e.g. mint for runtime state). No gradient glows, no purple bloom.
2. **Hairlines, not boxes.** Separation is `1px rgba(255,255,255,.07)`. Cards have no shadow;
   elevation is a background step: `#08090b → #0e1013 → #14171c`.
3. **Type does the work.** Display 600–700 weight at 28–44px with tight tracking (-0.02em).
   Micro labels are 10px mono, uppercase, `.14em` tracking, `#8b9099`. Body 13.5px/1.55.
4. **Grid, not CSS soup.** 8px spacing scale. Page gutter 32px. Panel radius 12px, control
   radius 8px, chips fully round. One radius family per component.
5. **Every control has a state.** hover / focus-visible / active / disabled / loading.
   Focus ring is `outline: 1px solid var(--accent)`, offset 2px. No `:focus` removal.
6. **Motion is quiet.** 120–180ms `cubic-bezier(.2,.7,.2,1)`. One signature moment per page.
   All motion respects `prefers-reduced-motion`.
7. **Real content only.** No lorem, no fake avatars, no placeholder charts. Empty states are
   written sentences.
8. **Offline capable.** No webfont fetch, no CDN, no external asset. System stacks only.
9. **Nothing covers Kizzy's face.** Her panel is fixed bottom-right with a 96px clear zone;
   new layouts must leave that corner empty.
10. **Density is a feature.** Pro tools earn their screen. No hero sections inside the app.

Tokens live in `web/style.css` (`:root`). New pages use `web/zx.css` so the language can be
adopted page by page without a big-bang rewrite.

## 3. KIZZY FLASH

A marketplace that comes preloaded with the harness. It is not a store with a checkout; it is a
catalog of **things this machine can run**, each with a one-line proof command.

- **Containers run on Podman.** Rootless, systemd-managed, no daemon. `podman run`, `podman
  generate systemd`. Dockerfiles are accepted, the Docker daemon is not required.
- **Tools are Rust.** Single static binaries from pinned crates. No npm, no pip, no venv.
  Python is allowed only inside a container image, never on the host.
- **No borrowed code.** Every catalog entry names its upstream and licence. We write our own
  glue. Credit lives in `CREDITS.md`.
- **Nothing auto-installs.** The page and the CLI produce a *plan* (`--plan`); TJ runs it.

Files:

| Path | Role |
|---|---|
| `web/kizzy-flash.json` | the catalog — the single source of truth |
| `web/flash.html` | marketplace UI (static, no build step) |
| `tools/flash.mjs` | dependency-free CLI: `list`, `show`, `status`, `plan`, `doctor` |

Catalog entry shape:

```json
{ "id": "comfyui", "name": "ComfyUI", "kind": "container", "runtime": "podman",
  "ref": "docker.io/...", "version": "pinned tag", "size": "~4 GB",
  "category": "Render", "blurb": "one sentence", "tags": ["diffusion"],
  "port": 8188, "verify": "curl -s localhost:8188/system_stats",
  "plan": "podman run -d --name comfyui ..." }
```

`status` is computed, never stored: podman image list for containers, `command -v` for tools.

## 4. Milestone protocol (the handoff entries TJ asked for)

Each time a slice of the build lands, append to the top of `beryl-vanity/HANDOFF.md`:

```
## ZKIZZY — YYYY-MM-DD HH:MM CST
Landed: <what now exists and where>
Pre-built for later: <which part of the work order is now reusable>
Unverified: <what has not been run>
Next: <one line>
```

"Pre-built" is the key field: it says which portion of a future work order is already done, so
the next agent does not rebuild it.

## 5. Phases

- **Phase 1 (this cut).** Design language, KIZZY FLASH catalog + marketplace page + CLI, plan doc.
- **Phase 2.** Apply `zx` to Home and Highclere studio; keep behaviour identical.
- **Phase 3.** Backend cluster and On Site; unify node card + table language.
- **Phase 4.** Edu / Shelf / Holla.
- **Phase 5.** CLI: port `tools/flash.mjs` to `crates/flash` once a Rust toolchain exists;
  add `flash install --plan`, systemd unit generation, catalog signing.

## 6. Paused for TJ

The 3D workflow portion (depth-true lens pipeline, TRELLIS wiring, live human workflows) is
**paused by request** — TJ comes in for that part. Phase 1 does not touch it.
