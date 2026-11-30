#!/usr/bin/env node
/* THE BAR writer+Jev agent (2026-11-29 CST).
   Loads a saved prompt, lints it, confirms with Jev, then revises with a targeted
   DeepSeek call until it passes or the round limit is hit.

   node tools/bar-agent.mjs                run all 20 items
   node tools/bar-agent.mjs --items i02,v01  run specific items
   node tools/bar-agent.mjs --rounds 4      max rounds per item (default 3)
   node tools/bar-agent.mjs --dry           lint only, no Jev calls
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUITE, PROMPTS_DIR, savedPrompt } from '../server/thebar.mjs';
import { director, STANDARDS, STANDARDS_OBJECT } from '../server/director.mjs';
import { lintPrompt, BANNED } from './bar-lint.mjs';
import * as byo from '../server/providers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HISTORY_DIR = path.join(ROOT, 'docs', 'tests', 'prompts', 'history');
fs.mkdirSync(HISTORY_DIR, { recursive: true });

const DEEPSEEK = { base: 'https://api.vultrinference.com/v1', model: 'deepseek-v4.1-flash-1017:free' };

async function dsChat(messages) {
  const key = byo.keyOf('vultr-inference');
  if (!key) throw new Error('Vultr inference key missing');
  const res = await fetch(`${DEEPSEEK.base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model: DEEPSEEK.model, messages, temperature: 0, max_tokens: 8000 }),
    signal: AbortSignal.timeout(120000),
  });
  if (!res.ok) throw new Error(`DeepSeek ${res.status}: ${await res.text()}`);
  return (await res.json()).choices?.[0]?.message?.content || '';
}

/* Build a precise fix brief so DeepSeek changes only what broke, nothing else. */
function fixBrief(prompt, lintResult, jevResult, starKind) {
  const fixes = [];
  const stds = starKind === 'person' || starKind === 'people' ? STANDARDS : STANDARDS_OBJECT;

  if (lintResult.hard.length) fixes.push(`HARD FAULTS (must fix): ${lintResult.hard.join('; ')}`);

  const bannedFound = BANNED.filter((w) => prompt.toLowerCase().includes(w));
  if (bannedFound.length)
    fixes.push(
      `BANNED WORDS found (remove from every section including NEGATIVE — do NOT list them even as things to avoid): ${bannedFound.join(', ')}`
    );

  if (jevResult) {
    if (jevResult.fidelity != null && jevResult.fidelity < 70)
      fixes.push(
        `DIRECTOR fidelity too low (${jevResult.fidelity}%). Make DIRECTOR more complete: name focal_mm, t_stop, depth_of_field, key light direction (key), fill_ratio (e.g. "3:1"), grade/look, method, and why that lens was chosen (DIRECTOR.why). Every value must be physically consistent with SETTING and PHYSICS.`
      );
    if (jevResult.primaDonna === false)
      fixes.push(
        'PRIMA_DONNA not clear: the star named in PRIMA_DONNA must be the obvious centre of the frame. Ensure must_read_as, featured_by, and purpose all reinforce the same subject. Remove elements that compete with it.'
      );
    const failed = Object.entries(jevResult.items || {})
      .filter(([, v]) => !v.pass)
      .map(([k]) => k);
    for (const item of failed) {
      const std = stds[item];
      if (std) fixes.push(`"${item}" failed — standard: "${std}". Rewrite the relevant section(s) to meet this exactly.`);
      else fixes.push(`"${item}" failed — strengthen the section covering this.`);
    }
  }

  if (lintResult.soft.length)
    fixes.push(`Soft issues (fix if possible): ${lintResult.soft.join('; ')}`);

  return fixes;
}

const REVISE_SYSTEM = `You are a Kizzy Nine prompt reviser.
Fix only the listed issues. Change nothing else. Keep the nine sections (PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE) exactly as they are, with their query blocks.
Return the full revised prompt only — no commentary, no code fences, no backticks, starting with PRIMA_DONNA.

Constraints that must hold:
- Banned words nowhere, including NEGATIVE (do not even list them to avoid): photorealistic, 8k, hyper-detailed, masterpiece, perfect, flawless, cgi, render, beautiful.
- Prose total ≤ 180 words.
- DIRECTOR fields: focal_mm, t_stop, depth_of_field, key, fill_ratio, grade, method, why.
- PHYSICS.frame_box: four fractions "left,top,right,bottom" (e.g. "0.05,0.08,0.95,0.92").
- OUTPUT.medium: exactly still, motion, 3d_turntable, or 4d.`;

async function revise(prompt, fixes) {
  const fixText = fixes.map((f, i) => `${i + 1}. ${f}`).join('\n');
  let reply = await dsChat([
    { role: 'system', content: REVISE_SYSTEM },
    {
      role: 'user',
      content: `Here is the current prompt:\n\n${prompt}\n\n---\nFix ONLY these issues:\n${fixText}\n\nReturn the full revised prompt starting with PRIMA_DONNA. Do NOT use code fences or backticks.`,
    },
  ]);
  /* Strip code fences and any preamble before the first section heading */
  reply = reply.replace(/```[^\n]*\n?/g, '').replace(/`/g, '');
  const start = reply.indexOf('PRIMA_DONNA');
  return start >= 0 ? reply.slice(start).trim() : reply.trim();
}

async function runItem(c, promptsDir, dir, maxRounds, dry) {
  const id = c.id;
  let prompt = savedPrompt(promptsDir, id);
  if (!prompt) {
    console.log(`${id}  SKIP  no saved prompt`);
    return { id, pass: false, skip: true };
  }

  const d = director({ root: ROOT });

  for (let round = 1; round <= maxRounds; round++) {
    const lint = lintPrompt(prompt, c);
    const prefix = `${id}  r${round}`;

    if (dry) {
      console.log(`${prefix}  LINT ${lint.ok ? 'ok' : 'fail'} ${lint.hard.join('; ')} ${lint.soft.join('; ')}`);
      return { id, pass: lint.ok, dry: true };
    }

    /* Jev confirm — text-only (no rendered frame yet) */
    let jev = null;
    try {
      jev = await d.confirm(prompt, null);
    } catch (e) {
      console.error(`${prefix}  JEV ERROR  ${e.message}`);
      return { id, pass: false, error: e.message };
    }

    const pass = lint.ok && jev.pass;
    const fid = jev.fidelity ?? '?';
    const pd = jev.primaDonna === true ? 'pd✓' : jev.primaDonna === false ? 'pd✗' : 'pd?';
    console.log(
      `${prefix}  ${pass ? 'PASS' : 'fail'}  fidelity=${fid}  ${pd}  lint=${lint.ok ? 'ok' : lint.hard.join(',')}  ${jev.fix || ''}`
    );

    /* Save this round to history */
    const histFile = path.join(HISTORY_DIR, `${id}-r${round}.txt`);
    fs.writeFileSync(histFile, prompt, 'utf8');

    if (pass) {
      /* Write the passing version back to prompts/ */
      fs.writeFileSync(path.join(promptsDir, `${id}.txt`), prompt, 'utf8');
      return { id, pass: true, round, fidelity: fid };
    }

    if (round === maxRounds) {
      console.log(`${prefix}  GAVE UP after ${maxRounds} rounds`);
      return { id, pass: false, rounds: maxRounds, fidelity: fid };
    }

    /* Build targeted fix instructions and revise */
    const fixes = fixBrief(prompt, lint, jev, jev?.kind);
    if (!fixes.length) {
      console.log(`${prefix}  no actionable fixes found, stopping`);
      return { id, pass: false, fidelity: fid };
    }
    console.log(`${prefix}  REVISING  ${fixes.length} issue(s)`);
    let revised;
    try {
      revised = await revise(prompt, fixes);
    } catch (e) {
      console.error(`${prefix}  REVISE ERROR  ${e.message}`);
      return { id, pass: false, error: e.message };
    }
    /* Guard: if the revision broke the structure (more hard faults than before), discard it */
    const revisedLint = lintPrompt(revised, c);
    if (revisedLint.hard.length > lint.hard.length) {
      console.log(`${prefix}  DISCARD  revision introduced ${revisedLint.hard.length} hard faults (was ${lint.hard.length}), keeping original`);
    } else {
      prompt = revised;
    }
  }
}

/* CLI */
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const maxRounds = Number(args.find((a) => a.startsWith('--rounds='))?.split('=')[1] || (args.includes('--rounds') ? args[args.indexOf('--rounds') + 1] : 3));
const itemsArg = args.find((a) => a.startsWith('--items='))?.split('=').slice(1).join('=') || (args.includes('--items') ? args[args.indexOf('--items') + 1] : null);
const wanted = itemsArg ? new Set(itemsArg.split(',').map((s) => s.trim())) : null;
const items = SUITE.filter((c) => !wanted || wanted.has(c.id));

if (!items.length) { console.error('No items matched'); process.exit(1); }

console.log(`THE BAR agent — ${items.length} item(s), max ${maxRounds} round(s)${dry ? ', DRY RUN' : ''}\n`);

let passed = 0, failed = 0, skipped = 0;
for (const c of items) {
  const r = await runItem(c, PROMPTS_DIR, HISTORY_DIR, maxRounds, dry);
  if (r.skip) skipped++;
  else if (r.pass) passed++;
  else failed++;
}
console.log(`\n${passed} passed  ${failed} failed  ${skipped} skipped`);
if (!dry && failed) process.exit(1);
