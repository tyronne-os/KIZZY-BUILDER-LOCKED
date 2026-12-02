import { findChrome } from './webperf.mjs';
const puppeteer = await import('puppeteer-core');
const b = await puppeteer.default.launch({ executablePath: findChrome(), headless: 'new', args: ['--no-sandbox','--disable-gpu'] });
const p = await b.newPage(); await p.setViewport({ width:1350, height:940 });
await p.evaluateOnNewDocument(() => {
  window.__log = [];
  let last = '';
  const tick = () => { const w = document.getElementById('work');
    if (w) { const cs = getComputedStyle(w);
      const s = `w ${w.clientWidth} padR ${cs.paddingRight} cols ${cs.gridTemplateColumns} sheets ${document.styleSheets.length} view ${document.body.dataset.view}`;
      if (s !== last) { last = s; window.__log.push([performance.now()|0, s]); } } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
await p.goto('http://127.0.0.1:8099/dr-jekyll.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 1500));
console.log(JSON.stringify(await p.evaluate(() => window.__log), null, 1));
await b.close();
