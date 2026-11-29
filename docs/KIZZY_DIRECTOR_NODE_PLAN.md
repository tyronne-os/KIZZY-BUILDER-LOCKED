# Plan: the Director node in the Highclere backend
2026-11-29 CST. A plan only; nothing below is built yet. Files: `server/kvpipeline.mjs` (engine), `web/vanity-backend.js`
(React Flow canvas), `server/director.mjs` (Director), `beryl-vanity/director/STANDARD.md` (rulebook).

## 1. What the cluster is today
| Node | Real today? | Note |
|---|---|---|
| Ingestion | Yes | Takes the words and picture, strips the model name |
| Safety Gate | Yes | NVIDIA model; blocks only content involving minors |
| Text Encoder | Yes | NVIDIA embeddings over past runs and guides (the memory) |
| Orchestrator | Partly | Hands off to the named estate; does not improve the shot |
| JEV Inspector | **Misnamed** | Scores reference realness with an NVIDIA model, not Jev |
| Loft / Château / Highclere | Partly | Château's and Highclere's hosted routes are now off (Hugging Face off); own servers only |
| Post-Process | Yes | Scores only the **last** frame, 1 to 10 |
| Render | Yes | Saves and logs the run |

So the cluster moves a shot through, but nothing in it **directs**: no node rewrites the shot to the standard, and the
only judgement is one number on one frame.

## 2. The new flow
```
Ingestion -> Safety Gate -> Text Encoder -> DIRECTOR (DP + Colorist) -> JEV GOVERNANCE (pre) -> Orchestrator
   -> Estate render -> Post-Process (frames) -> JEV GOVERNANCE (post) -> Render / Reshoot proposal
```
### 2.1 Director node (DeepSeek, free)
Rewrites the shot into the five blocks using the standard **plus** the Text Encoder's best past shots for this estate,
fits the estate (Loft: one action and `Audio:`; Château: motion only; Highclere: full standard). Shows before and after.

### 2.2 Jev Governance, before rendering (fractions of a cent)
Eight yes-or-no answers on the prompt. Fail: the Director revises and Jev re-checks, at most twice, before any GPU
time is spent. Pass: hand off. TJ can always override.

### 2.3 Jev Governance, after rendering
Three frames (start, middle, end) instead of only the last, each checked on light, texture, life and colorist finish.
The canvas shows each item as a light: green, amber, red. Verdict: CONFIRMED, or a reshoot proposal with the fix.
**A reshoot never starts by itself**: it costs GPU time and waits for TJ's confirm.

### 2.4 Learning
Every verdict is stored with the run. The Text Encoder then retrieves shots that **passed**, by item, so the Director
learns what works per estate. The **Learn** tab shows pass rates per item over time: the scorecard investors ask for.

### 2.5 Calibration
Before trusting the 70% bar: score TJ's two Grok benchmarks and five Loft clips with Jev, compare with TJ's eye, and
set the bar where they agree.

## 3. Canvas changes
- Add the **Director** and **Jev Governance** nodes (portraits like the others), with edges in the order above.
- Rename the current "JEV Inspector" to **Reference Check** (it is not Jev).
- Node panel shows: prompt before and after, the eight item lights, Jev's confidence, time and cost.

## 4. Privacy
A run marked **own** (private) sends nothing to Jev or DeepSeek; the canvas says "Director skipped: private run".

## 5. Order of work
1. Engine: Director and pre-check steps in `kvpipeline.mjs`, with tests using stand-ins. No GPU needed.
2. Canvas: new nodes, lights and panel.
3. Calibration with Jev on the benchmarks (needs the Jev key).
4. Post-render check: first real render, when TJ allows renting.
Steps 1 to 3 cost nothing but Jev's fractions of a cent.
