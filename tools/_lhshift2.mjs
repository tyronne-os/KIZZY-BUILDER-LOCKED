import { findChrome } from './webperf.mjs';
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const page = process.argv[2] || 'index.html';
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
try {
  const r = await lighthouse(`http://127.0.0.1:8099/${page}`, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'desktop', screenEmulation: { mobile:false, width:1350, height:940, deviceScaleFactor:1, disabled:false }, throttlingMethod: 'simulate' });
  const l = r.lhr;
  console.log('CLS', l.audits['cumulative-layout-shift'].numericValue.toFixed(3));
  for (const it of (l.audits['layout-shifts']?.details?.items||[])) console.log(it.score.toFixed(3), it.node?.selector, '|', (it.node?.nodeLabel||'').slice(0,40).replace(/\n/g,' '));
} finally { await chrome.kill(); }
