/* Fable 5.2 weight-injected balancer for Kizzy Nine (2026-11-29 CST).
   Source: Anthropic's official Fable 5.2 prompting guide.
   Each Jev standard carries a weight (sum = 1.0) derived from how much that
   item drives Fable's ability to generate a photographically real image.
   The higher the weight, the harder fixing that item hits the composite score.

   Usage:
     import { compositeScore, FABLE_WEIGHTS, FABLE_SYSTEM } from './fable-weights.mjs';
     const score = compositeScore(jevResult);   // 0–100
*/

/* ── Weights (must sum to 1.0) ─────────────────────────────────────────── */
export const FABLE_WEIGHTS = {
  /* Light is the single biggest driver of physical realism. One wrong source
     makes everything else incoherent. Weight: highest. */
  light: 0.22,

  /* Camera locks the entire optical system. Missing 180-degree shutter or
     wrong T-stop is a hard failure that cascades into every other item. */
  camera: 0.18,

  /* Colorist determines whether the output reads as film or as render.
     Named film stock + true undertones + no clipping = film. */
  colorist: 0.16,

  /* Framing tells the model the shot type, posture, and micro-detail.
     Without it the model averages a generic compositional guess. */
  framing: 0.14,

  /* Environment gives the model the three depth planes it needs to build
     a physically coherent space rather than a floating subject. */
  environment: 0.12,

  /* Texture is the first visible sign of the perfection trap.
     Specifying material truth at the micro level prevents the waxy look. */
  texture: 0.09,

  /* Life is the involuntary-detail signal. Hard to specify, high impact
     when present, low pass rate when missing. */
  life: 0.06,

  /* Banned words is a binary gate. Failure here actively biases the model
     toward the synthetic distribution but is easy to fix. */
  banned_words: 0.03,
};

/* ── Fable 5.2-specific guidance per item ──────────────────────────────── */
/* These notes go into the fix brief when that item fails, so the revision
   prompt gives Fable the exact physical language it needs. */
export const FABLE_NOTES = {
  light: 'Give one source, one direction, one ratio, one colour temperature in Kelvin. '
       + 'For indoors: "diffused [silk/window] key from [direction] at [angle]°, [ratio] ratio." '
       + 'For outdoors: use exactly "silk", "open shade", or "golden hour". Never paraphrase the standard.',

  camera: 'Name the cinema body (Arri Alexa 35, Sony Venice 2, RED Dragon). '
        + 'Name the lens (Cooke S4, Zeiss Master Prime, Leica Summilux-C). '
        + 'Set focal_mm between 50 and 85. Set t_stop between T2.0 and T2.8. '
        + 'Write "180-degree shutter" verbatim — not 1/50 s, not 180°.',

  colorist: 'Name a specific film stock (Kodak Portra 160, Kodak Portra 400, Fuji 400H, Kodak Vision3 5219). '
          + 'For a person subject: write "true skin undertones". '
          + 'For a thing or place subject: write "true material undertones". '
          + 'Add: "no clipping, fine organic grain, no synthetic sharpening".',

  framing: 'State the shot size using a standard term (CU, MCU, MS, WS, EWS). '
         + 'State the posture or position in physical terms (not "standing confidently"). '
         + 'Add one micro-detail: a specific small thing that proves this moment is real, '
         + 'not staged. Put the most important fact first.',

  environment: 'Name a specific foreground element at a distance in metres. '
              + 'Name the background element and its distance. '
              + 'Name the surface texture the subject rests on or stands before. '
              + 'Three depth planes: near, mid, far.',

  texture: 'Name the specific surface property that proves the material is real. '
         + 'For skin: "visible pores, individual hair strands, fabric weave". '
         + 'For objects: "surface sheen, wear, scratches, fibres or ink at stated scale". '
         + 'One concrete micro-texture beats five general ones.',

  life: 'Name one involuntary detail: not "she looks alive" but the specific small thing '
      + '(cheeks full before exhaling, weight shifted to left hip, collar foam compressed from use). '
      + 'For objects and places: name the specific mark of time or use that proves prior existence.',

  banned_words: 'Scan every field including NEGATIVE. Remove: '
              + 'photorealistic, 8k, hyper-detailed, masterpiece, perfect, flawless, cgi, render, beautiful. '
              + 'Do not list them even as things to avoid — their presence in any position poisons the output.',
};

/* ── Fable 5.2 effort + API settings ───────────────────────────────────── */
/* From the Fable 5.2 guide: omit temperature/top_p/top_k (400 error).
   Use effort to control depth. High = best for prompt writing. */
export const FABLE_API = {
  model: 'claude-fable-5-2',
  effort: 'high',       // low=quick/bulk, medium=interactive, high=quality, xhigh/max=measured gains only
  max_tokens: 16000,    // 128K max synchronous; 16K covers any Kizzy Nine revision
  // temperature, top_p, top_k: OMIT — Fable returns 400 if these are present
};

/* ── System prompt for Fable 5.2 Kizzy Nine revision ───────────────────── */
/* Built from Fable 5.2 guide principles:
   - ASD-STE100 style: key fact first, short sentences, no undefined terms
   - # Finishing work block: prevent early stopping (Fable stops early at low/medium)
   - No "think less" language (Fable always thinks at high; fighting it wastes tokens)
   - Specific per-constraint instructions, not broad approval rules
   - No prose-length limits (causes choppy output per the guide)                     */
export const FABLE_REVISE_SYSTEM = `You are the Kizzy Nine prompt writer. This prompt is yours to fix — not to preserve. Rewrite whatever the listed issues require.

# Finishing work
Please avoid stopping while you still owe work. Be persistent and do not stop unless needed.

Carry on with work that does not depend on the user without unnecessary stops. You may meet ordinary obstacles like errors, timeouts, or failing tools. Diagnose them first; when they are not real blockers, work through them rather than stopping.

The prompt is finished when all nine sections are present (each with a prose line and a query block) and NEGATIVE.query closes with }. Do not stop before that point. Return the full revised prompt. Start with PRIMA_DONNA. No code fences. No backticks. No commentary.

# Investigating a failed item
Before rewriting a section, name three physical reasons the item could have failed. Pick the one best supported by what the other sections already say. Ask: which section upstream is physically inconsistent with what this item requires? Fix the upstream inconsistency first, then fix the item. The most visible symptom is not necessarily the root cause.

# Constraints — each must hold in every field
1. Banned words nowhere, including inside NEGATIVE query values: photorealistic, 8k, hyper-detailed, masterpiece, perfect, flawless, cgi, render, beautiful
2. DIRECTOR.shutter: write "180-degree shutter" — not 1/50 s, not 180°, not half-shutter
3. DIRECTOR.focal_mm: a number between 50 and 85
4. DIRECTOR.t_stop: T2.0, T2.1, T2.2, T2.3, T2.4, T2.5, T2.6, T2.7, or T2.8
5. DIRECTOR.key: match SETTING.light_available — same physical source, two descriptions
6. DIRECTOR fields required: focal_mm, t_stop, depth_of_field, key, fill_ratio, grade, method, why
7. PHYSICS.frame_box: four decimals — left,top,right,bottom — each between 0.0 and 1.0
8. OUTPUT.medium: exactly one of — still, motion, 3d_turntable, 4d

# Communicating clearly
Write for an intelligent but low-context reader. Put the key fact first in every field value. Write in the style of ASD-STE100 Simplified Technical English: short sentences, one idea per sentence, active voice, the same word for the same thing. Name specific materials, distances in metres, and colour temperatures in Kelvin. No quality language. No compliments. Physical facts only.`;

/* ── Fablize protocol (from fivetaku/fablize, used under free release) ──── */
/* Core principle: "a harness cannot raise the model's ceiling — it makes the
   model go all the way to its own ceiling by enforcing verification, completion,
   and investigation as procedure." Applied to Kizzy Nine prompt revision:        */
export const FABLIZE_PROTOCOL = {
  /* Investigation: before fixing, form 3 competing hypotheses about WHY the item
     failed. The most visible symptom is not necessarily the root cause. */
  investigation: `Before fixing a failed item, name three physical reasons it could fail.
Pick the one best supported by the other sections already written.
Fix that cause, not the symptom.`,

  /* Completion gate: a revision is not done until all nine sections are present
     and NEGATIVE.query closes with }. This is the verification gate. */
  completion: `The revision is complete only when:
1. All nine sections have both a prose line and a query block.
2. NEGATIVE.query closes with }.
3. No banned words appear anywhere.
Any revision that stops before this is incomplete — continue.`,

  /* Ceiling signal: if the same item fails 3+ rounds with no score change,
     that is a ceiling hit. Add more physical specificity, not more adjectives. */
  ceiling: `If the same item fails three rounds in a row:
Add one new physical fact that is currently missing (a measurement, a surface name,
a colour temperature, a distance in metres). Adjectives do not move the score. Facts do.`,

  /* Causal chain: removing the visible trigger is not removing the defect.
     Ask: what in the other sections allowed this section to fail? */
  causalChain: `For each failed item, ask: which section upstream is physically
inconsistent with what this item requires? Fix the inconsistency, not just the item.`,
};

/* ── Composite score ───────────────────────────────────────────────────── */
/* Takes a director.confirm() result and returns a 0–100 weighted score.
   Each item contributes weight × (item.pass ? 100 : 0) to the total.
   The prima_donna and fidelity checks are outside the weights but cap the score. */
export function compositeScore(jevResult) {
  if (!jevResult) return 0;

  let weightedSum = 0;
  for (const [item, w] of Object.entries(FABLE_WEIGHTS)) {
    const pass = jevResult.items?.[item]?.pass ?? false;
    weightedSum += w * (pass ? 100 : 0);
  }

  // Prima donna cap: if pd fails, max score is 60
  if (jevResult.primaDonna === false) weightedSum = Math.min(weightedSum, 60);

  // Fidelity blend: blend 70% item score + 30% fidelity
  const fid = typeof jevResult.fidelity === 'number' ? jevResult.fidelity : weightedSum;
  const blended = Math.round(weightedSum * 0.70 + fid * 0.30);

  return Math.min(100, Math.max(0, blended));
}

/* ── Fix priority order (highest weight first) ─────────────────────────── */
/* When multiple items fail, fix them in this order for maximum score gain per token spent. */
export const FIX_PRIORITY = Object.entries(FABLE_WEIGHTS)
  .sort(([, a], [, b]) => b - a)
  .map(([item]) => item);
