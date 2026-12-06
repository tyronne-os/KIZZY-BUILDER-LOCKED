import { findChrome } from './webperf.mjs';
const puppeteer = await import('puppeteer-core');
const b = await puppeteer.default.launch({ executablePath: findChrome(), headless: 'new', args: ['--no-sandbox','--disable-gpu'] });
const p = await b.newPage(); await p.setViewport({ width:1350, height:940 });
await p.evaluateOnNewDocument(() => {
  window.__log = [];
  const snap = (t) => { const w = document.getElementById('work'); window.__log.push([t, document.body.className, document.documentElement.className, w ? w.getBoundingClientRect().width + 'x' + w.getBoundingClientRect().height : '-']); };
  addEventListener('DOMContentLoaded', () => { snap('dcl'); for (const ms of [50,150,300,600,1200,2000]) setTimeout(() => snap(ms), ms); });
});
await p.goto('http://127.0.0.1:8099/dr-jekyll.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 2600));
console.log(JSON.stringify(await p.evaluate(() => window.__log), null, 1));
await b.close();
