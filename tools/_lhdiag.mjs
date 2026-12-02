import { findChrome } from './webperf.mjs';
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const page = process.argv[2] || 'index.html';
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
try {
  const r = await lighthouse(`http://127.0.0.1:8099/${page}`, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'desktop', screenEmulation: { mobile:false, width:1350, height:940, deviceScaleFactor:1, disabled:false }, throttlingMethod: 'simulate' });
  const l = r.lhr;
  console.log('perf', Math.round(l.categories.performance.score*100), 'LCP', l.audits['largest-contentful-paint'].numericValue, 'CLS', l.audits['cumulative-layout-shift'].numericValue, 'TBT', l.audits['total-blocking-time'].numericValue);
  const ls = l.audits['layout-shift-elements'];
  if (ls?.details?.items) for (const it of ls.details.items.slice(0,8)) console.log('SHIFT', JSON.stringify(it.node?.snippet||'').slice(0,160), it.score);
  const lcpEl = l.audits['largest-contentful-paint-element'];
  if (lcpEl?.details?.items?.[0]?.items?.[0]) console.log('LCPEL', JSON.stringify(lcpEl.details.items[0].items[0].node?.snippet||'').slice(0,200));
  const boot = l.audits['bootup-time'];
  if (boot?.details?.items) for (const it of boot.details.items.slice(0,8)) console.log('BOOT', it.url, Math.round(it.total));
  const long = l.audits['long-tasks'];
  if (long?.details?.items) for (const it of long.details.items.slice(0,8)) console.log('LONG', it.url, Math.round(it.duration), it.startTime);
} finally { await chrome.kill(); }
