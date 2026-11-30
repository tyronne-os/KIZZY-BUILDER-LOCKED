#!/usr/bin/env node
/* THE BAR's 20 saved prompts (relay step 2, 2026-11-29 CST). One Kizzy Nine prompt per item from the same writer THE
   BAR uses, saved to docs/tests/prompts/<item>.txt. Item numbers never change, so improvement is tracked by id, and
   every overwrite keeps the old file in docs/tests/prompts/history/.

   node tools/bar-prompts.mjs                 first drafts for every missing item
   node tools/bar-prompts.mjs --only i01,i02  some of them
   node tools/bar-prompts.mjs --force         rewrite all 20
   node tools/bar-prompts.mjs --fix           rewrite only the files the free checks fault, fixing exactly those
   node tools/bar-prompts.mjs --normalize     put saved files in canonical shape without asking the writer
   node tools/bar-prompts.mjs --scrub         take banned words out of the saved text, deterministically (no model call) */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUITE, SETTINGS } from '../server/thebar.mjs';
import { masterGen } from '../server/mastergen.mjs';
import { lintPrompt, NINE } from './bar-lint.mjs';
import { normalizeNine } from '../server/seven.mjs';
import { STANDARDS } from '../server/director.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
const DIR = path.join(ROOT, 'docs', 'tests', 'prompts');
const HISTORY = path.join(DIR, 'history');
const argv = process.argv.slice(2);
const opt = (n, d = '') => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);

const only = String(opt('only', 'all')).split(',').map((s) => s.trim()).filter(Boolean);
const cases = SUITE.filter((c) => only.includes('all') || only.includes(c.id));
const force = has('force'), fixMode = has('fix'), normalize = has('normalize');
const from = opt('from');
fs.mkdirSync(DIR, { recursive: true });

const file = (id) => path.join(DIR, `${id}.txt`);
const read = (id) => { try { return fs.readFileSync(file(id), 'utf8'); } catch { return ''; } };
/* Every round kept: the file being replaced goes to history/ first. */
function keep(id, text) {
  fs.mkdirSync(HISTORY, { recursive: true });
  const n = fs.readdirSync(HISTORY).filter((f) => f.startsWith(`${id}.`)).length + 1;
  fs.writeFileSync(path.join(HISTORY, `${id}.${n}.txt`), text);
}
function save(id, text) {
  const old = read(id);
  if (old && old.trim() !== text.trim()) keep(id, old);
  fs.writeFileSync(file(id), text.trim() + '\n');
}

if (normalize) {
  let n = 0;
  for (const c of cases) { const t = read(c.id); if (!t) continue; const x = normalizeNine(t); if (x.trim() !== t.trim()) { save(c.id, x); n++; } }
  console.log(`normalized ${n} files`);
  process.exit(0);
}

/* A banned word costs the judge's banned item even inside NEGATIVE. Proven on i03 at 21:04 CST, 2026-11-29: the word
   "studio-perfect" in the NEGATIVE block scored banned 6 and the judge's own fix was to take it out. The scrubber is
   deterministic (no model call), keeps the meaning, and puts every replaced file in history/ first. */
const BANNED_RULES = [
  [/symmetry-perfect/gi, 'machine-even'],
  [/studio-perfect/gi, 'studio-flat'],
  [/perfectly symmetrical/gi, 'machine-even'],
  [/\bperfectly\b/gi, 'evenly'],
  [/\bperfect\b/gi, 'machine-even'],
  [/\bCGI\b/gi, 'synthetic'],
  [/\bphotorealistic\b/gi, 'hyperreal'],
  [/\bhyper-detailed\b/gi, 'over-detailed'],
  [/\bmasterpiece\b/gi, 'showpiece'],
  [/\bflawless\b/gi, 'unmarked'],
  [/\bbeautiful\b/gi, 'striking'],
  [/\b8K\b/gi, 'oversharpened'],
  [/\brendered\b/gi, 'composited'],
  [/\brendering\b/gi, 'compositing'],
  [/\brender\b/gi, 'composite'],
];
/* The scrubber runs on every draft too: a rewrite that brings a banned word back is fixed here rather than being saved
   and costing the judge's banned item again. */
const scrubText = (t) => BANNED_RULES.reduce((s, [re, to]) => s.replace(re, to), String(t || ''));

if (has('scrub')) {
  let n = 0;
  for (const c of cases) {
    const t = read(c.id);
    if (!t) continue;
    const x = scrubText(t);
    if (x.trim() !== t.trim()) { save(c.id, x); n++; console.log(`${c.id} scrubbed`); }
  }
  console.log(`scrubbed ${n} files`);
  process.exit(0);
}

const gen = masterGen({ dataDir: DATA });
/* Judge results from a scored round (--from): the failing items, with the fix and Jev's refused items. */
const scored = new Map();
if (from) for (const line of fs.readFileSync(from, 'utf8').trim().split('\n').filter(Boolean)) { try { const o = JSON.parse(line); if (o.case && o.case.pass !== true) scored.set(o.case.id, o.case); } catch {} }
const todo = from ? cases.filter((c) => scored.has(c.id))
  : force ? cases
    : fixMode ? cases.filter((c) => { const t = read(c.id); if (!t) return true; const l = lintPrompt(t, c); return !l.ok || l.soft.length; })
      : cases.filter((c) => !read(c.id));
console.log(`${todo.length} to write of ${cases.length} requested${fixMode ? ' (fixing faults)' : ''}${from ? ' (from the judge)' : ''}`);

let next = 0, made = 0;
const failed = [];
async function worker() {
  while (next < todo.length) {
    const c = todo[next++];
    try {
      const cur = read(c.id);
      const r0 = scored.get(c.id);
      const faults = [...new Set([
        ...(cur ? [...lintPrompt(cur, c).hard, ...lintPrompt(cur, c).soft] : []),
        ...(r0?.error ? [`the last attempt failed: ${r0.error}`] : []),
        ...(r0?.fix ? [r0.fix] : []),
        ...(r0?.items ? Object.entries(r0.items).filter(([, v]) => Number(v) < 7).map(([k, v]) => `raise ${k} (scored ${v}/10)`) : []),
        ...(r0?.jevItems ? [`Jev refused ${Object.keys(r0.jevItems).map((k) => `${k} (${STANDARDS[k] || k})`).join('; ')}`] : []),
        ...(typeof r0?.fidelity === 'number' && r0.fidelity < 70 ? [`Jev scored the DIRECTOR section ${r0.fidelity}/100: state the lens look, the depth of field, the light direction and its ratio, and the print-emulation grade in the DIRECTOR query so every item matches exactly`] : []),
        ...(r0?.primaDonna === false ? ['Jev did not accept the star: PRIMA_DONNA must name one star and state its purpose, and every other section must serve it'] : []),
      ])];
      /* The writer is asked once; a reply that misses a section, or still carries a hard fault after the free checks and
         the scrubber, gets exactly one more try with those faults named. */
      let t = '', after = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        const r = await gen.generate({
          request: c.request, mode: 'task', kind: c.kind, target: c.type,
          settings: { ...(c.type === 'video' ? SETTINGS.Video : SETTINGS.Image), ...(c.seconds ? { seconds: c.seconds } : {}) },
          fix: faults.length || attempt > 1 ? `${faults.join('; ')}${attempt > 1 && after ? `; the last reply still had: ${[...after.hard, ...after.soft].join('; ')}` : ''}. Reply with the whole corrected KIZZY NINE text.` : '',
        });
        const raw = String(r.prompt || '').trim();
        const missing = NINE.filter((s) => !raw.includes(`query ${s} {`));
        if (missing.length) { after = { hard: [`missing ${missing.join(', ')}`], soft: [] }; continue; }
        t = normalizeNine(scrubText(raw));
        after = lintPrompt(t, c);
        if (!after.hard.length) break;
      }
      if (!t) throw new Error((after?.hard || []).join('; ') || 'the writer did not return a prompt');
      save(c.id, t);
      made++; console.log(`${c.id} ok ${t.length}c${after.hard.length ? ` STILL ${after.hard.join('; ')}` : ''}${after.soft.length ? ` soft ${after.soft.join('; ')}` : ''}`);
    } catch (e) { failed.push(c.id); console.log(`${c.id} FAIL ${e.message}`); }
  }
}
await Promise.all([1, 2, 3].map(() => worker()));
console.log(`wrote ${made}, failed ${failed.length}${failed.length ? `: ${failed.join(',')}` : ''}`);
if (failed.length) process.exitCode = 1;
