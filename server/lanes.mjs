/* Kizzy Lane Router (2026-11-30 CST): 1-of-9 routing mandate.
   Every request is classified to exactly one lane before any node runs.
   The lane determines locked invariants, memory engine, and Director QC scope.
   Zero fallback: unresolvable requests do not proceed.

   Architecture: kv-lane-schema.json is the authority; this file reads it.
   Director is QC supervisor at both ends for lanes 1-4 and 8. */

import fs from 'node:fs';
import path from 'node:path';

let _schema = null;
function loadSchema(root) {
  if (_schema) return _schema;
  _schema = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lane-schema.json'), 'utf8'));
  return _schema;
}

/* Format lanes as a compact decision table for the classifier prompt. */
function lanesAsIndex(schema) {
  return schema.lanes.map((l) =>
    `lane_id: ${l.lane_id} | ${l.node_id}\n  domain: ${l.domain}\n  director_qc: ${l.director_qc}\n  output_medium: ${l.output_medium}`
  ).join('\n\n');
}

/* Classifier system prompt. The model's only job is to return lane_id 1-9. */
const CLASSIFIER_SYSTEM = `You are the Kizzy lane classifier. Your only job is to classify the incoming request to exactly one of the 9 lanes below.

Rules:
- Classify to EXACTLY ONE lane. Zero fallback.
- Lane 1: indoor cinema still image (portrait, editorial, beauty — not video)
- Lane 2: indoor cinema VIDEO (5-second shot, motion)
- Lane 3: indoor editorial medium format (Hasselblad, cover, fashion still — not cinema)
- Lane 4: outdoor natural light (any format, exterior setting)
- Lane 5: edit/change ONE field in an EXISTING prompt (continuity — identity locked)
- Lane 6: product question, client service, manual lookup (text answer only, no image)
- Lane 7: memory read/write, session state, recall a previous prompt (no generation)
- Lane 8: cast a character, assign a role, build a shot list (production planning)
- Lane 9: system task — write a skill, update a schema, build a tool (not a prompt request)

If the request could be lane 1 or 2: pick 2 if the request mentions video, motion, or seconds; otherwise pick 1.
If the request is for an outdoor scene: pick 4 regardless of format.
Reply with JSON only: {"lane_id": integer, "why": "one sentence"}`;

/* Run the classifier — one fast DeepSeek call, max 200 tokens. */
export async function classifyLane({ brief, root, ask }) {
  const schema = loadSchema(root);
  const index = lanesAsIndex(schema);
  const messages = [
    { role: 'system', content: CLASSIFIER_SYSTEM },
    { role: 'user', content: `REQUEST: ${String(brief).slice(0, 1500)}\n\nLANE DEFINITIONS:\n${index}` },
  ];
  const raw = await ask(messages);
  const clean = String(raw || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  let result;
  try { result = JSON.parse(clean.slice(clean.indexOf('{'), clean.lastIndexOf('}') + 1)); } catch { result = null; }
  const lane_id = Number(result?.lane_id);
  if (!lane_id || lane_id < 1 || lane_id > 9) throw new Error(`Lane classifier could not resolve to 1-of-9. Raw: ${String(raw).slice(0, 200)}`);
  const lane = schema.lanes.find((l) => l.lane_id === lane_id);
  return { lane_id, lane, why: result?.why || '' };
}

/* Return the invariant nodes locked for a given lane_id. */
export function laneInvariants(root, lane_id) {
  const schema = loadSchema(root);
  const lane = schema.lanes.find((l) => l.lane_id === lane_id);
  if (!lane) return [];
  return lane.enforces_invariants.map((id) => ({ id, ...((schema.invariant_nodes || {})[id] || {}) }));
}

/* Return the full lane record for a lane_id. */
export function getLane(root, lane_id) {
  const schema = loadSchema(root);
  return schema.lanes.find((l) => l.lane_id === lane_id) || null;
}

/* Director QC check: does this lane require Director entry/exit check?
   Returns { entry: bool, exit: bool }. */
export function directorQC(root, lane_id) {
  const lane = getLane(root, lane_id);
  if (!lane) return { entry: false, exit: false };
  const qc = lane.director_qc;
  return { entry: qc === 'both_ends', exit: qc === 'both_ends' || qc === 'exit_only' };
}

/* Build the mandate block injected into any downstream system prompt.
   This is the typed contract that makes invariants non-negotiable. */
export function mandateBlock(root, lane_id) {
  const lane = getLane(root, lane_id);
  if (!lane) return '';
  const schema = loadSchema(root);
  const invNodes = lane.enforces_invariants.map((id) => {
    const node = (schema.invariant_nodes || {})[id];
    if (!node) return `  ${id}: locked`;
    const attrs = Object.entries(node).filter(([k]) => !['type', 'sd'].includes(k)).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('; ');
    return `  ${id}: { ${attrs} }`;
  }).join('\n');
  return `query LANE_MANDATE {
  lane_id: "${lane.lane_id}"
  domain: "${lane.domain}"
  director_qc: "${lane.director_qc}"
  memory_engine: "${lane.memory_engine}"
  enforced_invariants: [
${invNodes}
  ]
}
# These invariants are SD=0 (standard deviation zero) — they cannot drift. The model must resolve every field to exactly match them.`;
}
