/* Kizzy Consensus (2026-11-30 CST): Director + Highclere conversation before the prompt is written.
   The Director proposes a generation_type and lens. Highclere confirms the optics pipeline supports it.
   Output is a locked ConsensusSpec — a typed query block injected into the writer's system prompt.
   The writer cannot ignore a typed schema contract. No model training needed: the graph does it.

   Flow:
     brief → Director turn (DeepSeek, fast) → proposed spec
           → Highclere turn (inventory validation) → confirmation
           → ConsensusSpec (locked) → mastergen injects into system prompt → Kizzy Nine prompt */

import fs from 'node:fs';
import path from 'node:path';
import { graphConditioningBlock } from './graph-conditioning.mjs';

/* Load the canonical inventory once per call. Each lens entry has:
   id, name, generation_type, use_when, do_not_use_when, dp_voice, focal_mm,
   t_stop_max, grade_match, light_match, subject_distance_m, optics */
function loadInventory(root) {
  return JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lens-inventory.json'), 'utf8'));
}

/* Format the inventory as a typed GraphQL index the Director reads before proposing.
   This is the knowledge injection — no fine-tuning, instant expertise at inference time. */
function inventoryAsIndex(inv) {
  const lines = [`# Lens Index — query by generation_type to lock the render path\n`];
  for (const l of inv.lenses) {
    lines.push(`## ${l.name} [generation_type: "${l.generation_type}"]`);
    lines.push(`id: "${l.id}"`);
    lines.push(`use_when: "${l.use_when}"`);
    lines.push(`do_not_use_when: "${l.do_not_use_when}"`);
    lines.push(`focal_mm: ${JSON.stringify(l.focal_mm)} | t_stop: "${l.t_stop_max}"`);
    lines.push(`grade_match: "${l.grade_match}"`);
    lines.push(`light_match: "${l.light_match}"`);
    lines.push(`subject_distance_m: ${l.subject_distance_m.min}–${l.subject_distance_m.max} m`);
    lines.push(`dp_voice: "${l.dp_voice.name} — ${l.dp_voice.philosophy.slice(0, 80)}..."`);
    lines.push('');
  }
  return lines.join('\n');
}

/* Director turn: given the brief, pick generation_type + lens. Returns a proposed ConsensusSpec. */
const DIRECTOR_SYSTEM = `You are the Director of Photography in a concentration of experts on one question: how this image looks.
${graphConditioningBlock()}

Your only job in this turn is to pick the generation_type and the lens from the index below, then fill the locked fields.
Reply with JSON only — no prose, no markdown:
{
  "generation_type": "one of the six types from the index",
  "lens_id": "exact id from the index",
  "focal_mm": integer,
  "t_stop": "T2.0 format",
  "grade_match": "exact stock name from index",
  "light_match": "exact setup from index",
  "white_balance_k": integer,
  "subject_distance_m": number,
  "why": "one sentence: what in the brief drove the generation_type choice"
}
Rules:
- generation_type is the FIRST decision. It locks everything else. Never pick a lens then find a generation_type.
- Pick the generation_type that matches the subject, distance, and mood in the brief.
- If the brief conflicts with the do_not_use_when of your chosen lens, say so in why and override.
- focal_mm must be one of the lens's listed focal lengths.`;

/* Highclere confirmation turn: validates the proposed spec against the inventory.
   Not a model call — the inventory IS the ground truth. Fast, free, deterministic. */
function highclereConfirm(proposed, inv) {
  const lens = inv.lenses.find((l) => l.id === proposed.lens_id);
  const errors = [];
  if (!lens) { errors.push(`lens_id "${proposed.lens_id}" not in inventory`); return { ok: false, errors }; }
  if (lens.generation_type !== proposed.generation_type) errors.push(`generation_type "${proposed.generation_type}" does not match lens "${lens.id}" which requires "${lens.generation_type}"`);
  if (!lens.focal_mm.includes(proposed.focal_mm)) errors.push(`focal_mm ${proposed.focal_mm} not in lens focal_mm ${JSON.stringify(lens.focal_mm)}`);
  if (!inv.generation_types.includes(proposed.generation_type)) errors.push(`generation_type "${proposed.generation_type}" not in inventory generation_types`);
  const confirmed = { ok: errors.length === 0, errors, lens };
  return confirmed;
}

/* Build the locked ConsensusSpec from a confirmed proposal + its lens record. */
function buildSpec(proposed, lens) {
  return {
    generation_type: proposed.generation_type,
    lens_id: lens.id,
    lens_name: lens.name,
    focal_mm: proposed.focal_mm,
    t_stop: proposed.t_stop || lens.t_stop_max,
    grade_match: proposed.grade_match || lens.grade_match,
    light_match: proposed.light_match || lens.light_match,
    white_balance_k: proposed.white_balance_k || (lens.white_balance_k || 5600),
    subject_distance_m: proposed.subject_distance_m || ((lens.subject_distance_m.min + lens.subject_distance_m.max) / 2),
    optics: lens.optics,
    dp_voice: lens.dp_voice,
    why: proposed.why || '',
  };
}

/* Render the locked ConsensusSpec as a typed GraphQL query block for injection into the writer's system prompt.
   The writer sees this as a typed contract it cannot override. */
export function specAsQueryBlock(spec) {
  return `query CONSENSUS_LOCKED {
  generation_type: "${spec.generation_type}"
  lens: "${spec.lens_name}"
  lens_id: "${spec.lens_id}"
  focal_mm: "${spec.focal_mm}"
  t_stop: "${spec.t_stop}"
  grade_match: "${spec.grade_match}"
  light_match: "${spec.light_match}"
  white_balance_k: "${spec.white_balance_k}"
  subject_distance_m: "${spec.subject_distance_m}"
  dp_voice_name: "${spec.dp_voice.name}"
  dp_voice_philosophy: "${spec.dp_voice.philosophy}"
  why: "${spec.why}"
}`;
}

/* Main export: run Director + Highclere consensus. Returns { spec, queryBlock, errors }.
   ask: async (messages) => string — DeepSeek or any model */
export async function consensus({ brief, root, ask }) {
  const inv = loadInventory(root);
  const index = inventoryAsIndex(inv);

  /* Director turn */
  const directorMessages = [
    { role: 'system', content: DIRECTOR_SYSTEM },
    { role: 'user', content: `BRIEF:\n${String(brief).slice(0, 2000)}\n\nLENS INDEX:\n${index}` },
  ];
  const raw = await ask(directorMessages);
  const clean = String(raw || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  let proposed;
  try { proposed = JSON.parse(clean.slice(clean.indexOf('{'), clean.lastIndexOf('}') + 1)); } catch { proposed = null; }
  if (!proposed?.generation_type || !proposed?.lens_id) {
    throw new Error(`Director turn did not return a valid spec. Raw: ${String(raw).slice(0, 200)}`);
  }

  /* Highclere confirmation turn — inventory validation, no model call */
  const { ok, errors, lens } = highclereConfirm(proposed, inv);
  if (!ok) {
    throw new Error(`Highclere rejected Director's proposal: ${errors.join('; ')}`);
  }

  /* Consensus reached: lock the spec */
  const spec = buildSpec(proposed, lens);
  const queryBlock = specAsQueryBlock(spec);
  return { spec, queryBlock, errors: [] };
}
