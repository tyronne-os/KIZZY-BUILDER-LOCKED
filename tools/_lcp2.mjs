import { findChrome } from './webperf.mjs';
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
const page = process.argv[2] || 'index.html';
const r = await lighthouse(`http://127.0.0.1:8099/${page}`, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'desktop', screenEmulation: { mobile:false, width:1350, height:940, deviceScaleFactor:1, disabled:false }, throttlingMethod: 'simulate' });
const a = r.lhr.audits;
for (const [k,v] of Object.entries(a)) if (/lcp|largest/i.test(k)) console.log(k, '=>', JSON.stringify(v.details||v.numericValue||v.displayValue||'').slice(0,600));
await chrome.kill();
