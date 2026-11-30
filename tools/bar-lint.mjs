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

export const NINE = ['PRIMA_DONNA', 'WHO', 'SETTING', 'REASON', 'FACTS', 'PHYSICS', 'DIRECTOR', 'OUTPUT', 'NEGATIVE'];
export const BANNED = ['photorealistic', '8k', 'hyper-detailed', 'masterpiece', 'perfect', 'flawless', 'cgi', 'render', 'beautiful'];
const DIRECTOR_NEEDS = ['lens', 'focal_mm', 't_stop', 'key', 'fill_ratio', 'grade', 'method', 'why'];
const PRIMA_NEEDS = ['star', 'kind', 'purpose'];

/* Split a saved prompt into sections: { NAME: { text, fields } }. The text is the prose before its query block. */
export function parsePrompt(t) {
  const s = String(t || '');
  const out = {};
  const head = (n, from = 0) => { const m = s.slice(from).match(new RegExp(`^${n}:?(?=\\s|$)`, 'm')); return m ? from + m.index : -1; };
  for (let i = 0; i < NINE.length; i++) {
    const name = NINE[i];
    const at = head(name);
    if (at < 0) continue;
    const next = NINE.slice(i + 1).map((n) => head(n, at + 1)).filter((x) => x >= 0);
    const end = next.length ? Math.min(...next) : s.length;
    const chunk = s.slice(at, end);
    const q = chunk.search(new RegExp(`^query ${name}\\s*\\{`, 'm'));
    const text = (q >= 0 ? chunk.slice(0, q) : chunk).replace(new RegExp(`^${name}:?`), '').trim();
    const fields = {};
    if (q >= 0) {
      const close = chunk.indexOf('}', q);
      const body = chunk.slice(chunk.indexOf('{', q) + 1, close >= 0 ? close : chunk.length);
      for (const line of body.split('\n')) {
        const m = line.match(/^\s*([a-zA-Z_][\w]*)\s*:\s*"?([^"\n]*)"?,?\s*$/);
        if (m) fields[m[1]] = m[2].trim();
      }
    }
    out[name] = { text, fields };
  }
  return out;
}

export function lintPrompt(text, c) {
  const spec = parsePrompt(text);
  const hard = [], soft = [];
  for (const n of NINE) if (!spec[n]) hard.push(`missing ${n}`);
  if (!hard.some((x) => x.includes('DIRECTOR'))) {
    for (const k of DIRECTOR_NEEDS) if (!spec.DIRECTOR.fields[k]) hard.push(`DIRECTOR.${k}`);
    if (!['still', 'motion', '3d_turntable', '4d'].includes(spec.DIRECTOR.fields.method)) hard.push('DIRECTOR.method not a medium');
  }
  if (spec.PRIMA_DONNA) {
    for (const k of PRIMA_NEEDS) if (!spec.PRIMA_DONNA.fields[k]) hard.push(`PRIMA_DONNA.${k}`);
    if (!['person', 'people', 'place', 'thing'].includes(spec.PRIMA_DONNA.fields.kind)) hard.push('PRIMA_DONNA.kind');
  }
  if (spec.OUTPUT) {
    const want = c.type === 'video' ? 'motion' : 'still';
    if (spec.OUTPUT.fields.medium !== want) hard.push(`OUTPUT.medium ${spec.OUTPUT.fields.medium || 'empty'}, want ${want}`);
    if (c.type === 'video' && String(spec.OUTPUT.fields.seconds) !== '10') hard.push(`OUTPUT.seconds ${spec.OUTPUT.fields.seconds || 'empty'}, want 10`);
  }
  if (spec.PHYSICS) {
    const medium = spec.OUTPUT?.fields.medium || '';
    if (medium === 'still' && !/\d/.test(spec.PHYSICS.fields.frame_box || '')) hard.push('PHYSICS.frame_box');
    if (medium && medium !== 'still') for (const k of ['from', 'to', 'path']) if (!spec.PHYSICS.fields[k]) hard.push(`PHYSICS.${k}`);
  }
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
