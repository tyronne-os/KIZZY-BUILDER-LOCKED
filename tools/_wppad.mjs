import { findChrome } from './webperf.mjs';
const cl = await import('chrome-launcher');
const { default: puppeteer } = await import('puppeteer-core');
const chrome = await cl.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
const b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}`, defaultViewport: { width: 1350, height: 940 } });
try {
  for (const page of ['dr-jekyll.html','index.html','on-site.html']) {
    const p = await b.newPage();
    await p.evaluateOnNewDocument(() => {
      window.__p = [];
      const tick = () => { const cs = getComputedStyle(document.body); window.__p.push([Math.round(performance.now()), cs.paddingTop, Math.round(document.body.getBoundingClientRect().height)]); };
      document.addEventListener('DOMContentLoaded', () => { tick(); requestAnimationFrame(tick); setTimeout(tick, 300); setTimeout(tick, 1200); });
    });
    await p.goto(`http://127.0.0.1:8099/${page}`, { waitUntil: 'load' });
    await new Promise(r => setTimeout(r, 1600));
    console.log(page, JSON.stringify(await p.evaluate(() => window.__p)));
    await p.close();
  }
} finally { await b.disconnect(); await chrome.kill(); }
