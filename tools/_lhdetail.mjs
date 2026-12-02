import { findChrome } from './webperf.mjs';
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
for (const page of process.argv.slice(2)) {
  const r = await lighthouse(`http://127.0.0.1:8099/${page}`, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: 'desktop', screenEmulation: { mobile:false, width:1350, height:940, deviceScaleFactor:1, disabled:false }, throttlingMethod: 'simulate' });
  const a = r.lhr.audits;
  console.log('===', page, 'perf', Math.round(r.lhr.categories.performance.score*100), 'LCP', Math.round(a['largest-contentful-paint'].numericValue), 'CLS', a['cumulative-layout-shift'].numericValue.toFixed(3), 'TBT', Math.round(a['total-blocking-time'].numericValue));
  const lcpEl = a['largest-contentful-paint-element'];
  console.log('LCP el:', JSON.stringify(lcpEl?.details?.items?.[0]?.node?.snippet || lcpEl?.details?.items?.[0]?.node?.selector || '').slice(0,200));
  const ls = a['layout-shift-elements'];
  for (const it of (ls?.details?.items||[]).slice(0,6)) console.log('CLS el:', (it.node?.selector||'').slice(0,120), 'score', it.score);
  const boot = a['bootup-time'];
  for (const it of (boot?.details?.items||[]).slice(0,6)) console.log('JS:', it.url.replace('http://127.0.0.1:8099',''), Math.round(it.total));
}
await chrome.kill();
