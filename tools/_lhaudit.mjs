import { findChrome } from './webperf.mjs';
const chromePath = findChrome();
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const page = process.argv[2] || 'index.html';
const c = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new','--no-sandbox','--disable-gpu'] });
try {
  const r = await lighthouse((process.env.KIZZY_BASE||'http://127.0.0.1:8099')+'/'+page, { port:c.port, output:'json', logLevel:'error', onlyCategories:['performance'], formFactor:'desktop', screenEmulation:{mobile:false,width:1350,height:940,deviceScaleFactor:1,disabled:false}, throttlingMethod:'simulate' });
  const l = r.lhr;
  console.log('score', Math.round(l.categories.performance.score*100));
  for (const k of Object.keys(1?{}:{})){}
  for (const id of ['lcp-lazy-loaded','prioritize-lcp-image','largest-contentful-paint-element','largest-contentful-paint-element','lcp-breakdown','font-display','server-response-time','uses-responsive-images','offscreen-images','total-byte-weight','largest-contentful-paint','cumulative-layout-shift','total-blocking-time','render-blocking-resources','unused-javascript','bootup-time','mainthread-work-breakdown','dom-size','legacy-javascript','network-requests','layout-shifts']) {
    const a = l.audits[id]; if(!a) continue;
    console.log('---', id, a.displayValue||'', a.numericValue??'');
    if (a.details && a.details.items) for (const it of a.details.items.slice(0,10)) console.log('   ', JSON.stringify(it).slice(0,320));
  }
} finally { await c.kill(); }
