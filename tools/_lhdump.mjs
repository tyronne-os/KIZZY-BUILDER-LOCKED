import { findChrome } from './webperf.mjs';
const chromePath = findChrome();
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const page = process.argv[2] || 'index.html';
const c = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
try {
  const r = await lighthouse('http://127.0.0.1:8099/'+page, { port:c.port, output:'json', logLevel:'error', onlyCategories:['performance'], formFactor:'desktop', screenEmulation:{mobile:false,width:1350,height:940,deviceScaleFactor:1,disabled:false}, throttlingMethod:'simulate' });
  const l = r.lhr;
  for (const [id,a] of Object.entries(l.audits)) {
    if (!/lcp|shift|dom-size|element/i.test(id)) continue;
    if (!a.details) { console.log(id, a.displayValue||''); continue; }
    console.log('==', id, a.displayValue||'');
    for (const it of (a.details.items||[]).slice(0,6)) console.log('  ', JSON.stringify(it).slice(0,400));
  }
} finally { await c.kill(); }
