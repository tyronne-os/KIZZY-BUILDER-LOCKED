#!/usr/bin/env node
/* THE BAR writer+Jev agent (2026-11-29 CST).
   Loads a saved prompt, lints it, confirms with Jev, then revises with a targeted
   Fable 5.2 (or DeepSeek fallback) call until it passes or the round limit is hit.

   node tools/bar-agent.mjs                run all 20 items
   node tools/bar-agent.mjs --items i02,v01  run specific items
   node tools/bar-agent.mjs --rounds 4      max rounds per item (default 3)
   node tools/bar-agent.mjs --dry           lint only, no Jev calls
   node tools/bar-agent.mjs --deepseek      force DeepSeek fallback (skip Fable)
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUITE, PROMPTS_DIR, savedPrompt } from '../server/thebar.mjs';
import { director, STANDARDS, STANDARDS_OBJECT } from '../server/director.mjs';
import { lintPrompt, BANNED } from './bar-lint.mjs';
import { FABLE_API, FABLE_REVISE_SYSTEM, FABLE_NOTES, FABLIZE_PROTOCOL, compositeScore, FIX_PRIORITY } from '../server/fable-weights.mjs';
import * as byo from '../server/providers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HISTORY_DIR = path.join(ROOT, 'docs', 'tests', 'prompts', 'history');
fs.mkdirSync(HISTORY_DIR, { recursive: true });

const DEEPSEEK = { base: 'https://api.vultrinference.com/v1', model: 'deepseek-v4.1-flash-1017:free' };

/* ── Fable 5.2 reviser (primary) ───────────────────────────────────────── */
/* From the Fable guide: omit temperature/top_p/top_k (400 error); use effort. */
async function fableChat(messages) {
  const key = byo.keyOf('anthropic') || process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Anthropic key missing for Fable 5.2');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: FABLE_API.model,
      effort: FABLE_API.effort,
      max_tokens: FABLE_API.max_tokens,
      system: messages.find(m => m.role === 'system')?.content || FABLE_REVISE_SYSTEM,
      messages: messages.filter(m => m.role !== 'system'),
    }),
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`Fable ${res.status}: ${await res.text()}`);
  const body = await res.json();
  return body.content?.find(b => b.type === 'text')?.text || '';
}

/* ── DeepSeek fallback ─────────────────────────────────────────────────── */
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

/* Build a precise fix brief — Fable-5.2-style: key fact first, specific physical language. */
function fixBrief(prompt, lintResult, jevResult, starKind) {
  const fixes = [];
  const stds = starKind === 'person' || starKind === 'people' ? STANDARDS : STANDARDS_OBJECT;

  if (lintResult.hard.length) fixes.push(`HARD FAULTS (must fix): ${lintResult.hard.join('; ')}`);

  const bannedFound = BANNED.filter((w) => prompt.toLowerCase().includes(w));
  if (bannedFound.length)
    fixes.push(
      `BANNED WORDS found — remove from every section including NEGATIVE (do NOT list them even as things to avoid): ${bannedFound.join(', ')}`
    );

  if (jevResult) {
    if (jevResult.fidelity != null && jevResult.fidelity < 70)
      fixes.push(
        `DIRECTOR fidelity too low (${jevResult.fidelity}%). ` +
        `Required fields: focal_mm (50–85), t_stop (T2.0–T2.8), depth_of_field, key (match SETTING.light_available), ` +
        `fill_ratio ("3:1" or "4:1"), grade (name a film stock), method, why (one sentence from physical facts). ` +
        `Every value must be physically consistent with SETTING and PHYSICS.`
      );
    if (jevResult.primaDonna === false)
      fixes.push(
        'PRIMA_DONNA not clear. The star must be the obvious centre. ' +
        'Ensure must_read_as, featured_by, and purpose reinforce the same subject. Remove competing elements.'
      );

    // Sort failed items by Fable weight (highest impact first)
    const failed = Object.entries(jevResult.items || {})
      .filter(([, v]) => !v.pass)
      .map(([k]) => k)
      .sort((a, b) => {
        const wa = FIX_PRIORITY.indexOf(a);
        const wb = FIX_PRIORITY.indexOf(b);
        return (wa === -1 ? 99 : wa) - (wb === -1 ? 99 : wb);
      });

    for (const item of failed) {
      const std = stds[item];
      const note = FABLE_NOTES[item];
      const base = std ? `Standard: "${std}".` : '';
      const guidance = note ? `Fable guidance: ${note}` : '';
      fixes.push(`"${item}" failed. ${base} ${guidance}`.trim());
    }
  }

  if (lintResult.soft.length)
    fixes.push(`Soft issues (fix if possible): ${lintResult.soft.join('; ')}`);

  return fixes;
}

async function revise(prompt, fixes, useDeepSeek = false) {
  const fixText = fixes.map((f, i) => `${i + 1}. ${f}`).join('\n');
  const userMsg = `Current prompt:\n\n${prompt}\n\n---\nFix ONLY these issues:\n${fixText}\n\nReturn the full revised prompt starting with PRIMA_DONNA. No code fences. No backticks.`;

  let reply;
  if (!useDeepSeek) {
    // Fable 5.2 primary path — no temperature, use effort
    reply = await fableChat([
      { role: 'system', content: FABLE_REVISE_SYSTEM },
      { role: 'user', content: userMsg },
    ]);
  } else {
    // DeepSeek fallback
    reply = await dsChat([
      { role: 'system', content: FABLE_REVISE_SYSTEM },
      { role: 'user', content: userMsg },
    ]);
  }

  reply = reply.replace(/```[^\n]*\n?/g, '').replace(/`/g, '');
  const start = reply.indexOf('PRIMA_DONNA');
  return start >= 0 ? reply.slice(start).trim() : reply.trim();
}

async function runItem(c, promptsDir, dir, maxRounds, dry, useDeepSeek = false) {
  const id = c.id;
  let prompt = savedPrompt(promptsDir, id);
  if (!prompt) {
    console.log(`${id}  SKIP  no saved prompt`);
    return { id, pass: false, skip: true };
  }

  const d = director({ root: ROOT });
  let prevFailedItems = null; // fablize ceiling detection
  let ceilingRounds = 0;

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
    const composite = compositeScore(jev);
    console.log(
      `${prefix}  ${pass ? 'PASS' : 'fail'}  fidelity=${fid}  composite=${composite}  ${pd}  lint=${lint.ok ? 'ok' : lint.hard.join(',')}  ${jev.fix || ''}`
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

    /* Fablize ceiling detection: same failed items 2+ rounds = ceiling hit */
    const currentFailed = Object.entries(jev.items || {})
      .filter(([, v]) => !v.pass).map(([k]) => k).sort().join(',');
    if (prevFailedItems !== null && prevFailedItems === currentFailed && currentFailed) {
      ceilingRounds++;
      if (ceilingRounds >= 2) {
        console.log(`${prefix}  CEILING  same items failed ${ceilingRounds + 1} rounds: ${currentFailed}`);
        console.log(`${prefix}  CEILING  ${FABLIZE_PROTOCOL.ceiling.split('\n')[0]}`);
      }
    } else {
      ceilingRounds = 0;
    }
    prevFailedItems = currentFailed;

    /* Build targeted fix instructions and revise */
    const fixes = fixBrief(prompt, lint, jev, jev?.kind);
    if (!fixes.length) {
      console.log(`${prefix}  no actionable fixes found, stopping`);
      return { id, pass: false, fidelity: fid };
    }
    console.log(`${prefix}  REVISING  ${fixes.length} issue(s)`);
    let revised;
    try {
      revised = await revise(prompt, fixes, useDeepSeek);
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
const useDeepSeek = args.includes('--deepseek');
const maxRounds = Number(args.find((a) => a.startsWith('--rounds='))?.split('=')[1] || (args.includes('--rounds') ? args[args.indexOf('--rounds') + 1] : 3));
const itemsArg = args.find((a) => a.startsWith('--items='))?.split('=').slice(1).join('=') || (args.includes('--items') ? args[args.indexOf('--items') + 1] : null);
const wanted = itemsArg ? new Set(itemsArg.split(',').map((s) => s.trim())) : null;
const items = SUITE.filter((c) => !wanted || wanted.has(c.id));

if (!items.length) { console.error('No items matched'); process.exit(1); }

const reviser = useDeepSeek ? 'DeepSeek fallback' : `Fable ${FABLE_API.model} effort=${FABLE_API.effort}`;
console.log(`THE BAR agent — ${items.length} item(s), max ${maxRounds} round(s), reviser=${reviser}${dry ? ', DRY RUN' : ''}\n`);

let passed = 0, failed = 0, skipped = 0;
for (const c of items) {
  const r = await runItem(c, PROMPTS_DIR, HISTORY_DIR, maxRounds, dry, useDeepSeek);
  if (r.skip) skipped++;
  else if (r.pass) passed++;
  else failed++;
}
console.log(`\n${passed} passed  ${failed} failed  ${skipped} skipped`);
if (!dry && failed) process.exit(1);
