/**
 * THE BEAUTICIAN — Kizzy pipeline node
 * Runs in 10–20 s. Locks natural skin, hair, and nails before the render.
 * Injects hyper-realistic texture language and strips plastic/airbrushed defaults.
 * Position: fires after DIRECTOR, before OUTPUT.
 */

/* ── Knowledge base: skin micro-structure + subsurface + light interaction ── */
const SKIN_KB = {
  base_microstructure: [
    'microscopic skin pores', 'uneven pore density', 'fine vellus hair',
    'subtle sebum sheen', 'natural skin grain', 'peach fuzz on face',
  ],
  subsurface: [
    'realistic subsurface scattering', 'soft translucent skin',
    'light bleeding through thin tissue', 'blood vessels faintly visible under skin',
    'warm subsurface glow on ears and nose',
  ],
  surface_variation: [
    'natural skin texture', 'subtle expression lines',
    'micro-wrinkles around eyes and mouth', 'soft dermal irregularities',
    'lived-in skin', 'slightly denser pores on nose and cheeks',
    'softer texture on forehead', 'natural asymmetry in skin surface',
  ],
  lighting_interaction: [
    'soft directional light catching skin texture',
    'broken specular highlights on oily areas',
    'diffused subsurface glow',
  ],
  moisture_control: {
    dewy:  'dewy skin with soft specular break-up',
    matte: 'matte with subtle oil in T-zone',
    natural: 'natural moisture balance, slight sheen on cheekbones',
  },
  ethnicity_notes: {
    east_asian:   'fine tighter pores, luminous subsurface, low visible pore density, soft skin grain',
    south_asian:  'warm undertone subsurface, medium pore visibility, natural dermal depth',
    black:        'deep rich subsurface, strong melanin diffusion, natural sheen without over-gloss',
    caucasian:    'micro-creasing around eyes and mouth, visible vellus hair, variable pore density',
    latina:       'warm olive subsurface, medium pore structure, natural sebum balance',
    default:      'natural dermal grain, realistic pore distribution, soft subsurface glow',
  },
  negative_always: [
    'smooth skin', 'plastic skin', 'airbrushed', 'poreless', 'waxy',
    'overly perfect skin', 'artificial sheen', 'uniform texture', 'doll skin', 'CGI skin',
  ],
};

const HAIR_KB = {
  positive: [
    'individual hair strands', 'natural hair texture', 'realistic hair sheen',
    'flyaway strands', 'natural roots', 'slight frizz or wave', 'hair volume variation',
    'light catching individual strands', 'natural part line', 'scalp visible at roots',
  ],
  negative: [
    'plastic hair', 'helmet hair', 'perfect hair', 'uniform hair color', 'CGI hair',
    'painted hair', 'flat hair', 'unrealistic shine',
  ],
};

const NAILS_KB = {
  positive: [
    'natural nail sheen', 'realistic nail cuticle', 'subtle nail surface texture',
    'natural nail color', 'slight nail ridge', 'skin around nail bed visible',
  ],
  negative: [
    'plastic nails', 'perfect nails', 'unrealistic nail gloss', 'CGI nails',
  ],
};

/**
 * buildBeauticianBlock(context)
 * context: { skin_tone?, moisture?, shot_type? }
 * Returns { positive: string, negative: string }
 */
export function buildBeauticianBlock(context = {}) {
  const { skin_tone = 'default', moisture = 'natural', shot_type = 'portrait' } = context;

  const isCloseUp = /close.?up|macro|portrait|face|head/i.test(shot_type);

  // Positive stack — always include base + subsurface; add close-up extras if needed
  const pos = [
    ...SKIN_KB.base_microstructure,
    ...SKIN_KB.subsurface,
  ];

  if (isCloseUp) {
    pos.push(...SKIN_KB.surface_variation, ...SKIN_KB.lighting_interaction);
  }

  pos.push(
    SKIN_KB.moisture_control[moisture] || SKIN_KB.moisture_control.natural,
    SKIN_KB.ethnicity_notes[skin_tone] || SKIN_KB.ethnicity_notes.default,
  );

  pos.push(...HAIR_KB.positive);
  pos.push(...NAILS_KB.positive);

  // Negative stack
  const neg = [
    ...SKIN_KB.negative_always,
    ...HAIR_KB.negative,
    ...NAILS_KB.negative,
  ];

  return {
    positive: pos.join(', '),
    negative: neg.join(', '),
  };
}

/**
 * beauticianPrompt(existingPrompt, existingNegative, context)
 * Injects THE BEAUTICIAN language into existing prompt blocks.
 * Adds to positive, extends negative. Caps total injection to ~20 s budget.
 */
export function beauticianPrompt(existingPrompt = '', existingNegative = '', context = {}) {
  const block = buildBeauticianBlock(context);

  // Strip any existing plastic/airbrushed language from positive
  let cleanPrompt = existingPrompt
    .replace(/\b(smooth skin|plastic skin|airbrushed|poreless|waxy|doll skin)\b,?\s*/gi, '')
    .trim();

  const injected = `${cleanPrompt}, ${block.positive}`.replace(/^,\s*/, '');
  const negInjected = existingNegative
    ? `${existingNegative}, ${block.negative}`
    : block.negative;

  return { prompt: injected, negative: negInjected };
}

/**
 * BEAUTICIAN_SYSTEM_BLOCK — inject into Director / Writer system prompts
 */
export const BEAUTICIAN_SYSTEM_BLOCK = `
THE BEAUTICIAN — SKIN · HAIR · NAILS (10–20 s review)
You are THE BEAUTICIAN. Your only job is to make sure skin, hair and nails read as
photorealistic and lived-in before this prompt goes to render.

SKIN — ALWAYS include:
  microscopic skin pores, uneven pore density, fine vellus hair, subtle sebum sheen,
  natural skin grain, realistic subsurface scattering, soft translucent skin,
  light bleeding through thin tissue, natural dermal grain.

SKIN — ADD for close-ups / face hero:
  subtle expression lines, micro-wrinkles around eyes and mouth, soft dermal
  irregularities, lived-in skin, slightly denser pores on nose and cheeks,
  softer texture on forehead, natural asymmetry in skin surface.

SKIN — MOISTURE:
  Choose ONE: "dewy skin with soft specular break-up" | "matte with subtle oil in T-zone"
  | "natural moisture balance, slight sheen on cheekbones".

HAIR — ALWAYS include:
  individual hair strands, natural hair texture, flyaway strands, natural roots,
  light catching individual strands, scalp visible at roots.

NAILS — ALWAYS include:
  natural nail sheen, realistic nail cuticle, slight nail ridge, skin around nail bed visible.

NEGATIVE — ALWAYS remove these from the render prompt:
  smooth skin, plastic skin, airbrushed, poreless, waxy, overly perfect skin,
  artificial sheen, uniform texture, doll skin, CGI skin,
  plastic hair, helmet hair, perfect hair, plastic nails, perfect nails.

TIME BUDGET: complete your review in 10–20 seconds. Add or fix. Do not rewrite.
Return: BEAUTICIAN_POSITIVE: <additions> | BEAUTICIAN_NEGATIVE: <removals/blocks>
`.trim();
