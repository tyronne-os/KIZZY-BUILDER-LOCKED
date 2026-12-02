import { findChrome } from './webperf.mjs';
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const page = process.argv[2] || 'index.html';
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
try {
  const r = await lighthouse(`http://127.0.0.1:8099/${page}`, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'desktop', screenEmulation: { mobile:false, width:1350, height:940, deviceScaleFactor:1, disabled:false }, throttlingMethod: 'simulate' });
  const l = r.lhr;
  console.log('perf', Math.round(l.categories.performance.score*100), 'CLS', l.audits['cumulative-layout-shift'].numericValue.toFixed(3));
  for (const a of ['layout-shifts','layout-shift-elements','non-composited-animations','cls-culprits-insight']) {
    const au = l.audits[a];
    if (!au) continue;
    const items = au.details?.items || [];
    console.log('==', a, items.length);
    for (const it of items.slice(0,10)) console.log('  ', JSON.stringify(it).slice(0,300));
  }
} finally { await chrome.kill(); }
