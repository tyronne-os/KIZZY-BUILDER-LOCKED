#!/usr/bin/env node
/* First drafts for THE BAR's 20 items (relay step 2, 2026-11-29 CST). One Kizzy Nine prompt per item from the same
   writer THE BAR uses, saved to docs/tests/prompts/<item>.txt. An item that already has a file is left alone unless
   --force is given, so a relay run never overwrites hand work.

   node tools/bar-prompts.mjs                 first drafts for every missing item
   node tools/bar-prompts.mjs --only i01,i02  some of them
   node tools/bar-prompts.mjs --force         rewrite all 20 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUITE, SETTINGS } from '../server/thebar.mjs';
import { masterGen } from '../server/mastergen.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
const DIR = path.join(ROOT, 'docs', 'tests', 'prompts');
const argv = process.argv.slice(2);
const opt = (n, d = '') => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);

const only = String(opt('only', 'all')).split(',').map((s) => s.trim()).filter(Boolean);
const cases = SUITE.filter((c) => only.includes('all') || only.includes(c.id));
const force = has('force');
fs.mkdirSync(DIR, { recursive: true });

const gen = masterGen({ dataDir: DATA });
const NINE = ['PRIMA_DONNA', 'WHO', 'SETTING', 'REASON', 'FACTS', 'PHYSICS', 'DIRECTOR', 'OUTPUT', 'NEGATIVE'];
const todo = cases.filter((c) => force || !fs.existsSync(path.join(DIR, `${c.id}.txt`)));
console.log(`${todo.length} to write of ${cases.length} requested`);

let next = 0, made = 0, failed = [];
async function worker(n) {
  while (next < todo.length) {
    const c = todo[next++];
    try {
      const r = await gen.generate({
        request: c.request, mode: 'task', kind: c.kind, target: c.type,
        settings: { ...(c.type === 'video' ? SETTINGS.Video : SETTINGS.Image), ...(c.seconds ? { seconds: c.seconds } : {}) },
      });
      const t = String(r.prompt || '').trim();
      const missing = NINE.filter((s) => !t.includes(`query ${s} {`));
      if (missing.length) throw new Error(`draft misses ${missing.join(', ')}`);
      fs.writeFileSync(path.join(DIR, `${c.id}.txt`), t + '\n');
      made++; console.log(`${c.id} ok ${t.length} chars`);
    } catch (e) { failed.push(c.id); console.log(`${c.id} FAIL ${e.message}`); }
  }
}
await Promise.all([1, 2, 3].map((n) => worker(n)));
console.log(`wrote ${made}, failed ${failed.length}${failed.length ? `: ${failed.join(',')}` : ''}`);
if (failed.length) process.exitCode = 1;
