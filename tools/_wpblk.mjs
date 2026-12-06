import { findChrome } from './webperf.mjs';
const cl = await import('chrome-launcher');
const { default: puppeteer } = await import('puppeteer-core');
const chrome = await cl.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
const b = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}`, defaultViewport: { width: 1350, height: 940 } });
const block = process.argv[2] || '';
try {
  const p = await b.newPage();
  if (block) { await p.setRequestInterception(true); p.on('request', (r) => (block.split(',').some((x) => r.url().includes(x)) ? r.abort() : r.continue())); }
  await p.evaluateOnNewDocument(() => {
    window.__s = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (e.hadRecentInput) continue; window.__s.push([Math.round(e.startTime), Number(e.value.toFixed(3)), (e.sources||[]).map(s=>{const n=s.node;return n?n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(typeof n.className==='string'&&n.className?'.'+n.className.trim().split(/\s+/).join('.'):''):'?'})]); } }).observe({ type: 'layout-shift', buffered: true });
  });
  await p.goto('http://127.0.0.1:8099/dr-jekyll.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 2500));
  const s = await p.evaluate(() => window.__s);
  console.log('block[' + block + ']', 'CLS', s.reduce((a, x) => a + x[1], 0).toFixed(3));
  for (const x of s) console.log('  ', JSON.stringify(x));
} finally { await b.disconnect(); await chrome.kill(); }
