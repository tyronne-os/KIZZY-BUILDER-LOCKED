#!/usr/bin/env node
/* THE BAR from a script (relay step 4, 2026-11-29 CST). Loads server/thebar.mjs and server/director.mjs fresh, so a
   fix on disk is used without restarting Kizzy. One JSON line per case, then the done line, the same shape as
   POST /api/thebar/run, so tools/bar-run.sh and anything else can read it.

   node tools/bar-score.mjs --items i01,v03 --lens cooke_s4            score the saved prompts in docs/tests/prompts/
   node tools/bar-score.mjs --items i01 --lens cooke_s4 --write        write a new prompt with masterGen instead
   node tools/bar-score.mjs --items i01 --lens cooke_s4 --out docs/tests/bar-smoke.ndjson
   Options: --items all, --lens <recipe id>, --write, --out <file>, --no-jev, --quiet */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { theBar, SUITE } from '../server/thebar.mjs';
import { masterGen } from '../server/mastergen.mjs';
import { director } from '../server/director.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
const PROMPTS = path.join(ROOT, 'docs', 'tests', 'prompts');

const argv = process.argv.slice(2);
const opt = (name, fallback = '') => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback; };
const has = (name) => argv.includes(`--${name}`);

const only = String(opt('items', 'all')).split(',').map((s) => s.trim()).filter(Boolean);
const ids = only.includes('all') ? SUITE.map((c) => c.id) : only.filter((id) => SUITE.some((c) => c.id === id));
const unknown = only.includes('all') ? [] : only.filter((id) => !SUITE.some((c) => c.id === id));
if (unknown.length) { console.error(`no such item: ${unknown.join(', ')}`); process.exit(2); }
const lens = opt('lens');
const write = has('write');
const out = opt('out');
const quiet = has('quiet');

const lines = [];
const say = (o) => { const line = JSON.stringify(o); lines.push(line); if (!quiet) process.stdout.write(line + '\n'); };

const gen = masterGen({ dataDir: DATA });
const bar = theBar({
  dataDir: DATA,
  promptsDir: PROMPTS,
  writer: (b) => gen.generate({ ...b, mode: 'task' }),
  jev: has('no-jev') ? null : async (prompt) => {
    const D = director({ root: ROOT });
    if (!D.status().jev) throw new Error('no Jev key');
    return D.confirm(prompt);
  },
});

try {
  const done = await bar.run({ only: ids, lens, saved: !write }, (r) => say({ case: r }));
  say({ done });
} catch (e) {
  say({ error: String(e.message || e) });
  if (out) fs.writeFileSync(out, lines.join('\n') + '\n');
  console.error(String(e.message || e));
  process.exit(1);
}
if (out) fs.writeFileSync(out, lines.join('\n') + '\n', { mode: 0o644 });
const cases = lines.map((l) => JSON.parse(l)).filter((o) => o.case).map((o) => o.case);
console.error(`${write ? 'wrote and scored' : 'scored saved prompts for'} ${cases.length}: ${cases.filter((c) => c.pass).length} pass`);
