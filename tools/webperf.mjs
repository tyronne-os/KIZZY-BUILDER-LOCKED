#!/usr/bin/env node
/* webperf.mjs — Lighthouse sweep over the Kizzy Harness pages (2026-12-01 CST)
   node tools/webperf.mjs            run the sweep, write data/webperf/<date>.json + report.md
   node tools/webperf.mjs --json     print the latest saved result
   node tools/webperf.mjs --budget   exit 1 if any page misses a budget
   Budgets: performance 80+, LCP < 2.5 s, CLS < 0.1, TBT < 300 ms. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'data', 'webperf');
const BASE = process.env.KIZZY_BASE || 'http://127.0.0.1:8099';

export const PAGES = ['index.html', 'on-site.html', 'classroom.html', 'kizzy-edu.html', 'shelf.html', 'dr-jekyll.html', 'krewe.html'];
export const BUDGET = { performance: 80, lcp: 2500, cls: 0.1, tbt: 300 };

/* Chromium from the local Puppeteer cache; nothing is downloaded. */
export function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const base = path.join(os.homedir(), '.cache', 'puppeteer', 'chrome');
  if (!fs.existsSync(base)) return null;
  for (const dir of fs.readdirSync(base)) {
    const p = path.join(base, dir, 'chrome-linux64', 'chrome');
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/* One page, one run. Returns the numbers the report keeps. */
export async function auditPage(page, chromePath) {
  const { default: lighthouse } = await import('lighthouse');
  const chromeLauncher = await import('chrome-launcher');
  const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
  try {
    const r = await lighthouse(`${BASE}/${page}`, {
      port: chrome.port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance', 'accessibility', 'best-practices'],
      formFactor: 'desktop',
      screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
      throttlingMethod: 'simulate',
    });
    const l = r.lhr;
    const score = (k) => Math.round((l.categories[k]?.score ?? 0) * 100);
    return {
      page,
      performance: score('performance'),
      accessibility: score('accessibility'),
      bestPractices: score('best-practices'),
      lcp: Math.round(l.audits['largest-contentful-paint']?.numericValue ?? 0),
      cls: Number((l.audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(3)),
      tbt: Math.round(l.audits['total-blocking-time']?.numericValue ?? 0),
    };
  } finally {
    await chrome.kill();
  }
}

/* Which pages miss a budget, and why. Empty list = all inside. */
export function budgetMisses(results) {
  const out = [];
  for (const r of results) {
    if (r.performance < BUDGET.performance) out.push(`${r.page}: performance ${r.performance} < ${BUDGET.performance}`);
    if (r.lcp >= BUDGET.lcp) out.push(`${r.page}: LCP ${r.lcp} ms >= ${BUDGET.lcp} ms`);
    if (r.cls >= BUDGET.cls) out.push(`${r.page}: CLS ${r.cls} >= ${BUDGET.cls}`);
    if (r.tbt >= BUDGET.tbt) out.push(`${r.page}: TBT ${r.tbt} ms >= ${BUDGET.tbt} ms`);
  }
  return out;
}

/* The dated file and the readable report, written together. */
export function writeReport(dir, results, at = new Date()) {
  fs.mkdirSync(dir, { recursive: true });
  const stamp = at.toISOString().slice(0, 16).replace('T', '_').replace(':', '');
  const data = { at: at.toISOString(), base: BASE, budget: BUDGET, pages: results };
  fs.writeFileSync(path.join(dir, `${stamp}.json`), JSON.stringify(data, null, 2));
  const lines = [
    `# Web performance — ${stamp} CST`,
    '',
    `Base ${BASE}. Budgets: performance ${BUDGET.performance}+, LCP < ${BUDGET.lcp} ms, CLS < ${BUDGET.cls}, TBT < ${BUDGET.tbt} ms.`,
    '',
    '| Page | Performance | Accessibility | Best practices | LCP ms | CLS | TBT ms |',
    '|---|---|---|---|---|---|---|',
    ...results.map((r) => `| ${r.page} | ${r.performance} | ${r.accessibility} | ${r.bestPractices} | ${r.lcp} | ${r.cls} | ${r.tbt} |`),
    '',
  ];
  const miss = budgetMisses(results);
  lines.push(miss.length ? '## Over budget\n' : '## All pages inside budget\n', ...miss.map((m) => `- ${m}`), '');
  fs.writeFileSync(path.join(dir, 'report.md'), lines.join('\n'));
  return { stamp, file: path.join(dir, `${stamp}.json`) };
}

/* Newest saved sweep, or null. */
export function latest(dir = OUT) {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}_\d{4}\.json$/.test(f)).sort();
  if (!files.length) return null;
  return JSON.parse(fs.readFileSync(path.join(dir, files.at(-1)), 'utf8'));
}

async function main() {
  const arg = process.argv[2] || '';
  if (arg === '--json') {
    const l = latest();
    if (!l) { console.error('no sweep saved yet: run node tools/webperf.mjs'); process.exit(1); }
    console.log(JSON.stringify(l, null, 2));
    return;
  }
  if (arg === '--budget') {
    const l = latest();
    if (!l) { console.error('no sweep saved yet: run node tools/webperf.mjs'); process.exit(1); }
    const miss = budgetMisses(l.pages);
    if (miss.length) { console.error('OVER BUDGET:\n' + miss.join('\n')); process.exit(1); }
    console.log(`all ${l.pages.length} pages inside budget (${l.at})`);
    return;
  }
  const chromePath = findChrome();
  if (!chromePath) { console.error('no Chromium found in ~/.cache/puppeteer/chrome'); process.exit(1); }
  const results = [];
  for (const page of PAGES) {
    process.stderr.write(`auditing ${page} … `);
    try {
      const r = await auditPage(page, chromePath);
      results.push(r);
      process.stderr.write(`perf ${r.performance}\n`);
    } catch (e) {
      process.stderr.write(`failed: ${e.message}\n`);
      results.push({ page, performance: 0, accessibility: 0, bestPractices: 0, lcp: 0, cls: 0, tbt: 0, error: e.message });
    }
  }
  const { file } = writeReport(OUT, results);
  console.log(`wrote ${path.relative(ROOT, file)} and data/webperf/report.md`);
  const miss = budgetMisses(results);
  if (miss.length) console.log('over budget:\n' + miss.join('\n'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
