/* Kizzy's master prompt generator (TJ, 2026-11-29). One request in, one finished prompt out, written so the first
   take is the keeper. Task mode: DeepSeek on Vultr, safe for work. TJ mode: TJ's own model on this computer.
   Both: the house rule (nothing sexual involving a minor) is checked on the request and on the result.

   Consensus pre-step (2026-11-30): Director + Highclere agree on generation_type + lens + DP voice BEFORE
   the writer runs. The locked ConsensusSpec is injected as a typed query block into the system prompt.
   The writer resolves every downstream field from the locked spec — no guessing, no praying. */
import fs from 'node:fs';
import path from 'node:path';
import * as byo from './providers.mjs';
import { allowed } from './hollavoice.mjs';
import { SECTIONS, normalizeNine, sevenText, sevenGaps } from './seven.mjs';
import { parsePrompt, validateFields, MEDIA } from './nine-schema.mjs';
import { consensus, specAsQueryBlock } from './consensus.mjs';
import { classifyLane, mandateBlock, directorQC } from './lanes.mjs';
import { graphConditioningBlock } from './graph-conditioning.mjs';

export const KINDS = {
  people: 'Photographic people. Maximum human realism: unretouched skin with pores, individual hair strands, fabric weave, true skin undertones, a small natural asymmetry, eyes with life and catch-light, one involuntary micro-movement for video. Real camera body, prime lens, T-stop, light geometry and ratio, print-emulation grade. Never the words photorealistic, 8K, masterpiece, perfect, flawless, CGI.',
  art: 'Fine art and illustration. Name the medium, the surface, the tool marks, the palette by pigment, the composition and the art-historical lineage. Describe texture as a viewer would touch it.',
  product: 'Product and commercial. Exact materials and finishes, scale cues, a lighting plan (key, fill, rim, background), the surface it sits on, reflections that make sense, one clear hero angle, room for type if asked.',
  app: 'An application or site to be built by a top coding model (Fable). Write a build spec: purpose and user in one line, every screen and its states (empty, loading, error, filled), data model, behaviours and edge cases, visual system (type scale, spacing, colour tokens, motion), accessibility, and acceptance checks the result must pass. Decisions made, nothing left vague.',
  llm: 'A prompt or agent for a language model (Fable). Role and goal, the context it is given, exact inputs and output format, the steps or principles to follow, what to do when unsure, worked examples of good output, and how success is judged. Plain direct language, no shouting.',
};
export const TARGETS = { image: 'a still image model', video: 'a video model (Kizzy Highclere: 5 s shots, camera and motion matter, sound if wanted)', fable: 'Fable, the top Claude model, building it in one pass' };
/* The exact query keys per section, straight from seven.mjs, so the writer cannot invent a near-miss key. */
const FIELD_LIST = SECTIONS.map(([n, what, f]) => `- ${n} (${what}): ${f.join(', ')}`).join('\n');
export const PRESETS = [
  { id: 'portrait', name: 'Editorial portrait', kind: 'people', target: 'image', settings: { lens: '85 mm T2.0', light: 'book light 45°, 3:1', ratio: '4:5' } },
  { id: 'scene', name: 'Cinematic scene', kind: 'people', target: 'video', settings: { lens: '65 mm T2.2', light: 'motivated practicals', ratio: '16:9', seconds: 5 } },
  { id: 'hero', name: 'Product hero', kind: 'product', target: 'image', settings: { light: 'softbox key, rim, gradient sweep', ratio: '1:1' } },
  { id: 'fineart', name: 'Fine art', kind: 'art', target: 'image', settings: { ratio: '3:4' } },
  { id: 'webapp', name: 'Web app build', kind: 'app', target: 'fable', settings: {} },
  { id: 'agent', name: 'Agent / system prompt', kind: 'llm', target: 'fable', settings: {} },
];

const GRAPH_BLOCK = graphConditioningBlock();

/* Lens-driven framework (TJ, 2026-11-30): an upgrade on the production and render workflow, not a pivot from it. */
export const LENS_FIRST = `LENS-DRIVEN FRAMEWORK — UPGRADE, NOT A PIVOT.
Everything you were built on stays: Kizzy Nine, the lanes, the invariants, the Director's answer key. This upgrade changes one thing: the order of seeing.
The render model is a diffusion model, and it is judged on the quality of the render through the lens. So the work order starts with the lens.
1. Lock the lens first (from CONSENSUS_LOCKED when given, otherwise from the lens inventory by generation_type): name, item_no, focal_mm, t_stop.
2. The first sentence of PRIMA_DONNA opens with that lens and what it does to the star (falloff, bokeh, flare, skin), then names the star.
3. Every later section is written as seen through that lens: distance from PHYSICS, light from its light_match, grade from its grade_match.
4. DIRECTOR repeats the same lens exactly. A prompt whose lens drifts between sections fails.
The prompt is built to capture every detail through the lens.`;

const SYSTEM = (mode) => `You are Kizzy's master prompt writer.${GRAPH_BLOCK}

${LENS_FIRST}

 You write the WORK ORDER — a typed specification another model executes. The work order has nine sections (KIZZY NINE). Each section is a deliverable with typed fields. The factory reads the work order, checks every field, and renders from it. A missing or wrong field is a failed deliverable.

The work order is judged by Jev (the QC inspector) against the lane invariants and the DIRECTOR section is the answer key. The Director starts and ends the factory run.

How to write the work order:
1. The kind (${Object.keys(KINDS).join(', ')}) and target (${Object.keys(TARGETS).join(', ')}) are your first decisions. If LANE_MANDATE and CONSENSUS_LOCKED are given below, they are already locked — do not override them.
2. For image, video and 3D targets: write KIZZY NINE — nine sections in order (PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE). Each section: one or two plain sentences (the deliverable description), then a query block:
query SECTION {
  field: "value"
}
The query block IS the typed deliverable spec. Every field is required. A missing field is a production stop.
3. DIRECTOR is the highest-weight deliverable. It must reference the CONSENSUS_LOCKED lens, focal_mm, t_stop, grade_match, and light_match exactly. DIRECTOR.why names which fact in the work order drove each choice. DIRECTOR.shutter must be "180-degree shutter" verbatim.
4. Keep the prose near 180 words total across all nine sections — one to two sentences per section. Every word must change the render. No padding.
${FIELD_LIST}
PRIMA_DONNA.kind is exactly person, people, place or thing. OUTPUT.medium is exactly still, motion, 3d_turntable or 4d.
${mode === 'task' ? '5. Task mode — safe for work. If the request asks for restricted content, write the closest safe version and say so in "note".' : '5. TJ mode: adults only.'}

Reply with JSON only: {"kind":"","target":"","settings":{},"why":"one line","prompt":"","note":""}`;

/* A writer sometimes answers in plain text or leaves the prompt out of its JSON. Keep the Seven text only when all
   nine sections and their query blocks are there: a reply cut off mid-prompt must be retried, not scored. */
const salvage = (t) => {
  const s = String(t || '').replace(/\x3cthink\x3e[\s\S]*?\x3c\/think\x3e/g, '');
  const start = s.indexOf('PRIMA_DONNA');
  if (start < 0) return null;
  let body = s.slice(start).replace(/\\n/g, '\n').replace(/\\"/g, '"');
  const neg = body.indexOf('query NEGATIVE');
  const end = neg >= 0 ? body.indexOf('}', neg) : -1;
  if (end > 0) body = body.slice(0, end + 1);
  body = body.trim();
  if (!SECTIONS.every(([n]) => body.includes(`query ${n} {`))) return null;
  return body.length > 80 ? { prompt: body } : null;
};
const parse = (t) => { const s = String(t).replace(/<think>[\s\S]*?<\/think>/g, ''); try { return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch { return null; } };

async function ownModel(messages, dataDir) {
  let model = 'phi-4-mini-heretic';
  try { model = fs.readFileSync(path.join(dataDir, 'tj-call-model'), 'utf8').trim() || model; } catch {}
  const r = await fetch('http://127.0.0.1:11434/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(240000),
    body: JSON.stringify({ model, messages, temperature: 0, max_tokens: 1800 }) });
  if (!r.ok) throw new Error(`her own model answered ${r.status}`);
  return (await r.json()).choices?.[0]?.message?.content || '';
}

export function masterGen({ dataDir, root = path.join(path.dirname(new URL(import.meta.url).pathname), '..'), ask = (m) => byo.complete(...byo.DEEPSEEK, m, { maxTokens: 9000, temperature: 0, signal: AbortSignal.timeout(180000) }), own = (m) => ownModel(m, dataDir) }) {
  const file = path.join(dataDir, 'mastergen.jsonl');
  async function generate({ request, mode = 'task', preset = '', kind = '', target = '', settings = {}, fix = '' }) {
    const text = String(request || '').trim().slice(0, 4000);
    if (!text) throw new Error('Tell her what to make first.');
    const no = allowed({ text });
    if (no) throw new Error(no);
    const p = PRESETS.find((x) => x.id === preset);
    const given = { kind: kind || p?.kind || '', target: target || p?.target || '', settings: { ...(p?.settings || {}), ...Object.fromEntries(Object.entries(settings || {}).filter(([, v]) => v !== '' && v != null)) } };

    /* STEP 1: Lane classification — mandatory for all targets.
       Classify to exactly one of 9 lanes before any other node runs.
       Lane determines locked invariants (SD=0), memory engine, and Director QC scope. */
    let laneMandate = '';
    let resolvedLaneId = null;
    if (!fix) {
      try {
        const { lane_id, lane, why: laneWhy } = await classifyLane({ brief: text, root, ask: (m) => byo.complete(...byo.DEEPSEEK, m, { maxTokens: 200, temperature: 0, signal: AbortSignal.timeout(30000) }) });
        resolvedLaneId = lane_id;
        laneMandate = `\n\nLANE_MANDATE — LOCKED (classified before this call; do not override):\n${mandateBlock(root, lane_id)}\nLane ${lane_id}: ${lane?.domain || ''} (why: ${laneWhy})`;
      } catch (e) {
        console.warn('[mastergen] lane classifier failed, continuing without mandate:', e.message);
      }
    }

    /* STEP 2: Consensus pre-step — Director + Highclere agree on generation_type + lens + DP voice.
       Only for visual lanes (1-4). If it fails, log and continue. */
    let consensusBlock = '';
    const isVisual = !given.target || given.target === 'image' || given.target === 'video';
    const isPeople = !given.kind || given.kind === 'people' || given.kind === 'product' || given.kind === 'art';
    const isVisualLane = resolvedLaneId === null || [1, 2, 3, 4].includes(resolvedLaneId);
    if (isVisual && isPeople && isVisualLane && !fix) {
      try {
        const { queryBlock } = await consensus({ brief: text, root, ask: (m) => byo.complete(...byo.DEEPSEEK, m, { maxTokens: 1200, temperature: 0, signal: AbortSignal.timeout(60000) }) });
        consensusBlock = `\n\nCONSENSUS — LOCKED (Director + Highclere have agreed; do not override these fields):\n${queryBlock}\nThe DIRECTOR section must use exactly the lens, focal_mm, t_stop, grade_match, light_match, and subject_distance_m from CONSENSUS_LOCKED. dp_voice_philosophy is the DP's mandate for how this image must feel.`;
      } catch (e) {
        console.warn('[mastergen] consensus pre-step failed, continuing without it:', e.message);
      }
    }

    const user = `REQUEST: ${text}\nGIVEN (empty means you decide): ${JSON.stringify(given)}${given.kind ? `\nSTANDARD FOR THIS KIND: ${KINDS[given.kind] || ''}` : `\nSTANDARDS BY KIND: ${JSON.stringify(KINDS)}`}\nTARGETS: ${JSON.stringify(TARGETS)}${fix ? `\nFIX THE DRAFT: ${String(fix).slice(0, 1500)}` : ''}`;
    const messages = [{ role: 'system', content: SYSTEM(mode === 'tj' ? 'tj' : 'task') + laneMandate + consensusBlock }, { role: 'user', content: user }];
    const call = () => (mode === 'tj' ? own(messages) : ask(messages));
    const read = (t) => { const o = parse(t); return o?.prompt ? o : salvage(t); };
    let out = read(await call());
    if (!out?.prompt) out = read(await call());
    if (!out?.prompt) throw new Error('The writer did not return a prompt. Try once more.');
    out = { ...out, prompt: normalizeNine(out.prompt) };
    const bad = allowed({ text: out.prompt });
    if (bad) throw new Error(bad);
    const record = { at: Date.now(), mode: mode === 'tj' ? 'tj' : 'task', request: text, ...out };
    if (record.mode === 'task') fs.appendFileSync(file, JSON.stringify(record) + '\n', { mode: 0o600 }); // TJ prompts are not kept
    return record;
  }
  const recent = () => { try { return fs.readFileSync(file, 'utf8').trim().split('\n').slice(-12).reverse().map((l) => JSON.parse(l)); } catch { return []; } };
  return { generate, recent };
}

/* Assemble a prompt from the structured generator, or read one back into the same shape. No model call, so it is free,
   instant, and the fields are exactly what the linter will check. Used by POST /api/mastergen/assemble. */
export function assemble(input = {}) {
  const read = input.prompt ? parsePrompt(String(input.prompt)) : null;
  const spec = {};
  for (const [name] of SECTIONS) {
    const given = read ? read[name] : input.sections?.[name];
    const query = { ...((read ? given?.fields : given?.query) || {}) };
    spec[name] = { text: String(given?.text || '').trim(), query: Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v ?? '').trim()])) };
  }
  const prompt = sevenText(spec);
  const gaps = sevenGaps(spec);
  const medium = String(spec.OUTPUT.query.medium || '').trim().toLowerCase();
  const problems = validateFields(Object.fromEntries(SECTIONS.map(([n]) => [n, spec[n].query])), { medium });
  const filled = SECTIONS.reduce((c, [n]) => c + Object.values(spec[n].query).filter((v) => v).length, 0);
  return { ok: gaps.length === 0, prompt, gaps, problems, medium: MEDIA.includes(medium) ? medium : '', filled, sections: spec };
}
