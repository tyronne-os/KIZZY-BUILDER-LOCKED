/* harness-catchup WO2.1 (2026-12-01 23:20 CST): webperf.mjs writes a dated report with scores and vitals for all
   seven pages, the budget check names what is over, and --json reads the newest sweep back. No browser is started:
   the report writer and the budget rules are driven with made-up numbers. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PAGES, BUDGET, budgetMisses, writeReport, latest } from '../webperf.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'webperf-'));

/* 1. the seven pages, in the order the work order names them */
const want = ['index.html', 'on-site.html', 'classroom.html', 'kizzy-edu.html', 'shelf.html', 'dr-jekyll.html', 'krewe.html'];
check('seven pages are swept', PAGES.length === 7 && want.every((p) => PAGES.includes(p)));
check('budgets are the ones in the work order', BUDGET.performance === 80 && BUDGET.lcp === 2500 && BUDGET.cls === 0.1 && BUDGET.tbt === 300);

/* 2. a clean sweep is inside budget and writes a dated file plus report.md */
const good = PAGES.map((page) => ({ page, performance: 95, accessibility: 98, bestPractices: 100, lcp: 1200, cls: 0.01, tbt: 40 }));
check('a clean sweep has no misses', budgetMisses(good).length === 0);
const at = new Date('2026-12-02T05:20:00Z');
const { stamp, file } = writeReport(tmp, good, at);
check('the file is dated', /^\d{4}-\d{2}-\d{2}_\d{4}$/.test(stamp));
check('the dated json exists', fs.existsSync(file));
const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
check('all seven pages are in the file', saved.pages.length === 7);
check('scores and vitals are kept', saved.pages.every((p) => 'performance' in p && 'accessibility' in p && 'bestPractices' in p && 'lcp' in p && 'cls' in p && 'tbt' in p));
const md = fs.readFileSync(path.join(tmp, 'report.md'), 'utf8');
check('report.md has a row per page', want.every((p) => md.includes(`| ${p} |`)));
check('report.md says all inside budget', /All pages inside budget/.test(md));

/* 3. a slow page is named, with the number that broke it */
const slow = good.map((r) => (r.page === 'krewe.html' ? { ...r, lcp: 2706 } : r));
const miss = budgetMisses(slow);
check('a slow page is a miss', miss.length === 1 && miss[0].includes('krewe.html') && miss[0].includes('2706'));
const lowPerf = good.map((r) => (r.page === 'index.html' ? { ...r, performance: 62 } : r));
check('a low score is a miss', budgetMisses(lowPerf).some((m) => m.includes('index.html') && m.includes('62')));
const shifted = good.map((r) => (r.page === 'shelf.html' ? { ...r, cls: 0.2 } : r));
check('a shifting page is a miss', budgetMisses(shifted).some((m) => m.includes('shelf.html')));
const blocked = good.map((r) => (r.page === 'classroom.html' ? { ...r, tbt: 400 } : r));
check('a blocked page is a miss', budgetMisses(blocked).some((m) => m.includes('classroom.html')));

/* 4. the newest sweep is the one --json prints */
writeReport(tmp, slow, new Date('2026-12-02T06:00:00Z'));
const last = latest(tmp);
check('latest reads the newest file', last && last.pages.some((p) => p.page === 'krewe.html' && p.lcp === 2706));
check('latest on an empty folder is null', latest(path.join(tmp, 'nope')) === null);

fs.rmSync(tmp, { recursive: true, force: true });
