import { findChrome } from './webperf.mjs';
const cl = await import('chrome-launcher');
const { default: puppeteer } = await import('puppeteer-core');
const chrome = await cl.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
const b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}`, defaultViewport: { width: 1350, height: 940 } });
try {
  const p = await b.newPage();
  await p.evaluateOnNewDocument(() => {
    window.__r = [];
    const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; };
    const snap = (tag) => window.__r.push([tag, Math.round(performance.now()), q('#work'), q('#dock'), q('#stage'), q('main.center'), document.body.className]);
    document.addEventListener('DOMContentLoaded', () => { snap('dcl'); requestAnimationFrame(() => snap('raf1')); setTimeout(() => snap('t150'), 150); setTimeout(() => snap('t400'), 400); setTimeout(() => snap('t1200'), 1200); });
  });
  await p.goto('http://127.0.0.1:8099/dr-jekyll.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1600));
  const rows = await p.evaluate(() => window.__r);
  for (const row of rows) console.log(JSON.stringify(row));
} finally { await b.disconnect(); await chrome.kill(); }
