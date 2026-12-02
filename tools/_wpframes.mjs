import { findChrome } from './webperf.mjs';
const cl = await import('chrome-launcher');
const { default: puppeteer } = await import('puppeteer-core');
const chrome = await cl.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
const b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}`, defaultViewport: { width: 1350, height: 940 } });
try {
  const p = await b.newPage();
  await p.evaluateOnNewDocument(() => {
    window.__f = [];
    const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.top) + '/' + Math.round(r.height); };
    const tick = () => { window.__f.push([Math.round(performance.now()), q('#work'), q('#dock'), q('main.center'), q('.topbar'), q('#stage'), document.body.childElementCount, getComputedStyle(document.body).display]); if (window.__f.length < 40) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await p.goto('http://127.0.0.1:8099/dr-jekyll.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1500));
  let last = '';
  for (const row of await p.evaluate(() => window.__f)) { const s = JSON.stringify(row); if (s !== last) { console.log(s); last = s; } }
} finally { await b.disconnect(); await chrome.kill(); }
