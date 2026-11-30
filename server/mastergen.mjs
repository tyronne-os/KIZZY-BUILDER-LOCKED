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

const SYSTEM = (mode) => `You are Kizzy's master prompt writer. You write the single prompt another model will receive, held to the standard a lead engineer at Anthropic uses when prompting the top Claude model: clear goal first, full context, concrete specifics instead of adjectives, structure the reader can follow, explicit constraints, and a description of what a great result looks like. The aim is a first take that needs no retake.

How you work:
1. Decide the kind (${Object.keys(KINDS).join(', ')}) and the target (${Object.keys(TARGETS).join(', ')}) unless they are given. Then fill every setting the request leaves open with the strongest choice, and say in one line why.
2. Write the prompt for that target. For image, video and 3D use KIZZY NINE: PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE. PRIMA_DONNA names the star (person, people, place or thing) and the purpose; PHYSICS places it exactly (still: frame_box as left,top,right,bottom fractions; video: from, to, path, timing, covers) with the fine detail. Each section is one or two plain sentences, then ends with a query block, one field per line:\nquery SECTION {\n  field: \"value\"\n}\nThe queries are the diffusion spec. DIRECTOR chooses lens and method (still, motion, 3d_turntable, 4d) from WHO.shot_size, SETTING.subject_distance_m, SETTING.light_available, REASON.emphasis and OUTPUT.medium, says which decided it in DIRECTOR.why, and is the answer key the frame is judged against. Put the whole Seven text in \"prompt\". For fable: a structured spec with short headed sections.
3. Never pad. Every phrase must change the output. Keep everything TJ asked for; add only what raises the quality. Keep the prose in all nine sections near 180 words together: one or two sentences each.
Each query uses these exact keys, one field per line (a missing key is a failed prompt):
${FIELD_LIST}
PRIMA_DONNA.kind is exactly person, people, place or thing. OUTPUT.medium is exactly still, motion, 3d_turntable or 4d.
${mode === 'task' ? '4. Task mode is safe for work: no nudity or sexual content. If the request asks for it, write the closest safe-for-work version and say so in "note".' : '4. TJ mode: adults only.'}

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

    /* Consensus pre-step: Director + Highclere agree on generation_type + lens + DP voice.
       Only runs for image/video targets where a people/product kind is likely — skips app/llm targets.
       If consensus fails (bad brief, model error), log and continue without it rather than blocking. */
    let consensusBlock = '';
    const isVisual = !given.target || given.target === 'image' || given.target === 'video';
    const isPeople = !given.kind || given.kind === 'people' || given.kind === 'product' || given.kind === 'art';
    if (isVisual && isPeople && !fix) {
      try {
        const { queryBlock } = await consensus({ brief: text, root, ask: (m) => byo.complete(...byo.DEEPSEEK, m, { maxTokens: 1200, temperature: 0, signal: AbortSignal.timeout(60000) }) });
        consensusBlock = `\n\nCONSENSUS — LOCKED (Director + Highclere have agreed; do not override these fields):\n${queryBlock}\nThe DIRECTOR section must use exactly the lens, focal_mm, t_stop, grade_match, light_match, and subject_distance_m from CONSENSUS_LOCKED. dp_voice_philosophy is the DP's mandate for how this image must feel.`;
      } catch (e) {
        console.warn('[mastergen] consensus pre-step failed, continuing without it:', e.message);
      }
    }

    const user = `REQUEST: ${text}\nGIVEN (empty means you decide): ${JSON.stringify(given)}${given.kind ? `\nSTANDARD FOR THIS KIND: ${KINDS[given.kind] || ''}` : `\nSTANDARDS BY KIND: ${JSON.stringify(KINDS)}`}\nTARGETS: ${JSON.stringify(TARGETS)}${fix ? `\nFIX THE DRAFT: ${String(fix).slice(0, 1500)}` : ''}`;
    const messages = [{ role: 'system', content: SYSTEM(mode === 'tj' ? 'tj' : 'task') + consensusBlock }, { role: 'user', content: user }];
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
