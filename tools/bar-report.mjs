#!/usr/bin/env node
/* Builds the report for a THE BAR run (relay step 5, 2026-11-29 CST): one table per round with the change for each
   item against the previous run that scored the same item, then the Jev frame checks from --render.

   node tools/bar-report.mjs --rounds a.ndjson,b.ndjson --out docs/tests/reports/20261129-2100.md \
        --command "bash tools/bar-run.sh --items i01 --lens cooke_s4" [--render render.json] */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d = '') => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const files = String(opt('rounds')).split(',').filter(Boolean);
const out = opt('out');
const command = opt('command', 'bash tools/bar-run.sh');
const renderFile = opt('render');
/* The moment this run started: "change" compares against runs from before it, never against this run's own rounds. */
const since = Number(opt('since')) || null;

const readLines = (f) => fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
const rounds = files.map((f) => { const l = readLines(f); return { cases: l.filter((o) => o.case).map((o) => o.case), done: l.find((o) => o.done)?.done || null, error: l.find((o) => o.error)?.error || null }; });
const done = [...rounds].reverse().find((r) => r.done)?.done || null;
const at = done?.at || Date.now();

/* Previous run per item: the latest stored result before this run started. */
let history = [];
try { history = fs.readFileSync(path.join(ROOT, 'data', 'thebar-runs.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((h) => h.at < (since || at)).reverse(); } catch {}
const prevMean = (id) => { for (const h of history) { const r = (h.results || []).find((x) => x.id === id); if (r && typeof r.mean === 'number' && !r.error) return r.mean; } return null; };
const signed = (n) => (n == null ? '—' : `${n >= 0 ? '+' : ''}${n}`);
const tf = (v) => (v === true ? 'yes' : v === false ? 'no' : v == null ? '—' : String(v));
const seen = (v) => (v === true ? '✓' : v === false ? '✗' : '—');
const cell = (s) => String(s ?? '—').replace(/\|/g, '/').replace(/\s+/g, ' ').slice(0, 220);

const rows = [];
rounds.forEach((r, i) => {
  for (const c of r.cases) {
    const prev = prevMean(c.id);
    const change = typeof c.mean === 'number' && prev != null ? Math.round((c.mean - prev) * 10) / 10 : null;
    const fix = c.error ? c.error : `${c.fix || ''}${c.jevItems ? ` (Jev: ${Object.keys(c.jevItems).join(', ')})` : ''}`;
    rows.push(`| ${c.id} | ${i + 1} | ${c.error ? '—' : c.mean} | ${tf(c.jev)} | ${c.fidelity ?? '—'} | ${tf(c.primaDonna)} | ${seen(c.lensSeen)} | ${c.pass ? 'PASS' : 'FAIL'} | ${signed(change)} | ${cell(fix)} |`);
  }
});

const last = rounds.at(-1);
const passed = last?.done ? last.done.passed : last?.cases.filter((c) => c.pass).length;
const total = last?.done ? last.done.cases : last?.cases.length;
const mean = last?.done ? last.done.mean : last?.cases.length ? Math.round((last.cases.reduce((a, c) => a + (c.mean || 0), 0) / last.cases.length) * 10) / 10 : 0;
const changed = rounds.find((r) => r.done?.change != null)?.done?.change;

const stamp = new Date(at).toLocaleString('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
let md = `# THE BAR · ${stamp} CST\n\n\`${command}\`\n\n`;
md += `Saved prompts scored${done?.lens ? ` with the ${done.lens} lens` : ''}. ${rounds.length} round${rounds.length === 1 ? '' : 's'}, ${total} item${total === 1 ? '' : 's'}.\n\n`;
if (done?.error) md += `**Run error:** ${done.error}\n\n`;
md += `| item | round | DeepSeek mean | Jev pass | director_fidelity | prima_donna | lens_seen | result | change | fix |\n|---|---|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n`;
md += `**${passed} of ${total} pass · mean ${mean}${changed != null ? ` · whole-run change ${signed(changed)} against the last run of the same size` : ''}.**\n`;

if (renderFile) {
  /* Render results: clip name, frames at start/middle/end, and Jev's verdict on each frame. */
  const R = JSON.parse(fs.readFileSync(renderFile, 'utf8'));
  md += `\n## Rendered frames · Jev on the frame\n\n`;
  md += `| item | clip | frame | Jev pass | director_fidelity | prima_donna | star_box | fix |\n|---|---|---|---|---|---|---|---|\n`;
  for (const r of R) {
    if (r.error) { md += `| ${r.id} | — | — | — | — | — | — | ${cell(r.error)} |\n`; continue; }
    for (const f of r.frames || []) md += `| ${r.id} | ${cell(r.clip)} | ${f.at} | ${f.error ? 'error' : tf(f.pass)} | ${f.fidelity ?? '—'} | ${tf(f.primaDonna)} | ${cell(f.starBox ? JSON.stringify(f.starBox) : '—')} | ${cell(f.error || f.fix || '')} |\n`;
  }
  md += `\nRenders ran only with TJ's YES, on a server TJ had already started. THE BAR never starts or stops it.\n`;
}

md += `\nFree checks: \`node tools/bar-lint.mjs\` · prompts: \`docs/tests/prompts/<item>.txt\` (history kept beside them).\n`;
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, md); console.log(`report: ${out}`); } else process.stdout.write(md);
