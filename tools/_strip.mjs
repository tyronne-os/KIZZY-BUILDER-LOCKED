import { findChrome } from './webperf.mjs';
const chromeLauncher = await import('chrome-launcher');
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
try {
  const { default: puppeteer } = await import('puppeteer-core');
  const b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}` });
  const p = await b.newPage();
  await p.setViewport({ width: 1350, height: 940 });
  await p.goto('http://127.0.0.1:8099/index.html', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 2500));
  console.log(await p.evaluate(() => { const s = document.getElementById('stageStrip'); const r = s.getBoundingClientRect(); return { h: r.height, kids: s.children.length, html: s.innerHTML.slice(0,120) }; }));
  await b.disconnect();
} finally { await chrome.kill(); }
