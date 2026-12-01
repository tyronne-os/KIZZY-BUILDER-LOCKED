/* Kizzy Director (2026-11-30 CST): Four-member crew for Kizzy Highclere.
   DIRECTOR  — nvidia/nemotron-3-ultra-550b-a55b        writes the master prompt
   STYLIST   — mistralai/mistral-large-4-1t-a52b        refines texture and atmosphere
   CAMERA    — nvidia/nemotron-3.5-super-vl-120b-a12b   looks at the rendered frame
   JEV       — TypeSafe System One                      governance check
   Keys live in ~/.config/kizzy (mode 600), never in chats, logs or Git. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as byo from './providers.mjs';
import { sevenText, sevenGaps, sevenGuide, chooseLens, starKind } from './seven.mjs';
import { jev, noul, score, choice, box } from './jev.mjs';
import { graphConditioningBlock } from './graph-conditioning.mjs';

const FILE = path.join(os.homedir(), '.config', 'kizzy', 'director.json');
const DEEPSEEK = { base: 'https://api.vultrinference.com/v1', model: 'deepseek-v4.1-flash-1017:free' };
const ITEMS = ['framing', 'environment', 'light', 'camera', 'colorist', 'texture', 'life', 'banned_words'];
/* Jev's own wording for each standard item. THE BAR's fix rounds quote the rule an item missed, so the writer is told
   what to change rather than only the item's name. */
export const STANDARDS = {
  framing: 'Framing and subject action are stated: shot size, posture, a micro-expression, interaction with the space.',
  environment: 'Environment and depth are stated: a foreground element, set texture and background separation.',
  light: 'Light follows the standard: diffused key with negative fill around 3:1 to 4:1 indoors; outdoors silk, open shade or golden hour, never raw overhead sun.',
  camera: 'Camera and optics follow the standard: cinema camera, 50 to 85 mm prime at T2.0 to T2.8, 180-degree shutter.',
  colorist: 'The finish follows the standard: print-emulation grade, no clipping, true skin undertones, fine organic grain, no hyper-HDR or synthetic sharpening.',
  texture: 'Skin, hair and fabric look unretouched: visible pores, individual hair strands, fabric weave, no waxy or oily sheen.',
  life: 'The person looks alive: a small involuntary movement or natural expression, nothing frozen, doll-like or uncanny.',
  banned_words: 'The text avoids the banned words: photorealistic, 8K, hyper-detailed, masterpiece, perfect, flawless, beautiful, CGI, render.',
};
/* The same eight items for a star that is a place or a thing. "The person looks alive" and "skin, hair and fabric" can
   only be failed by a cup, a watch or a poster; those two items become what is true of an object instead. The item names
   stay the same, so THE BAR's columns and history mean the same thing for every case. */
export const STANDARDS_OBJECT = {
  ...STANDARDS,
  colorist: 'The finish follows the standard: print-emulation grade, no clipping, true material undertones, fine organic grain, no hyper-HDR or synthetic sharpening.',
  texture: 'Materials read true: surface sheen, wear, scratches, fibres or ink at the stated scale; no decal-flat or plastic sheen.',
  life: 'The star and its space read as real and used: believable weight, scale and imperfection; nothing frozen, toy-like or synthetic.',
};

const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };
const write = (d) => { fs.mkdirSync(path.dirname(FILE), { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2), { mode: 0o600 }); };

export function parseJson(text) {
  const t = String(text).replace(/<think>[\s\S]*?<\/think>/g, '');
  try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; }
}

export function director({ root, fetchImpl = fetch, jevClient = null, onCrew = null } = {}) {
  /* onCrew(step, status) — 'step' is one of DIRECTOR|STYLIST|CAMERA|JEV, status is 'start'|'done'|'error' */
  const crew = (step, status) => { try { onCrew?.(step, status); } catch {} };
  const standard = () => fs.readFileSync(path.join(root, 'beryl-vanity', 'director', 'STANDARD.md'), 'utf8');
  const lensText = () => {
    try {
      const inv = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lens-inventory.json'), 'utf8'));
      return `Choose the lens by generation_type — it is a typed commitment, not an aesthetic preference. Lock the generation_type first, then all downstream fields resolve from it.\n\nLibrary (canonical: web/kv-lens-inventory.json):\n${inv.lenses.map((l) => `- ${l.name} [generation_type: ${l.generation_type}] (${l.use_when}): ${l.prompt_words.slice(0, 3).join('; ')}`).join('\n')}\n\ngeneration_types: ${inv.generation_types.join(', ')}.`;
    } catch { return ''; }
  };
  const keys = () => {
    const d = read();
    return {
      deepseek: { ...DEEPSEEK, key: d.deepseekKey || byo.keyOf('vultr-inference') },
      jev: { base: String(d.jevBase || 'https://api.typesafe.ai').replace(/\/$/, ''), model: d.jevModel || 'jev-latest', key: d.jevKey || '' },
    };
  };

  function status() {
    const k = keys();
    return { deepseek: !!k.deepseek.key, jev: !!k.jev.key, jevBase: k.jev.base, jevModel: k.jev.model };
  }

  function setKeys({ deepseekKey, jevKey, jevBase, jevModel }) {
    const d = read();
    const clean = (v) => String(v || '').trim();
    if (clean(deepseekKey)) d.deepseekKey = clean(deepseekKey);
    if (clean(jevKey)) d.jevKey = clean(jevKey);
    if (clean(jevBase)) {
      if (!/^https:\/\/[^\s/]+/.test(clean(jevBase))) throw new Error('the JEV address must start with https://');
      d.jevBase = clean(jevBase);
    }
    if (clean(jevModel)) d.jevModel = clean(jevModel);
    write(d);
    return status();
  }

  async function ask(brain, messages, maxTokens = 3000) {
    const nvKey = byo.keyOf('nvidia-nim');
    if (!brain.key && !nvKey) throw new Error('key missing: type "direct" in the Highclere prompt box to add it');
    if (brain.key) {
      const r = await fetchImpl(`${brain.base}/chat/completions`, {
        method: 'POST', signal: AbortSignal.timeout(180000),
        headers: { 'content-type': 'application/json', authorization: `Bearer ${brain.key}` },
        body: JSON.stringify({ model: brain.model, messages, max_tokens: maxTokens, temperature: 0, reasoning_effort: 'low' }),
      });
      if (r.ok) return (await r.json()).choices?.[0]?.message?.content || '';
      if (!nvKey || ![401, 403, 429, 500, 502, 503, 504].includes(r.status)) throw new Error(`DeepSeek answered ${r.status}`);
    }
    /* DIRECTOR — Ultra 550B; thinking off so the full budget goes to output. */
    const r = await fetchImpl('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST', signal: AbortSignal.timeout(180000),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${nvKey}` },
      body: JSON.stringify({ model: byo.NVIDIA[1], messages, max_tokens: maxTokens, temperature: 0, chat_template_kwargs: { enable_thinking: false } }),
    });
    if (!r.ok) throw new Error(`DIRECTOR answered ${r.status}`);
    return (await r.json()).choices?.[0]?.message?.content || '';
  }

  /* STYLIST — DeepSeek Flash: refines texture, atmosphere and sensory language without touching technical specs. */
  async function stylize(prompt) {
    const k = keys();
    if (!k.deepseek.key) return prompt;
    try {
      const r = await fetchImpl(`${k.deepseek.base}/chat/completions`, {
        method: 'POST', signal: AbortSignal.timeout(90000),
        headers: { 'content-type': 'application/json', authorization: `Bearer ${k.deepseek.key}` },
        body: JSON.stringify({
          model: k.deepseek.model, temperature: 0, max_tokens: 2000,
          messages: [
            { role: 'system', content: 'You are the Stylist for Kizzy Highclere. You receive a photographic prompt. Rewrite only the descriptive language — texture, fabric, skin tone, light quality, atmosphere, scent-like sensory cues. Keep every technical spec (camera, lens, f-stop, shutter, grade) word-for-word. Keep the section structure. Return the full prompt, nothing else.' },
            { role: 'user', content: String(prompt).slice(0, 4000) },
          ],
        }),
      });
      if (!r.ok) return prompt;
      return (await r.json()).choices?.[0]?.message?.content?.trim() || prompt;
    } catch { return prompt; } // stylist failure is non-fatal
  }

  /* CAMERA — VL 120B: looks at a rendered frame and reports what it actually sees vs the prompt. */
  async function cameraLook(prompt, frame) {
    const nvKey = byo.keyOf('nvidia-nim');
    if (!nvKey || !frame) return '';
    const r = await fetchImpl('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST', signal: AbortSignal.timeout(120000),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${nvKey}` },
      body: JSON.stringify({
        model: byo.NVIDIA_CAMERA[1], temperature: 0, max_tokens: 800, chat_template_kwargs: { enable_thinking: false },
        messages: [{ role: 'user', content: [
          { type: 'text', text: `Compare this rendered frame to the prompt below. Report:\n1. What the frame actually shows (3 sentences).\n2. What is missing or wrong vs the prompt (bullet list).\n3. One fix that would close the biggest gap.\n\nPROMPT:\n${String(prompt).slice(0, 2000)}` },
          { type: 'image_url', image_url: { url: frame } },
        ]}],
      }),
    });
    if (!r.ok) return '';
    return (await r.json()).choices?.[0]?.message?.content?.trim() || '';
  }

  /* Realism Spec: its only job is choosing the settings, from the words and from clues in the reference picture. */
  async function spec(request, image) {
    const k = keys();
    const text = `Choose the photographic settings for this shot under the standard below. Read clues from the words and, if given, the reference picture: indoor or outdoor, time of day and sun height, existing light direction, skin tone and undertone, hair, wardrobe fabric, setting. Reply with JSON only:
{"location":"indoor|outdoor","time_of_day":"","light":{"key":"","fill_ratio":"3:1","rim":"","diffusion":"","white_balance_k":5600},"camera":"","lens":"name from the library","lens_why":"one line: why this lens for this shot","lens_mm":65,"t_stop":"T2.0","shutter":"180-degree","grade":"","skin":"","texture":"","clues":["what you read from the picture or words"],"conflicts":["anything in the request that breaks the standard, and the fix"]}

STANDARD:
${standard()}

LENSES:
${lensText()}

REQUEST:
${String(request).slice(0, 4000)}`;
    const ref = /^data:image\/(png|jpe?g|webp);base64,/.test(image || '');
    const raw = await ask(k.deepseek, [{ role: 'user', content: ref ? [{ type: 'text', text }, { type: 'image_url', image_url: { url: image } }] : text }], 6000);
    const out = parseJson(raw);
    if (!out?.light) throw new Error('Realism Spec did not return settings');
    return out;
  }

  /* DIRECTOR → STYLIST: write the master prompt then refine its sensory language. */
  async function compose(request, estate = 'highclere', settings = null, fix = '', image = '') {
    const k = keys();
    crew('DIRECTOR', 'start');
    let out;
    try {
      out = await ask(k.deepseek, [
        { role: 'system', content: `You are the Director of Photography and Senior DI Colorist for Kizzy Highclere, estate ${estate}. Apply this standard exactly (its five blocks map onto the sections below):\n\n${standard()}\n\n${sevenGuide(settings?.lens_pick || null)}\n${graphConditioningBlock(root)}\nReply with the JSON only. Keep the subject, action and setting TJ gave; add only what the standard requires.${settings ? `\nUse exactly these settings from the Realism Spec: ${JSON.stringify(settings)}` : ''}${fix ? `\nGovernance rejected the last version. Fix: ${fix}` : ''}` },
        { role: 'user', content: String(request).slice(0, 4000) },
      ]);
      crew('DIRECTOR', 'done');
    } catch (e) { crew('DIRECTOR', 'error'); throw e; }

    /* KIZZY SEVEN when the reply is the JSON; plain text passes through. */
    const specObj = parseJson(out);
    let formatted;
    if (specObj?.WHO && specObj?.DIRECTOR) {
      lastSpec = specObj; lastGaps = sevenGaps(specObj);
      let recipes = {};
      try { recipes = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lens-recipes.json'), 'utf8')).recipes; } catch {}
      lastPick = chooseLens(specObj, recipes);
      formatted = sevenText(specObj);
    } else {
      formatted = out.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    }

    /* STYLIST: refine sensory language. */
    crew('STYLIST', 'start');
    try {
      const refined = await stylize(formatted);
      crew('STYLIST', 'done');
      return refined;
    } catch { crew('STYLIST', 'error'); return formatted; }
  }
  let lastSpec = null, lastGaps = [], lastPick = null;

  /* Jev (TypeSafe System One, docs.typesafe.ai) as governance. It answers typed questions with probabilities, not text:
     one yes/no per standard item, a score for DIRECTOR fidelity, a choice for the lens, and a box for the star. It can see
     a rendered frame itself. The subject decides the wording of two items (see STANDARDS / STANDARDS_OBJECT): asking a
     ceramic cup whether "the person looks alive" is a question it can only fail. */
  const rulesFor = (kind) => (kind === 'person' || kind === 'people' ? STANDARDS : STANDARDS_OBJECT);
  async function confirm(prompt, frame) {
    const k = keys();
    if (!k.jev.key && !jevClient) throw new Error('Jev key missing: type "direct" in the Highclere prompt box to add it');
    let lenses = [];
    try { lenses = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lens-inventory.json'), 'utf8')).lenses.slice(0, 10).map((l) => ({ id: l.id, name: l.name, words: l.prompt_words[0] || '' })); } catch {}
    const kind = starKind(prompt);
    const rules = rulesFor(kind);
    const image = /^data:image\/(png|jpe?g);base64,/.test(String(frame || ''));
    const questions = {
      ...Object.fromEntries(Object.entries(rules).map(([name, rule]) => [name, noul(image ? `In the rendered frame and its prompt: ${rule}` : rule)])),
      /* Graded and lens questions (Jev score and choice). The DIRECTOR section is the answer key. */
      prima_donna: noul(image ? 'Is the star named in the PRIMA_DONNA section the clear subject of this frame, featured the way its purpose asks?' : 'Does the prompt name one clear star in PRIMA_DONNA, state its purpose, and make every other section serve it?'),
      ...(image ? { star_box: box('Where is the star named in the PRIMA_DONNA section of the prompt?') } : {}),
      director_fidelity: score(image ? 'How faithfully does the rendered frame match the DIRECTOR section of its prompt (lens look, depth of field, light direction and ratio, grade)?' : 'How complete, exact and physically consistent is the DIRECTOR section of this prompt?',
        ['contradicts it', 'mostly misses it', 'partly matches', 'matches most items', 'matches every item exactly']),
      ...(lenses.length ? { lens_seen: choice(image ? 'Which lens does this frame look like it was shot on?' : 'Which lens does this prompt call for?', Object.fromEntries(lenses.map((l) => [l.id, `${l.name}: ${l.words}`]))) } : {}),
    };
    /* CAMERA: vision model looks at the frame first; its critique is prepended to Jev's state. */
    let cameraNote = '';
    if (image) {
      crew('CAMERA', 'start');
      try { cameraNote = await cameraLook(prompt, frame); crew('CAMERA', 'done'); } catch { crew('CAMERA', 'error'); }
    }
    crew('JEV', 'start');
    const J = jevClient ? jev({ client: jevClient }) : jev({ key: k.jev.key, base: k.jev.base, model: k.jev.model });
    const jevState = cameraNote ? `CAMERA REPORT:\n${cameraNote}\n\nPROMPT:\n${String(prompt).slice(0, 5500)}` : String(prompt).slice(0, 6000);
    const { answers } = await J.ask({ state: jevState, questions, frame: image ? frame : '' });
    crew('JEV', 'done');
    const fidelity = typeof answers.director_fidelity?.value === 'number' ? Math.round((answers.director_fidelity.value / 4) * 100) : null;
    const starBox = answers.star_box?.box || null; // compared with PHYSICS.frame_box by the caller
    const primaDonna = typeof answers.prima_donna?.yes === 'number' ? answers.prima_donna.yes >= 0.7 : null;
    const lensSeen = answers.lens_seen ? { id: answers.lens_seen.label, sure: answers.lens_seen.confidence ?? null } : null;
    const items = Object.fromEntries(ITEMS.map((i) => { const a = answers[i]; return [i, { pass: a?.pass === true, note: typeof a?.yes === 'number' ? `${Math.round(a.yes * 100)}% sure it meets the standard` : 'no answer' }]; }));
    const failed = ITEMS.filter((i) => !items[i].pass);
    return { pass: !failed.length && primaDonna !== false && (fidelity == null || fidelity >= 70), kind, items, fidelity, lensSeen, primaDonna, starBox, fix: failed.length ? `Strengthen: ${failed.join(', ')}` : fidelity != null && fidelity < 70 ? `DIRECTOR fidelity ${fidelity}%` : primaDonna === false ? 'The star (PRIMA_DONNA) is not featured correctly' : '' };
  }

  return { status, setKeys, spec, compose, confirm, seven: () => ({ spec: lastSpec, gaps: lastGaps, pick: lastPick }) };
}
