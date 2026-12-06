#!/usr/bin/env node
/* THE BAR 3-vote consensus judge (2026-11-29 CST).
   Three voters, majority rules:
     1. Jev (TypeSafe System One) — 8 items + prima_donna + fidelity
     2. NVIDIA text judge — reads the prompt and returns a JSON verdict against the same 8 standards
     3. Director summary — the director.confirm() binary pass for a quick structural check

   Usage:
     node tools/bar-judge.mjs                   score all 20 saved prompts
     node tools/bar-judge.mjs --items i06,i07   score specific items
     node tools/bar-judge.mjs --dry             show which voters each item would call, then stop
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SUITE, PROMPTS_DIR, savedPrompt } from '../server/thebar.mjs';
import { director, STANDARDS, STANDARDS_OBJECT } from '../server/director.mjs';
import { lintPrompt } from './bar-lint.mjs';
import * as byo from '../server/providers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ITEMS_8 = ['framing', 'environment', 'light', 'camera', 'colorist', 'texture', 'life', 'banned_words'];

/* ── Voter 1: Jev ──────────────────────────────────────────────────────── */
async function voteJev(prompt, d) {
  const result = await d.confirm(prompt, null);
  return {
    voter: 'jev',
    pass: result.pass,
    items: result.items,         // { [name]: { pass, note } }
    fidelity: result.fidelity,
    primaDonna: result.primaDonna,
    kind: result.kind,
    fix: result.fix,
  };
}

/* ── Voter 2: NVIDIA text judge ────────────────────────────────────────── */
/* Uses the NVIDIA-hosted API (same provider as the relay fallback). Returns
   a structured JSON verdict with per-item pass/fail and an overall score. */
async function voteNvidia(prompt, kind) {
  const key = byo.keyOf('nvidia-enterprise');
  if (!key) throw new Error('NVIDIA enterprise key missing');

  const stds = kind === 'person' || kind === 'people' ? STANDARDS : STANDARDS_OBJECT;
  const standardsText = ITEMS_8.map((k) => `- ${k}: "${stds[k]}"`).join('\n');

  const systemMsg = `You are a strict image-prompt judge for a photographic realism standard.
Evaluate the prompt given against each of these eight standards exactly as written.
Return JSON only. No commentary, no markdown, no code fences.

{
  "framing": true|false,
  "environment": true|false,
  "light": true|false,
  "camera": true|false,
  "colorist": true|false,
  "texture": true|false,
  "life": true|false,
  "banned_words": true|false,
  "prima_donna": true|false,
  "fidelity": 0-100,
  "notes": "one line per failing item, e.g. light: missing 180-degree shutter"
}

Standards:
${standardsText}
- prima_donna: The prompt names one clear star in PRIMA_DONNA and every other section serves it.
- fidelity: 0-100 — how complete, exact and physically consistent is the DIRECTOR section.

For banned_words: return false if any of these appear: photorealistic, 8k, hyper-detailed, masterpiece, perfect, flawless, cgi, render, beautiful.
Return true only if the standard is clearly and completely met. When in doubt, return false.`;

  const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: 'nvidia/nemotron-4-340b-instruct',
      messages: [
        { role: 'system', content: systemMsg },
        { role: 'user', content: `Judge this prompt:\n\n${prompt.slice(0, 6000)}` },
      ],
      temperature: 0,
      max_tokens: 1200,
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw new Error(`NVIDIA judge ${res.status}: ${await res.text()}`);

  let raw = (await res.json()).choices?.[0]?.message?.content || '';
  raw = raw.replace(/```[^\n]*\n?/g, '').replace(/`/g, '').trim();
  let verdict;
  try {
    verdict = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  } catch {
    throw new Error(`NVIDIA judge returned unparseable JSON: ${raw.slice(0, 200)}`);
  }

  const items = Object.fromEntries(
    ITEMS_8.map((k) => [k, { pass: verdict[k] === true, note: verdict.notes || '' }])
  );
  const failed = ITEMS_8.filter((k) => !items[k].pass);
  return {
    voter: 'nvidia',
    pass: !failed.length && verdict.prima_donna !== false && (verdict.fidelity == null || verdict.fidelity >= 70),
    items,
    fidelity: typeof verdict.fidelity === 'number' ? verdict.fidelity : null,
    primaDonna: verdict.prima_donna === true ? true : verdict.prima_donna === false ? false : null,
    kind,
    notes: verdict.notes || '',
  };
}

/* ── Voter 3: Director (structural / lint) ─────────────────────────────── */
/* Lightweight: lint pass + a minimum check that all nine sections exist and
   no banned words are present. No LLM call. This voter provides a fast
   structural sanity check as the third tiebreaker vote. */
function voteDirector(prompt, c) {
  const lint = lintPrompt(prompt, c);
  const pass = lint.ok;
  const items = Object.fromEntries(ITEMS_8.map((k) => [k, { pass: lint.ok, note: lint.ok ? 'lint ok' : lint.hard.join('; ') }]));
  return {
    voter: 'director',
    pass,
    items,
    fidelity: null,
    primaDonna: null,
    kind: null,
    lintHard: lint.hard,
    lintSoft: lint.soft,
  };
}

/* ── Consensus ──────────────────────────────────────────────────────────── */
/* Per item, an item passes consensus if at least 2 of the 3 voters agree it passes.
   The overall prompt passes if every item passes consensus AND fidelity >= 70
   in at least one voter that returns a fidelity number. */
function consensus(votes) {
  const itemConsensus = {};
  for (const item of ITEMS_8) {
    const passed = votes.filter((v) => v.items[item]?.pass).length;
    itemConsensus[item] = { pass: passed >= 2, votes: passed, total: votes.length };
  }

  // Fidelity: average of voters that return a number
  const fidelityVotes = votes.map((v) => v.fidelity).filter((f) => typeof f === 'number');
  const fidelity = fidelityVotes.length ? Math.round(fidelityVotes.reduce((a, b) => a + b, 0) / fidelityVotes.length) : null;

  // Prima donna: majority of voters that return a boolean
  const pdVotes = votes.map((v) => v.primaDonna).filter((p) => p !== null);
  const pdPass = pdVotes.length === 0 ? null : pdVotes.filter(Boolean).length >= Math.ceil(pdVotes.length / 2);

  const failedItems = ITEMS_8.filter((k) => !itemConsensus[k].pass);
  const pass =
    failedItems.length === 0 &&
    pdPass !== false &&
    (fidelity == null || fidelity >= 70);

  return { pass, itemConsensus, fidelity, pdPass, failedItems };
}

/* ── Run one item ───────────────────────────────────────────────────────── */
async function judgeItem(c, dry) {
  const id = c.id;
  const prompt = savedPrompt(PROMPTS_DIR, id);
  if (!prompt) {
    console.log(`${id}  SKIP  no saved prompt`);
    return { id, skip: true };
  }

  const lint = lintPrompt(prompt, c);

  if (dry) {
    console.log(`${id}  DRY  lint=${lint.ok ? 'ok' : lint.hard.slice(0, 2).join(',')}  voters=jev,nvidia,director`);
    return { id, dry: true };
  }

  const d = director({ root: ROOT });
  const votes = [];
  const errors = [];

  /* Voter 1: Jev */
  try {
    const v = await voteJev(prompt, d);
    votes.push(v);
    console.log(`  ${id}  jev    ${v.pass ? 'PASS' : 'fail'}  fid=${v.fidelity ?? '?'}  pd=${v.primaDonna ?? '?'}`);
  } catch (e) {
    errors.push(`jev: ${e.message}`);
    console.error(`  ${id}  jev    ERROR  ${e.message}`);
  }

  /* Voter 2: NVIDIA */
  const kind = votes[0]?.kind || 'thing';
  try {
    const v = await voteNvidia(prompt, kind);
    votes.push(v);
    console.log(`  ${id}  nvidia ${v.pass ? 'PASS' : 'fail'}  fid=${v.fidelity ?? '?'}  pd=${v.primaDonna ?? '?'}`);
  } catch (e) {
    errors.push(`nvidia: ${e.message}`);
    console.error(`  ${id}  nvidia ERROR  ${e.message}`);
  }

  /* Voter 3: Director (always runs, no network) */
  const vDir = voteDirector(prompt, c);
  votes.push(vDir);
  console.log(`  ${id}  dir    ${vDir.pass ? 'PASS' : 'fail'}  lint=${lint.ok ? 'ok' : lint.hard.slice(0, 2).join(',')}`);

  if (votes.length < 2) {
    console.log(`${id}  SKIP  not enough voters responded (${votes.length})`);
    return { id, pass: false, errors };
  }

  const result = consensus(votes);

  const itemLine = result.failedItems.length
    ? `  failed: ${result.failedItems.map((k) => { const c = result.itemConsensus[k]; return `${k}(${c.votes}/${c.total})`; }).join(', ')}`
    : '  all items consensus-pass';

  console.log(
    `${id}  ${result.pass ? 'CONSENSUS PASS' : 'consensus fail'}  fid=${result.fidelity ?? '?'}  pd=${result.pdPass ?? '?'}${itemLine}`
  );

  return { id, pass: result.pass, consensus: result, votes: votes.map((v) => ({ voter: v.voter, pass: v.pass })), errors };
}

/* ── CLI ────────────────────────────────────────────────────────────────── */
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const itemsArg = args.find((a) => a.startsWith('--items='))?.split('=').slice(1).join('=') || (args.includes('--items') ? args[args.indexOf('--items') + 1] : null);
const wanted = itemsArg ? new Set(itemsArg.split(',').map((s) => s.trim())) : null;
const items = SUITE.filter((c) => !wanted || wanted.has(c.id));

if (!items.length) { console.error('No items matched'); process.exit(1); }

console.log(`THE BAR 3-vote judge — ${items.length} item(s)${dry ? ', DRY RUN' : ''}\n`);

let passed = 0, failed = 0, skipped = 0;
for (const c of items) {
  const r = await judgeItem(c, dry);
  if (r.skip || r.dry) skipped++;
  else if (r.pass) passed++;
  else failed++;
}

console.log(`\n${passed} consensus pass  ${failed} consensus fail  ${skipped} skipped`);
if (!dry && failed) process.exit(1);
