import { findChrome } from './webperf.mjs';
const chromeLauncher = await import('chrome-launcher');
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
try {
  const { default: puppeteer } = await import('puppeteer-core');
  const b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}` });
  const p = await b.newPage();
  await p.setViewport({ width: 1350, height: 940 });
  await p.evaluateOnNewDocument(() => {
    window.__log = [];
    const t0 = performance.now();
    const snap = () => {
      const el = document.getElementById('createBar');
      const tabs = document.querySelector('#createBar .kc-tabs');
      const strip = document.getElementById('stageStrip');
      if (el) window.__log.push([Math.round(performance.now()-t0), Math.round(el.getBoundingClientRect().top), Math.round(el.getBoundingClientRect().height), tabs?Math.round(tabs.getBoundingClientRect().height):-1, strip?Math.round(strip.getBoundingClientRect().height):-1]);
    };
    const iv = setInterval(snap, 100);
    setTimeout(() => clearInterval(iv), 4000);
  });
  await p.goto('http://127.0.0.1:8099/index.html', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 4500));
  const log = await p.evaluate(() => window.__log);
  let prev = null;
  for (const row of log) { const k = row.slice(1).join(','); if (k !== prev) { console.log(row.join(' ')); prev = k; } }
  await b.disconnect();
} finally { await chrome.kill(); }
