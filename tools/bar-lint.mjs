#!/usr/bin/env node
/* Lints the saved THE BAR prompts (relay step 2, 2026-11-29 CST). The judge sees what these checks see, but a run on
   DeepSeek and Jev costs minutes; this is the free check that catches a missing query field first.

   node tools/bar-lint.mjs            report every saved prompt
   node tools/bar-lint.mjs --strict   exit 1 on a hard fault (missing section, field or wrong medium)
   Hard faults: a missing section or query, a missing DIRECTOR/PRIMA_DONNA/physics field, medium that does not match
   the item type, video seconds other than 10. Soft: prose over the word budget, a banned word (NEGATIVE excepted). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUITE } from '../server/thebar.mjs';
import { SECTIONS, MEDIA, validateFields, requiredFor, parsePrompt } from '../server/nine-schema.mjs';
export { parsePrompt };

/* The section order and every requirement come from server/nine-schema.mjs, so the linter and the writer cannot disagree
   about the format. A field marked required there is required here, with the same allowed values. */
export const NINE = SECTIONS.map(([n]) => n);
export const BANNED = ['photorealistic', '8k', 'hyper-detailed', 'masterpiece', 'perfect', 'flawless', 'cgi', 'render', 'beautiful'];
export { MEDIA, requiredFor };

export function lintPrompt(text, c) {
  const spec = parsePrompt(text);
  const hard = [], soft = [];
  for (const n of NINE) if (!spec[n]) hard.push(`missing ${n}`);
  const medium = spec.OUTPUT?.fields.medium || '';
  if (spec.OUTPUT) {
    const want = c.type === 'video' ? 'motion' : 'still';
    if (medium !== want) hard.push(`OUTPUT.medium ${medium || 'empty'}, want ${want}`);
    if (c.type === 'video' && String(spec.OUTPUT.fields.seconds) !== '10') hard.push(`OUTPUT.seconds ${spec.OUTPUT.fields.seconds || 'empty'}, want 10`);
  }
  /* Typed checks from the schema: a missing required field, a value outside its list, a box that is not a box. */
  const fields = Object.fromEntries(NINE.map((n) => [n, spec[n]?.fields || {}]));
  for (const v of validateFields(fields, { medium })) (v.level === 'hard' ? hard : soft).push(`${v.path} ${v.problem}`);
  const prose = NINE.reduce((n, s) => n + (spec[s]?.text || '').split(/\s+/).filter(Boolean).length, 0);
  if (prose > 220) soft.push(`prose ${prose} words`);
  /* Banned words count everywhere, the NEGATIVE block included: the judge reads the whole prompt and marks them down
     even when they sit in a list of things to avoid (proven on i03 at 21:04 CST, 2026-11-29: "studio-perfect" cost
     banned 6). */
  const lower = (s) => String(s || '').toLowerCase();
  const banned = BANNED.filter((w) => NINE.some((n) => lower(spec[n]?.text).includes(w) || Object.values(spec[n]?.fields || {}).some((v) => lower(v).includes(w))));
  if (banned.length) soft.push(`banned in prose: ${banned.join(', ')}`);
  return { ok: !hard.length, hard: [...new Set(hard)], soft: [...new Set(soft)], prose, spec };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const DIR = path.join(ROOT, 'docs', 'tests', 'prompts');
  const strict = process.argv.includes('--strict');
  let bad = 0;
  for (const c of SUITE) {
    let t = '';
    try { t = fs.readFileSync(path.join(DIR, `${c.id}.txt`), 'utf8'); } catch { console.log(`${c.id} NO FILE`); bad++; continue; }
    const r = lintPrompt(t, c);
    if (!r.ok) bad++;
    console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${c.id} ${t.trim().length}c ${r.prose}w${r.hard.length ? ` | ${r.hard.join('; ')}` : ''}${r.soft.length ? ` | ${r.soft.join('; ')}` : ''}`);
  }
  console.log(bad ? `${bad} of ${SUITE.length} need work` : `all ${SUITE.length} pass the free checks`);
  if (strict && bad) process.exit(1);
}
