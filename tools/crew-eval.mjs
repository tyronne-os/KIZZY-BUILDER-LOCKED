#!/usr/bin/env node
/* Crew evaluation (2026-11-30 CST): which model should sit in each crew seat. Every candidate gets the same inputs and
   is scored by fixed checks, never by its own opinion. Results go to docs/CREW_EVAL_<date>.md.
     node tools/crew-eval.mjs                 all seats
     node tools/crew-eval.mjs ART_DIRECTOR    one seat
   Free NVIDIA and Vultr subscription models only; nothing here starts a GPU or a paid image call. */
import fs from 'node:fs';
import path from 'node:path';
import { director } from '../server/director.mjs';
import { gates } from '../server/bar-gates.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const only = process.argv[2] || '';
const N = (m) => `nvidia-nim:${m}`, V = (m) => `vultr-inference:${m}`;
const SEATS = {
  ART_DIRECTOR: [V('qwen3.8-27b'), N('nvidia/nemotron-3.5-super-vl-120b-a12b'), N('google/gemma-3-12b-it'), N('google/gemma-3-4b-it'), N('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'), N('moonshotai/kimi-k3.1-pro'), N('nvidia/cosmos-reason2-8b')],
  STYLIST: [V('deepseek-v4.1-flash-1017:free'), N('nvidia/nemotron-3.5-bolt-e4b'), N('nvidia/nemotron-3.5-lightning-30b-a3b'), N('mistralai/mistral-large-4-1t-a52b'), N('z-ai/glm-5.3-flash'), N('minimaxai/minimax-m3.1-flash'), N('moonshotai/kimi-k3.1-pro'), N('stepfun-ai/step-5-preview')],
  DIRECTOR: [V('deepseek-v4.1-flash-1017:free'), N('nvidia/nemotron-3-ultra-550b-a55b'), N('mistralai/mistral-large-4-1t-a52b'), N('moonshotai/kimi-k3.1-pro'), N('z-ai/glm-5.3-flash'), N('minimaxai/minimax-m3.1-flash'), N('stepfun-ai/step-5-preview'), N('nvidia/nemotron-3.5-lightning-30b-a3b')],
};
/* The test shot: a real reference photo whose facts are known, and a request that differs from it on purpose. */
const REQUEST = 'Close portrait of the woman in the photo, laughing, window light, wool sweater';
const PHOTO = `data:image/jpeg;base64,${fs.readFileSync(path.join(ROOT, 'web', 'assets', 'kizzy-tj.jpg')).toString('base64')}`;
const FIXED_BRIEF = { star: { name: 'the woman', kind: 'person', purpose: 'a warm close portrait built on a real laugh' }, intent: REQUEST, medium: 'still', must_keep: ['close portrait', 'laughing', 'window light', 'wool sweater'], must_not: ['sunglasses'], photo: { present: true, quality: 'ok', usable: true, read: ['dark curly hair', 'pink flower behind the left ear', 'warm medium skin', 'orange floral top in the photo'] }, lens_hint: 'cooke_s4', refs: [], blocking: [] };
const FIXED_LOOK = { wardrobe: 'chunky cream wool sweater', palette: 'warm cream, muted orange', texture: 'thick wool weave, unretouched skin', skin: 'warm medium tone', set_dressing: 'linen curtain, window frame', atmosphere: 'quiet afternoon', light_mood: 'soft daylight', must_include: ['chunky cream wool sweater', 'linen curtain', 'pink flower behind the ear', 'unretouched skin'], refs: [] };
const CAMERA_WORDS = /\b(\d+\s?mm|t\/?\d|t2\.|f\/\d|shutter|iso|lens|aperture)\b/i;

const short = (id) => id.split(':').slice(1).join(':').split('/').pop();
const timed = async (fn) => { const t = Date.now(); try { return { ...(await fn()), ms: Date.now() - t }; } catch (e) { return { error: String(e.message || e).slice(0, 160), ms: Date.now() - t }; } };

async function artDirector(id) {
  const D = director({ root: ROOT, models: { ART_DIRECTOR: [id], STYLIST: [N('nvidia/nemotron-3.5-bolt-e4b')] } });
  return timed(async () => {
    const run = await D.intake(REQUEST, PHOTO, 'browser pre-pass: exposure ok');
    const b = run.brief;
    if (!b) throw new Error(run.crew.find((c) => c.role === 'ART_DIRECTOR')?.tried?.join('; ') || 'no brief');
    const read = (b.photo?.read || []).join(' ').toLowerCase();
    const checks = {
      json: true,
      kind_person: /person/.test(b.star?.kind || ''),
      not_tj: !/\btj\b/i.test(b.star?.name || ''),
      saw_flower: /flower/.test(read),
      saw_top: /orange|floral|top|sleeveless/.test(read),
      no_blocking: !(b.blocking || []).length,
      keeps_laugh: (b.must_keep || []).some((m) => /laugh/i.test(m)),
      keeps_window: (b.must_keep || []).some((m) => /window/i.test(m)),
      keeps_wool: (b.must_keep || []).some((m) => /wool|sweater/i.test(m)),
      cites_refs: (b.refs || []).length > 0,
    };
    return { checks, note: (b.photo?.read || []).slice(0, 2).join('; ') };
  });
}

async function stylist(id) {
  const D = director({ root: ROOT, models: { STYLIST: [id] } });
  return timed(async () => {
    const run = await D.intake(REQUEST, '', '', { brief: FIXED_BRIEF });
    const look = run.look;
    if (!look) throw new Error(run.crew.find((c) => c.role === 'STYLIST')?.tried?.join('; ') || 'no look');
    const inc = look.must_include || [];
    const fields = ['wardrobe', 'palette', 'texture', 'skin', 'set_dressing', 'atmosphere', 'light_mood'];
    const checks = {
      json: true,
      fields_filled: fields.every((f) => String(look[f] || '').trim()),
      four_to_eight: inc.length >= 4 && inc.length <= 8,
      no_camera_terms: !CAMERA_WORDS.test(JSON.stringify(look)),
      wool_carried: inc.some((m) => /wool|sweater/i.test(m)) || /wool/i.test(look.wardrobe || ''),
      uses_photo: /flower|curl/i.test(JSON.stringify(look)),
      concrete: inc.filter((m) => m.split(/\s+/).length >= 2).length >= Math.min(3, inc.length),
    };
    return { checks, note: inc.slice(0, 3).join('; ') };
  });
}

async function directorSeat(id) {
  const D = director({ root: ROOT, models: { DIRECTOR: [id] } });
  return timed(async () => {
    const run = await D.produce(REQUEST, { intake: { brief: FIXED_BRIEF, look: FIXED_LOOK, refs: [], crew: [] } });
    const prompt = run.prompt;
    const g = gates({ brief: FIXED_BRIEF, look: FIXED_LOOK, prompt, requireIntake: true });
    let jevItems = null, fidelity = null, jevPass = false;
    try { const v = await D.confirm(prompt, null); jevItems = Object.values(v.items || {}).filter((x) => x.pass).length; fidelity = v.fidelity; jevPass = v.jevPass; } catch {}
    const by = Object.fromEntries(g.gates.map((x) => [x.id, x.pass]));
    const checks = { nine_json: /query PRIMA_DONNA/.test(prompt), G2_work_order: by.G2, G3_structure: by.G3, G4_banned: by.G4, jev_6plus_items: (jevItems ?? 0) >= 6, jev_pass: jevPass, fidelity_70: (fidelity ?? 0) >= 70 };
    return { checks, note: `Jev ${jevItems ?? '?'}/8 · fidelity ${fidelity ?? '?'} · ${g.gates.filter((x) => !x.pass).map((x) => `${x.id} ${x.why}`).join(' · ').slice(0, 120)}` };
  });
}

const RUN = { ART_DIRECTOR: artDirector, STYLIST: stylist, DIRECTOR: directorSeat };
const seats = Object.keys(SEATS).filter((s) => !only || s === only);
const results = {};
for (const seat of seats) {
  console.log(`\n== ${seat} ==`);
  results[seat] = await Promise.all(SEATS[seat].map(async (id) => {
    const r = await RUN[seat](id);
    const passed = r.checks ? Object.values(r.checks).filter(Boolean).length : 0, total = r.checks ? Object.keys(r.checks).length : 0;
    console.log(`${short(id).padEnd(40)} ${r.error ? `ERROR ${r.error}` : `${passed}/${total}`}  ${(r.ms / 1000).toFixed(1)} s`);
    return { id, ...r, passed, total };
  }));
  results[seat].sort((a, b) => (b.passed / (b.total || 1)) - (a.passed / (a.total || 1)) || a.ms - b.ms);
}

const now = new Date();
const stamp = now.toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'medium', timeStyle: 'short' });
const day = now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
let md = `# Crew evaluation, ${stamp} CST\n\nSame inputs for every candidate (request: "${REQUEST}", reference photo web/assets/kizzy-tj.jpg). Scored by fixed checks; Jev scores the Director seat. Rerun: \`node tools/crew-eval.mjs\`.\n`;
for (const seat of seats) {
  const cols = Object.keys(results[seat].find((r) => r.checks)?.checks || {});
  md += `\n## ${seat}\n\n| Rank | Model | Score | Time | ${cols.join(' | ')} | Notes |\n|---|---|---|---|${cols.map(() => '---').join('|')}|---|\n`;
  results[seat].forEach((r, i) => {
    md += `| ${i + 1} | ${r.id} | ${r.error ? 'error' : `${r.passed}/${r.total}`} | ${(r.ms / 1000).toFixed(1)} s | ${cols.map((c) => (r.checks ? (r.checks[c] ? '✓' : '✗') : '')).join(' | ')} | ${String(r.error || r.note || '').replace(/\|/g, '/').slice(0, 160)} |\n`;
  });
}
const file = path.join(ROOT, 'docs', `CREW_EVAL_${day}.md`);
fs.writeFileSync(file, md);
fs.writeFileSync(path.join(ROOT, 'data', 'crew-eval-last.json'), JSON.stringify({ at: now.toISOString(), results }, null, 2));
console.log(`\nwritten ${path.relative(ROOT, file)}`);
