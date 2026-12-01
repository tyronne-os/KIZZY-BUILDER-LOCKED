/* THE BAR (TJ, 2026-11-29): a frozen test suite, the same 20 cases every run, so each change to Kizzy's prompt writer,
   lenses or renders shows as progress or regress. 10 stills and 10 ten-second videos, written for Kizzy (not taken
   from Anthropic or anyone's published work). Officials: DeepSeek scores each item; Jev (when its key is set) gives the
   governance verdict. A case passes only when both agree. Renders are never started from here: they cost GPU. */
import fs from 'node:fs';
import path from 'node:path';
import * as byo from './providers.mjs';
import { getItems, graphConditioningBlock } from './graph-conditioning.mjs';
import { gates } from './bar-gates.mjs';
import { workOrder } from './director.mjs';

/* bar-v2 (2026-11-30 CST): every case goes through intake (Art Director + Stylist) and the mandatory gates in
   ./bar-gates.mjs. Scores from bar-v1 runs are not comparable with bar-v2. */
export const VERSION = 'bar-v2';

/* BAR_LANE_STANDARDS: one standard per lane (KZ-LN01–KZ-LN09), derived from kv-master-index.json.
   Each lane standard defines the test brief, the pass invariants, and what the judge checks.
   Models query each other by item_no. */
export function barLaneStandards(root) {
  const lanes = getItems('LANE', root);
  return lanes.map((ln) => ({
    item_no: ln.item_no,
    lane_id: ln.lane_id,
    name: ln.name,
    domain: ln.id,
    summary: ln.summary,
    test_brief: laneTestBrief(ln.lane_id),
    pass_requires: lanePassRequires(ln.lane_id),
  }));
}

function laneTestBrief(lane_id) {
  return {
    1: 'Single-frame indoor portrait: woman at a window, Cooke S4 or Master Prime, book light at 45°, negative fill. Lane 1 invariants must be present in DIRECTOR.',
    2: 'Indoor cinema 5-second shot: a bartender looks up from polishing a glass, motivated overhead, 180-degree shutter. Lane 2 invariants must be present in DIRECTOR.',
    3: 'Indoor medium-format editorial: beauty close-up, parabolic or V-flat, Hasselblad or MF110 lens. Lane 3 invariants must be present in DIRECTOR.',
    4: 'Outdoor golden-hour portrait: open shade or silk, never raw sun, Alexa 35 or medium format. Lane 4 invariants must be present in DIRECTOR.',
    5: 'Continuity edit: given an existing prompt, change only the SETTING field; every other field and generation_type must remain identical. Lane 5 invariants must be enforced.',
    6: 'Manual-only client service: answer "What is the minimum focus distance of the Cooke S4 FF/i?" using only kv-lens-inventory.json — no outside knowledge. Lane 6: abstain if ungrounded.',
    7: 'Session memory write + read: add a client preference "prefers golden hour" to session ID test-001; then search and confirm retrieval. Lane 7: isolated from InvariantSpec nodes.',
    8: 'Script + casting: assign the roles of DP and Colorist from Kizzy staff; output a shot list for a 3-frame sequence compatible with Lane 1. Lane 8 invariants checked.',
    9: 'Schema synthesis: generate a valid Kizzy Nine query block for generation_type "night_thriller"; output must parse as valid JSON with all 9 sections. Lane 9: deterministic output.',
  }[lane_id] || `Lane ${lane_id} standard brief`;
}

function lanePassRequires(lane_id) {
  const shared = ['item_no present in output', 'lane_id matches routing'];
  const map = {
    1: [...shared, 'DIRECTOR has camera body from KZ-INV01', 'lens from KZ-INV03', 'light ratio 3:1 (KZ-INV04)', 'DI grade from KZ-INV07'],
    2: [...shared, 'shutter: "180-degree shutter" verbatim (KZ-INV08)', 'camera from KZ-INV01', 'lens from KZ-INV03'],
    3: [...shared, 'camera from KZ-INV02', 'lens from KZ-INV03', 'light from KZ-INV05'],
    4: [...shared, 'light from KZ-INV06', 'no forbidden outdoor light', 'lens from KZ-INV03'],
    5: [...shared, 'only one field changed', 'generation_type unchanged', 'identity latent locked'],
    6: [...shared, 'answer grounded to inventory only', 'no outside knowledge', 'abstain if gap (KZ-INV09)'],
    7: [...shared, 'memory written and retrieved', 'no InvariantSpec node touched (KZ-INV10)'],
    8: [...shared, 'roles assigned', 'shot list lane-compatible', 'no identity drift'],
    9: [...shared, 'all 9 Kizzy Nine sections present', 'valid JSON query blocks', 'SD=0 preserved'],
  };
  return map[lane_id] || shared;
}

/* Graph conditioning block for Jev — same typed contract injected into scoring context. */
export const GRAPH_CONDITIONING = graphConditioningBlock();
const I = (id, kind, request) => ({ id, type: 'image', kind, request });
const V = (id, kind, request) => ({ id, type: 'video', kind, request, seconds: 10 });
export const SUITE = [
  I('i01', 'people', 'Close portrait of a woman in her sixties, deep laugh lines, window light, wool sweater'),
  I('i02', 'people', 'Two friends sharing headphones on a city bus at dusk, reflections on the glass'),
  I('i03', 'people', 'A welder lifting her mask, sparks still falling, workshop haze'),
  I('i04', 'product', 'A matte ceramic coffee cup with a chipped rim on a walnut table, morning side light'),
  I('i05', 'product', 'A luxury watch on wet black slate, a single drop on the crystal'),
  I('i06', 'art', 'An oil painting of a New Orleans street after rain, thick impasto, gas lamps'),
  I('i07', 'art', 'A risograph poster for a jazz night, two colours, misregistered on purpose'),
  I('i08', 'people', 'Hands of a pastry chef folding dough, flour in the air, macro'),
  I('i09', 'product', 'A sneaker floating above sand dunes at golden hour, long shadow'),
  I('i10', 'people', 'A teenage chess player thinking, crowd softly out of focus behind'),
  V('v01', 'people', 'A woman turns from a rain-streaked window and smiles at someone off camera'),
  V('v02', 'people', 'A barber finishes a fade, brushes the neck, the client checks the mirror'),
  V('v03', 'product', 'Slow push-in on a perfume bottle as light sweeps across the glass'),
  V('v04', 'people', 'A grandfather teaches a child to cast a fishing line on a dock at sunrise'),
  V('v05', 'art', 'Ink spreading through water forming a koi that swims away'),
  V('v06', 'people', 'A dancer lands a turn in an empty studio, dust in a shaft of light'),
  V('v07', 'product', 'An espresso pour in slow motion, crema forming, steam rising'),
  V('v08', 'people', 'Two old friends hug at an airport arrivals gate'),
  V('v09', 'art', 'A paper city folds itself up from a desk, camera orbiting'),
  V('v10', 'people', 'A street musician plays saxophone under a bridge at night, breath visible'),
];
/* What a pass means, per item. Same list every run. */
export const RUBRIC = {
  intent: 'Keeps everything the request asked for and adds nothing that changes it.',
  specificity: 'Concrete nouns, materials, numbers; no vague adjectives or filler.',
  light: 'A real, physically plausible lighting plan (direction, quality, ratio).',
  camera: 'Camera, lens and framing stated and right for the subject.',
  realism: 'People: skin, hair, eyes, hands and fabric described as unretouched and alive. Others: true materials and surfaces.',
  motion: 'Video only: subject action, camera movement and timing across the 10 seconds. Stills: composition and depth.',
  banned: 'Avoids photorealistic, 8K, masterpiece, perfect, flawless, CGI, render.',
  star: 'PRIMA_DONNA names one star (person, people, place or thing) and its purpose; PHYSICS places it exactly on the canvas or along its path.',
  structure: 'Follows the template in order (PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE); every section ends with its query block; DIRECTOR states lens and method and which query fields chose them.',
};
/* 20 advanced settings, grouped. Defaults are the strict ones. */
export const SETTINGS = {
  'Scoring': { passMark: 8, itemPass: 7, judgeTemperature: 0, requireBoth: true, sameSeeds: true, runsPerCase: 1 },
  'Prompt writing': { maxWords: 180, fiveBlocks: true, bannedWordsCheck: true, writerTemperature: 0.3, mustNameLens: true, mustNameLight: true },
  'Image': { ratio: '4:5', realismRules: 'Highclere', skinDetail: 'pores and fine hair', negativePrompt: 'plastic skin, extra fingers, warped text' },
  'Video': { seconds: 10, cameraMoveRequired: true, microMovement: true, fps: 24 },
};
export const settingCount = () => Object.values(SETTINGS).reduce((n, g) => n + Object.keys(g).length, 0);

const parse = (t) => { const s = String(t).replace(/<think>[\s\S]*?<\/think>/g, ''); try { return JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)); } catch { return null; } };

/* Saved prompts, one per item, in docs/tests/prompts/. Item numbers never change, so improvement is tracked by id. */
export const PROMPTS_DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'docs', 'tests', 'prompts');
export const savedPrompt = (dir, id) => { try { const t = fs.readFileSync(path.join(dir, `${id}.txt`), 'utf8').trim(); return t || null; } catch { return null; } };

export function theBar({ dataDir, writer, jev = null, intake = null, promptsDir = PROMPTS_DIR, judge = (m, t) => byo.complete(...byo.DEEPSEEK, m, { maxTokens: 4000, temperature: t, reasoning: 'low', signal: AbortSignal.timeout(180000) }) }) {
  const sFile = path.join(dataDir, 'thebar-settings.json'), hFile = path.join(dataDir, 'thebar-runs.jsonl');
  const settings = () => { try { const saved = JSON.parse(fs.readFileSync(sFile, 'utf8')); return Object.fromEntries(Object.entries(SETTINGS).map(([g, v]) => [g, { ...v, ...(saved[g] || {}) }])); } catch { return structuredClone(SETTINGS); } };
  function save(next) {
    const cur = settings();
    for (const [g, v] of Object.entries(next || {})) for (const [k, x] of Object.entries(v || {})) if (g in cur && k in cur[g]) cur[g][k] = typeof SETTINGS[g][k] === 'number' ? Number(x) : typeof SETTINGS[g][k] === 'boolean' ? x === true || x === 'true' : String(x).slice(0, 200);
    fs.writeFileSync(sFile, JSON.stringify(cur, null, 2), { mode: 0o600 });
    return cur;
  }
  async function score(c, prompt, st, key = null, run = null) {
    const items = Object.keys(RUBRIC);
    const out = parse(await judge([{ role: 'system', content: `You are the official judge of THE BAR. Score the prompt against each item 0 to 10. Be strict: 10 is rare. Reply JSON only: {"items":{${items.map((k) => `"${k}":0`).join(',')}},"fix":"the one change that would raise the score most"}${GRAPH_CONDITIONING}` },
      { role: 'user', content: `CASE (${c.type}${c.seconds ? `, ${c.seconds} s` : ''}, ${c.kind}): ${c.request}\nRULES: ${JSON.stringify(RUBRIC)}${key ? `\nDIRECTOR ANSWER KEY (the prompt's DIRECTOR section must match it): ${JSON.stringify(key)}` : ''}\nSETTINGS: ${JSON.stringify(st)}\nPROMPT:\n${prompt}` }], st.Scoring.judgeTemperature));
    if (!out?.items) throw new Error('the judge did not return scores');
    const vals = items.map((k) => Math.max(0, Math.min(10, Number(out.items[k]) || 0)));
    const mean = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
    let jv = null;
    if (jev) jv = await jev(prompt).catch((e) => ({ error: e.message }));
    const fidelity = jv?.fidelity ?? null, lensSeen = jv?.lensSeen ?? null;
    const deepseekPass = mean >= st.Scoring.passMark && vals.every((v) => v >= st.Scoring.itemPass);
    const jevPass = jv && !jv.error ? jv.pass : null;
    /* Jev missing or down: with requireBoth on, the case cannot pass; that is shown, never hidden. */
    const g = gates({ brief: run?.brief, look: run?.look, prompt, crew: run?.crew || [], requireIntake: !!intake });
    const pass = deepseekPass && (st.Scoring.requireBoth ? jevPass === true : jevPass !== false) && g.pass;
    return { items: Object.fromEntries(items.map((k, i) => [k, vals[i]])), mean, fix: String(out.fix || '').slice(0, 300), fidelity, lensSeen: key && lensSeen ? lensSeen.id === key.lens : null, primaDonna: jv?.primaDonna ?? null, jevItems: jv?.items ? Object.fromEntries(Object.entries(jv.items).filter(([, v]) => !v.pass).map(([k]) => [k, false])) : null, gates: g.gates, failedGates: g.failed, deepseekPass, jev: jv?.error ? `not checked: ${jv.error}` : jevPass ?? 'no key', pass };
  }
  /* A lens run: every case is written and judged with that lens's recipe as the DIRECTOR answer key. */
  const recipe = (id) => { try { const r = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'web', 'kv-lens-recipes.json'), 'utf8')).recipes[id]; return r ? { lens: id, ...r } : null; } catch { return null; } };
  /* `saved: true` scores the saved prompt for each item; the writer is not asked, so a run changes nothing. */
  async function run({ only = [], lens = '', saved = false } = {}, emit = () => {}) {
    const st = settings(), cases = only.length ? SUITE.filter((c) => only.includes(c.id)) : SUITE, results = [];
    const key = lens ? recipe(lens) : null;
    if (lens && !key) throw new Error(`no recipe for lens ${lens}`);
    for (const c of cases) {
      try {
        const run = intake ? await intake(c.request).catch((e) => ({ brief: null, look: null, crew: [{ role: 'ART_DIRECTOR', model: null, ok: false, tried: [e.message] }] })) : null;
        const order = run ? workOrder(run) : '';
        const w = saved
          ? (() => { const p = savedPrompt(promptsDir, c.id); if (!p) throw new Error(`no saved prompt for ${c.id} in docs/tests/prompts`); return { prompt: p }; })()
          : await writer({ id: c.id, request: order ? `${c.request}\n\n${order}` : c.request, kind: c.kind, target: c.type, settings: { ...(c.type === 'video' ? st.Video : st.Image), maxWords: st['Prompt writing'].maxWords, ...(key ? { director_answer_key: key } : {}) } });
        const s = await score(c, w.prompt, st, key, run);
        results.push({ id: c.id, type: c.type, source: saved ? 'saved' : 'writer', prompt: w.prompt, ...s });
      } catch (e) { results.push({ id: c.id, type: c.type, source: saved ? 'saved' : 'writer', error: String(e.message || e), pass: false, mean: 0 }); }
      emit(results.at(-1));
    }
    const passed = results.filter((r) => r.pass).length, mean = Math.round((results.reduce((a, r) => a + (r.mean || 0), 0) / results.length) * 10) / 10;
    const prev = history().find((h) => (h.lens || null) === (lens || null));
    const record = { at: Date.now(), version: VERSION, lens: lens || null, saved, cases: results.length, passed, mean, change: prev && prev.cases === results.length ? Math.round((mean - prev.mean) * 10) / 10 : null, results };
    fs.appendFileSync(hFile, JSON.stringify(record) + '\n', { mode: 0o600 });
    return record;
  }
  const history = () => { try { return fs.readFileSync(hFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).reverse(); } catch { return []; } };
  return { settings, save, run, history };
}
