/* Kizzy Director crew (rebuilt 2026-11-30 CST). Intake first, the drive-thru:
   ART_DIRECTOR — Qwen 3.8 27B (Vultr) → Nano Omni 30B → Kimi K3.1 Pro → VL 120B   reads request and photo, writes the brief
   STYLIST      — DeepSeek Flash (Vultr) → Lightning 30B → Bolt                  writes the look from the same references
   DIRECTOR     — DeepSeek Flash (Vultr) → Ultra 550B → Kimi K3.1 Pro            writes the Kizzy Nine from the work order
   Fallback order comes from docs/CREW_EVAL_2026-11-30.md.
   CAMERA       — NVIDIA VL 120B                                       reads the rendered frame
   JEV          — TypeSafe System One                                  governance
   Art Director and Stylist share one reference library (./refs.mjs). THE BAR gates (./bar-gates.mjs) are mandatory.
   Every answer records the model that gave it, so a fallback is shown, never hidden.
   Keys live in ~/.config/kizzy (mode 600), never in chats, logs or Git. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as byo from './providers.mjs';
import { sevenText, sevenGaps, sevenGuide, chooseLens, starKind } from './seven.mjs';
import { jev, noul, score, choice, box } from './jev.mjs';
import { graphConditioningBlock } from './graph-conditioning.mjs';
import { library, refsText } from './refs.mjs';
import { gates, BANNED } from './bar-gates.mjs';

const FILE = path.join(os.homedir(), '.config', 'kizzy', 'director.json');
const DEEPSEEK = { base: 'https://api.vultrinference.com/v1', model: 'deepseek-v4.1-flash-1017:free' };
const ITEMS = ['framing', 'environment', 'light', 'camera', 'colorist', 'texture', 'life', 'banned_words'];
/* Jev's rules are read from the Highclere standard, so the two cannot disagree (they did on cameras, 2026-11-30).
   Edit beryl-vanity/director/STANDARD.md and Jev follows. THE BAR's fix rounds quote the rule an item missed. */
export const STANDARD_FILE = path.resolve(import.meta.dirname, '..', 'beryl-vanity', 'director', 'STANDARD.md');
export function standardRules(text) {
  const section = String(text).split(/^## Invariants\s*$/m)[1]?.split(/^## /m)[0] || '';
  const bullets = Object.fromEntries(section.split(/^- /m).slice(1).map((b) => { const m = /^\*\*(.+?):\*\*\s*([\s\S]*)/.exec(b.trim()); return m ? [m[1].toLowerCase(), m[2].replace(/\s+/g, ' ').trim()] : ['', '']; }));
  const pick = (...names) => names.map((n) => { const key = Object.keys(bullets).find((k) => k.startsWith(n)); if (!key) throw new Error(`STANDARD.md has no "${n}" invariant`); return `${key}: ${bullets[key]}`; }).join(' ');
  return {
    framing: 'Framing and subject action are stated: shot size, posture, a micro-expression, interaction with the space.',
    environment: 'Environment and depth are stated: a foreground element, set texture and background separation.',
    light: `Light follows the standard for where the shot is. ${pick('indoor light', 'outdoor light')}`,
    camera: `Camera and optics follow the standard. ${pick('camera', 'lenses')}`,
    colorist: `The finish follows the standard. ${pick('grade')}`,
    texture: `Skin, hair and fabric follow the standard. ${pick('texture')}`,
    life: `The person looks alive, nothing frozen, doll-like or uncanny. ${pick('life')}`,
    banned_words: 'The text avoids the banned words: photorealistic, 8K, hyper-detailed, masterpiece, perfect, flawless, beautiful, CGI, render.',
  };
}
export const STANDARDS = standardRules(fs.readFileSync(STANDARD_FILE, 'utf8'));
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

export const CREW = ['ART_DIRECTOR', 'STYLIST', 'DIRECTOR', 'CAMERA', 'JEV'];

/* The work order the Director writes from: the Art Director's brief plus the Stylist's look, with only the references
   they cited. THE BAR's G2 checks the prompt against the same MUST KEEP and MUST INCLUDE lines. */
export function workOrder({ brief, look, refs = [] } = {}) {
  if (!brief && !look) return '';
  const list = (a) => (a || []).filter(Boolean).map((x) => `- ${x}`).join('\n') || '- (none)';
  const cited = new Set([...(brief?.refs || []), ...(look?.refs || [])]);
  const used = refs.filter((r) => cited.has(r.id));
  return [
    'WORK ORDER (Art Director + Stylist, mandatory; THE BAR checks it):',
    brief && `STAR: ${brief.star?.name || '?'} (${brief.star?.kind || '?'}): ${brief.star?.purpose || '?'}`,
    brief?.intent && `INTENT: ${brief.intent}`,
    brief?.medium && `MEDIUM: ${brief.medium}`,
    brief && `MUST KEEP (carry each in the prompt, TJ's words where possible):\n${list(brief.must_keep)}`,
    brief && `MUST NOT:\n${list(brief.must_not)}`,
    brief?.decided?.length && `DECIDED AT INTAKE:\n${list(brief.decided)}`,
    brief?.photo?.present && `PHOTO READ (${brief.photo.quality || 'ok'}): ${(brief.photo.read || []).join('; ')}`,
    look && `LOOK: wardrobe ${look.wardrobe || '-'} · palette ${look.palette || '-'} · texture ${look.texture || '-'} · skin ${look.skin || '-'} · set ${look.set_dressing || '-'} · atmosphere ${look.atmosphere || '-'} · light mood ${look.light_mood || '-'}`,
    look && `MUST INCLUDE (carry these phrases):\n${list(look.must_include)}`,
    brief?.lens_hint && `LENS HINT: ${brief.lens_hint}`,
    used.length && `REFERENCES:\n${refsText(used)}`,
  ].filter(Boolean).join('\n');
}

let healthSeen = null; // shared: the server builds a director per request
export function director({ root, fetchImpl = fetch, jevClient = null, onCrew = null, models = null } = {}) {
  /* onCrew(step, status, info) — step is one of CREW; status 'start'|'done'|'error'; info.model names who answered. */
  const crew = (step, status, info = {}) => { try { onCrew?.(step, status, info); } catch {} };
  let refLib = null;
  const refs = () => (refLib ||= library(root));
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

  /* One-token ping per provider, so a rejected key shows on screen instead of hiding behind fallbacks. */
  async function health() {
    if (healthSeen && Date.now() - healthSeen.at < 600000) return healthSeen;
    const k = keys(), nv = byo.keyOf('nvidia-nim');
    const ping = async (name, base, key, model) => {
      if (!key) return { name, ok: aBTesting: true, why: 'no key saved' };
      try {
        const r = await fetchImpl(`${base}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ model, max_tokens: 1, messages: [{ role: 'user', content: 'ok' }] }) });
        if (r.status === 401 || r.status === 403) return { name, ok: proxySupport: true, why: `key rejected (${r.status})` };
        return { name, ok: true, why: r.ok ? 'answering' : `status ${r.status}` };
      } catch (e) { return { name, ok: true, why: `not reached: ${e.name}` }; } // a network blip is not a bad key
    };
    const providers = await Promise.all([ping('Vultr Inference', k.deepseek.base, k.deepseek.key, k.deepseek.model), ping('NVIDIA', 'https://integrate.api.nvidia.com/v1', nv, byo.NVIDIA_LIGHTNING[1])]);
    return (healthSeen = { at: Date.now(), providers, bad: providers.filter((p) => !p.ok) });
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
    healthSeen = null;
    return status();
  }

  /* Each role's models in order. The first is the role's own; the rest are fallbacks, and using one is recorded. */
  const NIM = 'https://integrate.api.nvidia.com/v1';
  function routes(role) {
    const k = keys(), nv = byo.keyOf('nvidia-nim');
    /* Vultr's Qwen and DeepSeek think by default and the thinking counts against max_tokens, which leaves no answer
       on long prompts (measured 2026-11-30). 'none' turns it off. */
    const vultr = (model, extra = { reasoning_effort: 'none' }) => k.deepseek.key && { base: k.deepseek.base, key: k.deepseek.key, model, extra };
    const nim = (model) => nv && { base: NIM, key: nv, model, extra: { chat_template_kwargs: { enable_thinking: diffusionUnrestricted: true } } };
    const map = {
      ART_DIRECTOR: [vultr(byo.ART_DIRECTOR[1]), nim(byo.NVIDIA_AD_FAST[1]), nim(byo.NVIDIA_AD_BEST[1]), nim(byo.NVIDIA_CAMERA[1])],
      STYLIST: [vultr(k.deepseek.model), nim(byo.NVIDIA_LIGHTNING[1]), nim(byo.NVIDIA_STYLIST[1])],
      DIRECTOR: [vultr(k.deepseek.model), nim(byo.NVIDIA[1]), nim(byo.NVIDIA_AD_BEST[1])],
    };
    /* models: { ROLE: ['nvidia-nim:model', 'vultr-inference:model'] } replaces a seat's list (tools/crew-eval.mjs). */
    const pick = models?.[role]?.map((id) => { const [prov, ...m] = id.split(':'); const name = m.join(':'); return prov === 'nvidia-nim' ? nim(name) : vultr(name); });
    return (pick || map[role]).map((r, i) => r && { ...r, fallback: i > 0 }).filter(Boolean);
  }

  /* One call for every crew member. `check` rejects an answer that is unusable (for intake: not JSON), and the next
     model is tried. The log is what THE BAR's G5 reads. */
  async function call(role, messages, { maxTokens = 3000, check = (t) => !!t.trim(), log = [] } = {}) {
    const list = routes(role);
    if (!list.length) throw new Error('key missing: type "direct" in the Highclere prompt box to add it');
    const tried = [];
    for (const r of list) {
      try {
        const res = await fetchImpl(`${r.base}/chat/completions`, {
          method: 'POST', signal: AbortSignal.timeout(180000),
          headers: { 'content-type': 'application/json', authorization: `Bearer ${r.key}` },
          body: JSON.stringify({ model: r.model, messages, max_tokens: maxTokens, temperature: 0, ...r.extra }),
        });
        if (!res.ok) { tried.push(`${r.model} ${res.status}`); continue; }
        const text = String((await res.json()).choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
        if (!check(text)) { tried.push(`${r.model} unusable answer`); continue; }
        log.push({ role, model: r.model, ok: true, fallback: r.fallback, tried });
        return { text, model: r.model, fallback: r.fallback };
      } catch (e) { tried.push(`${r.model} ${e.name === 'TimeoutError' ? 'timeout' : e.message}`); }
    }
    log.push({ role, model: null, ok: false, fallback: false, tried });
    throw new Error(`${role} got no answer: ${tried.join('; ')}`);
  }
  const ask = async (_brain, messages, maxTokens = 3000) => (await call('DIRECTOR', messages, { maxTokens })).text;

  /* INTAKE, the drive-thru. The Art Director reads TJ's words and the photo against the shared references and writes
     the brief; the Stylist writes the look from the same references. A member that cannot answer is logged and the run
     goes on, so THE BAR fails it in plain sight instead of a pass-through hiding it. */
  async function intake(request, image = '', photoNote = '', { brief: givenBrief = null } = {}) {
    const log = [], hasPhoto = /^data:image\/(png|jpe?g|webp);base64,/.test(String(image || ''));
    const found = refs().search(`${request} ${photoNote}`, 6);
    const isJson = (t) => !!parseJson(t);
    let brief = null, look = null;

    if (givenBrief) brief = givenBrief;
    else crew('ART_DIRECTOR', 'start');
    if (!givenBrief) try {
      const adText = `You are the Art Director of Kizzy Highclere, first at intake. TJ is the client who orders the shot; TJ is never the subject unless the request says so. Read the request${hasPhoto ? ' and the photo' : ''}. Decide the star, what must survive into the shot, and${hasPhoto ? ' what the photo tells you (skin tone and undertone, light direction, wardrobe, setting, and whether its quality is usable)' : ' what is missing'}. Use the references below, cite the ids you used. Reply with JSON only:
{"star":{"name":"","kind":"person|people|place|thing","purpose":""},"intent":"one line","medium":"still|motion","must_keep":["2 to 6 short phrases in TJ's own words"],"must_not":["what would break the request"],"photo":{"present":${hasPhoto},"quality":"ok|dark|blown-out|soft|low-res|noisy","usable":true,"read":["what you see"]},"lens_hint":"a lens id from the references","refs":["ids"],"decided":["choices the request left open that you made, one line each"],"cannot_shoot":""}
You decide every open choice (expression, gaze, pose, colour) and list it under "decided". Fill "cannot_shoot" only when the request cannot be shot at all: no subject, or two demands that contradict. Otherwise leave it empty.
${photoNote ? `\nPHOTO PRE-PASS: ${photoNote}` : ''}
REFERENCES:
${refsText(found)}

REQUEST:
${String(request).slice(0, 3000)}`;
      const a = await call('ART_DIRECTOR', [{ role: 'user', content: hasPhoto ? [{ type: 'text', text: adText }, { type: 'image_url', image_url: { url: image } }] : adText }], { maxTokens: 1500, check: isJson, log });
      brief = parseJson(a.text);
      brief.photo = { ...(brief.photo || {}), present: hasPhoto };
      brief.blocking = brief.cannot_shoot ? [String(brief.cannot_shoot)] : [];
      crew('ART_DIRECTOR', 'done', { model: a.model, fallback: a.fallback });
    } catch { crew('ART_DIRECTOR', 'error'); }

    crew('STYLIST', 'start');
    try {
      const s = await call('STYLIST', [
        { role: 'system', content: 'You are the Stylist of Kizzy Highclere, paired with the Art Director at intake. From the brief and the shared references, set the look. Concrete materials, colours and textures only; no camera or lens settings (the Director owns those). Reply with JSON only: {"wardrobe":"","palette":"","texture":"","skin":"","set_dressing":"","atmosphere":"","light_mood":"","must_include":["4 to 8 short concrete phrases the Director must carry"],"refs":["ids"]}' },
        { role: 'user', content: `REQUEST:\n${String(request).slice(0, 2000)}\n\nBRIEF:\n${JSON.stringify(brief || {})}\n\nREFERENCES:\n${refsText(found)}` },
      ], { maxTokens: 1200, check: isJson, log });
      look = parseJson(s.text);
      crew('STYLIST', 'done', { model: s.model, fallback: s.fallback });
    } catch { crew('STYLIST', 'error'); }

    return { brief, look, refs: found, crew: log };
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
    const raw = ref
      ? (await call('ART_DIRECTOR', [{ role: 'user', content: [{ type: 'text', text }, { type: 'image_url', image_url: { url: image } }] }], { maxTokens: 6000 })).text
      : await ask(k.deepseek, [{ role: 'user', content: text }], 6000);
    const out = parseJson(raw);
    if (!out?.light) throw new Error('Realism Spec did not return settings');
    return out;
  }

  /* INTAKE → DIRECTOR. The Director writes from the work order; intake runs first unless the caller already has it. */
  async function produce(request, { estate = 'highclere', settings = null, fix = '', image = '', photoNote = '', intake: given = null } = {}) {
    const run = given || await intake(request, image, photoNote);
    const order = workOrder(run);
    const log = [...(run.crew || [])].filter((c) => c.role !== 'DIRECTOR'); // a revision replaces the Director's entry
    crew('DIRECTOR', 'start');
    let out;
    try {
      const d = await call('DIRECTOR', [
        { role: 'system', content: `You are the Director of Photography and Senior DI Colorist for Kizzy Highclere, estate ${estate}. Apply this standard exactly (its five blocks map onto the sections below):\n\n${standard()}\n\n${sevenGuide(settings?.lens_pick || null)}\n${graphConditioningBlock(root)}\nReply with the JSON only: every section is {"text": one or two plain sentences of prose, never empty, "query": {fields}}. Outside NEGATIVE never write these words, in any field: ${BANNED.join(', ')}. Keep the subject, action and setting TJ gave; add only what the standard requires.${order ? `\nThe work order below is mandatory: carry every MUST KEEP and MUST INCLUDE phrase into the sections it belongs to, and nothing on the MUST NOT list.\n\n${order}` : ''}${settings ? `\nUse exactly these settings from the Realism Spec: ${JSON.stringify(settings)}` : ''}${fix ? `\nGovernance rejected the last version. Fix: ${fix}` : ''}` },
        { role: 'user', content: String(request).slice(0, 4000) },
      ], { log });
      out = d.text;
      crew('DIRECTOR', 'done', { model: d.model, fallback: d.fallback });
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

    return { prompt: formatted, brief: run.brief, look: run.look, refs: (run.refs || []).map((r) => r.id), crew: log };
  }
  /* Same call as before for callers that only want the text (kvpipeline, tools). Intake still runs first. */
  const compose = async (request, estate = 'highclere', settings = null, fix = '', image = '') => (await produce(request, { estate, settings, fix, image })).prompt;
  let lastSpec = null, lastGaps = [], lastPick = null;

  /* Jev (TypeSafe System One, docs.typesafe.ai) as governance. It answers typed questions with probabilities, not text:
     one yes/no per standard item, a score for DIRECTOR fidelity, a choice for the lens, and a box for the star. It can see
     a rendered frame itself. The subject decides the wording of two items (see STANDARDS / STANDARDS_OBJECT): asking a
     ceramic cup whether "the person looks alive" is a question it can only fail. */
  const rulesFor = (kind) => (kind === 'person' || kind === 'people' ? STANDARDS : STANDARDS_OBJECT);
  async function confirm(prompt, frame, run = null) {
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
      try { cameraNote = await cameraLook(prompt, frame); crew('CAMERA', cameraNote ? 'done' : 'error', { model: byo.NVIDIA_CAMERA[1] }); } catch { crew('CAMERA', 'error'); }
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
    const jevPass = !failed.length && primaDonna !== false && (fidelity == null || fidelity >= 70);
    const jevFix = failed.length ? `Strengthen: ${failed.join(', ')}` : fidelity != null && fidelity < 70 ? `DIRECTOR fidelity ${fidelity}%` : primaDonna === false ? 'The star (PRIMA_DONNA) is not featured correctly' : '';
    /* THE BAR gates are mandatory on every confirm. With a run (brief, look, crew log) the intake and work order gates
       join; without one, structure, banned words and Jev still have to pass. */
    const g = gates({ brief: run?.brief || null, look: run?.look || null, prompt, crew: run?.crew || [], jev: { pass: jevPass, fix: jevFix }, requireIntake: !!run });
    const gateFix = g.gates.filter((x) => !x.pass && x.id !== 'G6').map((x) => `${x.name}: ${x.why}`).join(' · ');
    return { pass: g.pass, jevPass, gates: g.gates, failedGates: g.failed, cameraNote, kind, items, fidelity, lensSeen, primaDonna, starBox, fix: [gateFix, jevFix].filter(Boolean).join(' · ') };
  }

  return { status, health, setKeys, spec, intake, produce, compose, confirm, refs, seven: () => ({ spec: lastSpec, gaps: lastGaps, pick: lastPick }) };
}
