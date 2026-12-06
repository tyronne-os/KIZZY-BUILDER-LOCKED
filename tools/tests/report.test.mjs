/* WO5.5: the report exists with the who, what, when, where, how, RACI and security sections, and holds no secrets. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const md = fs.readFileSync(path.join(ROOT, 'docs', 'REPORT_2026-12-02.md'), 'utf8');
for (const h of ['The short version: who, what, when, where, how', 'By the numbers', 'What happened', 'How it happened', 'Who: RACI for the failures', 'The security investigation', 'Deleted logs and files', 'Changes to the account', 'Changes to the firewall', 'Decisions only TJ can make']) assert.ok(md.includes(h), `section missing: ${h}`);
for (const w of ['**What happened.**', '**When.**', '**Where.**', '**How.**', '**Who.**']) assert.ok(md.includes(w), `5W missing: ${w}`);
assert.ok(!/\bAI\b/.test(md), 'two-letter word in report');
assert.ok(!/huggingface|hugging face/i.test(md), 'outside hub named in report');
assert.ok(!/(nvapi-|sk-[A-Za-z0-9]{16}|ghp_|hf_[A-Za-z0-9]{16}|[a-f0-9]{64})/.test(md), 'secret-looking string in report');
execFileSync('node', [path.join(ROOT, 'tools', 'report-build.mjs')]);
const html = fs.readFileSync(path.join(ROOT, 'web', 'report-2026-12-02.html'), 'utf8');
assert.ok(!html.includes('{{'), 'placeholder left in page');
assert.ok(/kizzy-forge/.test(html) && /harness-catchup/.test(html), 'project RACI not filled');
assert.ok((html.match(/<table>/g) || []).length >= 4, 'tables rendered');
console.log('report: ok');
