#!/usr/bin/env node
/* THE BAR's 20 saved prompts (relay step 2, 2026-11-29 CST). One Kizzy Nine prompt per item from the same writer THE
   BAR uses, saved to docs/tests/prompts/<item>.txt. Item numbers never change, so improvement is tracked by id, and
   every overwrite keeps the old file in docs/tests/prompts/history/.

   node tools/bar-prompts.mjs                 first drafts for every missing item
   node tools/bar-prompts.mjs --only i01,i02  some of them
   node tools/bar-prompts.mjs --force         rewrite all 20
   node tools/bar-prompts.mjs --fix           rewrite only the files the free checks fault, fixing exactly those
   node tools/bar-prompts.mjs --normalize     put saved files in canonical shape without asking the writer */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUITE, SETTINGS } from '../server/thebar.mjs';
import { masterGen } from '../server/mastergen.mjs';
import { lintPrompt, NINE } from './bar-lint.mjs';
import { normalizeNine } from '../server/seven.mjs';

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
        ...(r0?.jevItems ? [`Jev refused: ${Object.keys(r0.jevItems).join(', ')}`] : []),
      ])];
      const r = await gen.generate({
        request: c.request, mode: 'task', kind: c.kind, target: c.type,
        settings: { ...(c.type === 'video' ? SETTINGS.Video : SETTINGS.Image), ...(c.seconds ? { seconds: c.seconds } : {}) },
        fix: faults.length ? `${faults.join('; ')}. Reply with the whole corrected KIZZY NINE text.` : '',
      });
      const t = String(r.prompt || '').trim();
      const missing = NINE.filter((s) => !t.includes(`query ${s} {`));
      if (missing.length) throw new Error(`draft misses ${missing.join(', ')}`);
      const after = lintPrompt(t, c);
      save(c.id, t);
      made++; console.log(`${c.id} ok ${t.length}c${after.hard.length ? ` STILL ${after.hard.join('; ')}` : ''}${after.soft.length ? ` soft ${after.soft.join('; ')}` : ''}`);
    } catch (e) { failed.push(c.id); console.log(`${c.id} FAIL ${e.message}`); }
  }
}
await Promise.all([1, 2, 3].map(() => worker()));
console.log(`wrote ${made}, failed ${failed.length}${failed.length ? `: ${failed.join(',')}` : ''}`);
if (failed.length) process.exitCode = 1;
