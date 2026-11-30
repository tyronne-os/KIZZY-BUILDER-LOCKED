/* Fill docs/tests/prompts/<item>.txt, one file per THE BAR item, in Kizzy Nine. Runs the master prompt writer
   through Kizzy's own module, so no server restart is needed. Item numbers never change.
   Usage: node tools/bar-prompts.mjs [i01,v03] (no list = all 20) */
import fs from 'node:fs';
import path from 'node:path';
import { SUITE } from '../server/thebar.mjs';
import { masterGen } from '../server/mastergen.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIR = path.join(ROOT, 'docs', 'tests', 'prompts');
export const SECTIONS = ['PRIMA_DONNA', 'WHO', 'SETTING', 'REASON', 'FACTS', 'PHYSICS', 'DIRECTOR', 'OUTPUT', 'NEGATIVE'];

export function checkNine(text) {
  const t = String(text || '');
  const missing = SECTIONS.filter((s) => !new RegExp('^' + s + '\\s*$', 'm').test(t));
  const queries = SECTIONS.filter((s) => !new RegExp('query ' + s + ' \\{[\\s\\S]*?\\}', 'm').test(t));
  return { ok: missing.length === 0 && queries.length === 0, missing, queries };
}

const only = (process.argv[2] || '').split(',').map((s) => s.trim()).filter(Boolean);
const cases = only.length ? SUITE.filter((c) => only.includes(c.id)) : SUITE;
fs.mkdirSync(DIR, { recursive: true });
const gen = masterGen({ dataDir: path.join(ROOT, 'data') });
for (const c of cases) {
  const file = path.join(DIR, c.id + '.txt');
  if (only.length === 0 && fs.existsSync(file) && !process.env.REDO) { console.log(c.id, 'kept'); continue; }
  try {
    const r = await gen.generate({ request: c.request, mode: 'task', kind: c.kind, target: c.type });
    const chk = checkNine(r.prompt);
    fs.writeFileSync(file, r.prompt.trim() + '\n');
    console.log(c.id, 'written', r.prompt.length, chk.ok ? 'nine-ok' : 'MISSING ' + chk.missing.join(',') + ' queries:' + chk.queries.join(','));
  } catch (e) { console.log(c.id, 'ERROR', e.message); }
}
