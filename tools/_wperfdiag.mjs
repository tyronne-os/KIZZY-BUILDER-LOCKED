#!/usr/bin/env node
/* _wperfdiag.mjs — one page, the LCP element and the biggest layout shifts (temp) */
import { findChrome } from './webperf.mjs';
const BASE = process.env.KIZZY_BASE || 'http://127.0.0.1:8099';
const page = process.argv[2] || 'index.html';
const chromePath = findChrome();
const { default: lighthouse } = await import('lighthouse');
const chromeLauncher = await import('chrome-launcher');
const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
try {
  const r = await lighthouse(`${BASE}/${page}`, {
    port: chrome.port, output: 'json', logLevel: 'error',
    onlyCategories: ['performance'], formFactor: 'desktop',
    screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
    throttlingMethod: 'simulate',
  });
  const a = r.lhr.audits;
  const lcp = a['largest-contentful-paint-element'];
  console.log('LCP', Math.round(a['largest-contentful-paint']?.numericValue || 0));
  for (const it of (lcp?.details?.items || [])) {
    const n = it.node || (it.items && it.items[0] && it.items[0].node);
    if (n) console.log('  LCP element:', n.selector, '|', (n.snippet || '').slice(0, 120));
  }
  const cls = a['layout-shift-elements'];
  console.log('CLS', a['cumulative-layout-shift']?.numericValue);
  for (const it of (cls?.details?.items || []).slice(0, 8)) {
    console.log('  shift score', it.score, it.node?.selector, '|', (it.node?.snippet || '').slice(0, 100));
  }
  const opp = a['bootup-time'];
  for (const it of (a['mainthread-work-breakdown']?.details?.items || [])) console.log('  mainthread', it.groupLabel, Math.round(it.duration));
  for (const it of (opp?.details?.items || []).slice(0, 8)) console.log('  bootup', it.url && it.url.slice(0, 90), Math.round(it.total || 0));
} finally { await chrome.kill(); }
