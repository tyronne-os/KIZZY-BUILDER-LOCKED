import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
const base = path.join(os.homedir(), '.cache', 'puppeteer', 'chrome');
let chromePath = null;
for (const d of fs.readdirSync(base)) { const p = path.join(base, d, 'chrome-linux64', 'chrome'); if (fs.existsSync(p)) chromePath = p; }
const page = process.argv[2] || 'index.html';
const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
const r = await lighthouse('http://127.0.0.1:8099/' + page, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'desktop', screenEmulation: { disabled: true } });
await chrome.kill();
const a = r.lhr.audits;
const show = (id, n = 6) => {
  const x = a[id]; if (!x) return console.log('no', id);
  const items = x.details?.items || [];
  console.log('==', id, x.displayValue || x.score);
  for (const it of items.slice(0, n)) {
    const node = it.node || {};
    console.log('  ', JSON.stringify({ sel: node.selector, snip: (node.snippet || '').slice(0, 90), score: it.score, bytes: it.totalBytes || it.wastedBytes, ms: it.wastedMs, dur: it.duration, url: (it.url || '').slice(0, 80), val: it.value !== undefined ? it.value : undefined }));
  }
};
show('layout-shifts', 40);
show('largest-contentful-paint-element', 2);
show('bootup-time', 6);
show('long-tasks', 6);
show('unused-javascript', 5);
show('unused-css-rules', 4);
show('render-blocking-resources', 6);
show('mainthread-work-breakdown', 8);
