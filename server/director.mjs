/* Kizzy Director (2026-11-29 CST): DP and Senior DI Colorist for Kizzy Highclere, starting with Highclere.
   Two brains, two keys:
   - DeepSeek V4.1 Flash 1017 (Vultr Inference) writes the five-block prompt and reviews frames (it can see images).
   - Jev (TypeSafe System One), the governance check: it confirms or rejects against STANDARD.md.
   Keys live in ~/.config/kizzy (mode 600), never in chats, logs or Git. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as byo from './providers.mjs';
import { sevenText, sevenGaps, sevenGuide, chooseLens } from './seven.mjs';

const FILE = path.join(os.homedir(), '.config', 'kizzy', 'director.json');
const DEEPSEEK = { base: 'https://api.vultrinference.com/v1', model: 'deepseek-v4.1-flash-1017:free' };
const ITEMS = ['framing', 'environment', 'light', 'camera', 'colorist', 'texture', 'life', 'banned_words'];

const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };
const write = (d) => { fs.mkdirSync(path.dirname(FILE), { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2), { mode: 0o600 }); };

export function parseJson(text) {
  const t = String(text).replace(/<think>[\s\S]*?<\/think>/g, '');
  try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; }
}

export function director({ root, fetchImpl = fetch } = {}) {
  const standard = () => fs.readFileSync(path.join(root, 'beryl-vanity', 'director', 'STANDARD.md'), 'utf8');
  const lensText = () => {
    try {
      const d = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lenses.json'), 'utf8'));
      return `Choose the lens by what the shot needs. Library:\n${d.lenses.map((l) => `- ${l.name} (${l.use}): ${l.words}`).join('\n')}\nFocal lengths: ${Object.entries(d.focal_guide).map(([k, v]) => `${k} mm ${v}`).join('; ')}.`;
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
    if (!brain.key) throw new Error('key missing: type "direct" in the Highclere prompt box to add it');
    const r = await fetchImpl(`${brain.base}/chat/completions`, {
      method: 'POST', signal: AbortSignal.timeout(180000),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${brain.key}` },
      body: JSON.stringify({ model: brain.model, messages, max_tokens: maxTokens, temperature: 0, reasoning_effort: 'low' }), // TJ: zero, no drift
    });
    if (!r.ok) throw new Error(`${brain === keys().jev ? 'JEV' : 'DeepSeek'} answered ${r.status}`);
    return (await r.json()).choices?.[0]?.message?.content || '';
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

  /* DeepSeek as DP + colorist: rewrite a request into the five-block prompt, built on the Realism Spec's settings. */
  async function compose(request, estate = 'highclere', settings = null, fix = '') {
    const k = keys();
    const out = await ask(k.deepseek, [
      { role: 'system', content: `You are the Director of Photography and Senior DI Colorist for Kizzy Highclere, estate ${estate}. Apply this standard exactly (its five blocks map onto the sections below):\n\n${standard()}\n\n${sevenGuide(settings?.lens_pick || null)}\nReply with the JSON only. Keep the subject, action and setting TJ gave; add only what the standard requires.${settings ? `\nUse exactly these settings from the Realism Spec: ${JSON.stringify(settings)}` : ''}${fix ? `\nGovernance rejected the last version. Fix: ${fix}` : ''}` },
      { role: 'user', content: String(request).slice(0, 4000) },
    ]);
    /* KIZZY SEVEN when the reply is the JSON; plain text (an older or failing model) passes through as it was. */
    const spec = parseJson(out);
    if (spec?.WHO && spec?.DIRECTOR) {
      lastSpec = spec; lastGaps = sevenGaps(spec);
      let recipes = {};
      try { recipes = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lens-recipes.json'), 'utf8')).recipes; } catch {}
      lastPick = chooseLens(spec, recipes);
      return sevenText(spec);
    }
    return out.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  }
  let lastSpec = null, lastGaps = [], lastPick = null;

  /* Jev (TypeSafe System One, docs.typesafe.ai, checked 2026-11-29) as governance. It answers typed questions with
     probabilities, not text: one yes/no per standard item. It can see a rendered frame itself. */
  const RULES = {
    framing: 'Framing and subject action are stated: shot size, posture, a micro-expression, interaction with the space.',
    environment: 'Environment and depth are stated: a foreground element, set texture and background separation.',
    light: 'Light follows the standard: diffused key with negative fill around 3:1 to 4:1 indoors; outdoors silk, open shade or golden hour, never raw overhead sun.',
    camera: 'Camera and optics follow the standard: cinema camera, 50 to 85 mm prime at T2.0 to T2.8, 180-degree shutter.',
    colorist: 'The finish follows the standard: print-emulation grade, no clipping, true skin undertones, fine organic grain, no hyper-HDR or synthetic sharpening.',
    texture: 'Skin, hair and fabric look unretouched: visible pores, individual hair strands, fabric weave, no waxy or oily sheen.',
    life: 'The person looks alive: a small involuntary movement or natural expression, nothing frozen, doll-like or uncanny.',
    banned_words: 'The text avoids the banned words: photorealistic, 8K, hyper-detailed, masterpiece, perfect, flawless, beautiful, CGI, render.',
  };
  async function confirm(prompt, frame) {
    const k = keys();
    let lenses = [];
    try { lenses = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lenses.json'), 'utf8')).lenses.slice(0, 10); } catch {}
    if (!k.jev.key) throw new Error('Jev key missing: type "direct" in the Highclere prompt box to add it');
    const id = 'frame-7f3c';
    const image = /^data:image\/(png|jpe?g);base64,/.exec(frame || '');
    const body = {
      model: k.jev.model || 'jev-latest',
      state: { standard: standard(), prompt: String(prompt).slice(0, 6000), ...(image ? { rendered_frame: id } : {}) },
      questions: {
        ...Object.fromEntries(Object.entries(RULES).map(([name, rule]) => [name, { type: 'noul', instructions: image ? `In the rendered frame and its prompt: ${rule}` : rule }])),
        /* Graded and lens questions (Jev score and choice). The DIRECTOR section is the answer key. */
        prima_donna: { type: 'noul', instructions: image ? 'Is the star named in the PRIMA_DONNA section the clear subject of this frame, featured the way its purpose asks?' : 'Does the prompt name one clear star in PRIMA_DONNA, state its purpose, and make every other section serve it?' },
        ...(image ? { star_box: { type: 'box', instructions: 'Where is the star named in the PRIMA_DONNA section of the prompt?' } } : {}),
        director_fidelity: { type: 'score', instructions: image ? 'How faithfully does the rendered frame match the DIRECTOR section of its prompt (lens look, depth of field, light direction and ratio, grade)?' : 'How complete, exact and physically consistent is the DIRECTOR section of this prompt?',
          criteria: ['contradicts it', 'mostly misses it', 'partly matches', 'matches most items', 'matches every item exactly'] },
        ...(lenses.length ? { lens_seen: { type: 'choice', instructions: image ? 'Which lens does this frame look like it was shot on?' : 'Which lens does this prompt call for?', criteria: Object.fromEntries(lenses.map((l) => [l.id, `${l.name}: ${l.words}`])) } } : {}),
      },
      ...(image ? { assets: { [id]: { type: 'image', format: image[1], data_base64: frame.slice(image[0].length) } } } : {}),
    };
    const r = await fetchImpl(`${(k.jev.base || 'https://api.typesafe.ai').replace(/\/v1$/, '')}/v1/systemone`, {
      method: 'POST', signal: AbortSignal.timeout(120000),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${k.jev.key}`, ...(image ? { 'TypeSafe-Danger-Zone-Images': 'true' } : {}) },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`Jev answered ${r.status}`);
    const answers = (await r.json()).answers || {};
    const fidelity = typeof answers.director_fidelity?.score === 'number' ? Math.round((answers.director_fidelity.score / 4) * 100) : null;
    const box = answers.star_box?.box || null; // compared with PHYSICS.frame_box by the caller
    const primaDonna = typeof answers.prima_donna?.noul === 'number' ? answers.prima_donna.noul >= 0.7 : null;
    const lensSeen = answers.lens_seen ? { id: answers.lens_seen.choice, sure: answers.lens_seen.probabilities?.[answers.lens_seen.choice] ?? null } : null;
    const items = Object.fromEntries(ITEMS.map((i) => { const p = answers[i]?.noul; return [i, { pass: typeof p === 'number' && p >= 0.7, note: typeof p === 'number' ? `${Math.round(p * 100)}% sure it meets the standard` : 'no answer' }]; }));
    const failed = ITEMS.filter((i) => !items[i].pass);
    return { pass: !failed.length && primaDonna !== false && (fidelity == null || fidelity >= 70), items, fidelity, lensSeen, primaDonna, starBox: box, fix: failed.length ? `Strengthen: ${failed.join(', ')}` : fidelity != null && fidelity < 70 ? `DIRECTOR fidelity ${fidelity}%` : primaDonna === false ? 'The star (PRIMA_DONNA) is not featured correctly' : '' };
  }

  return { status, setKeys, spec, compose, confirm, seven: () => ({ spec: lastSpec, gaps: lastGaps, pick: lastPick }) };
}
