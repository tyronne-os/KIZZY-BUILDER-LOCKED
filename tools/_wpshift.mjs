#!/usr/bin/env node
/* _wpshift.mjs — watch live layout shifts and the LCP element (temp) */
import { findChrome } from './webperf.mjs';
const BASE = process.env.KIZZY_BASE || 'http://127.0.0.1:8099';
const page = process.argv[2] || 'index.html';
const chromeLauncher = await import('chrome-launcher');
const { default: puppeteer } = await import('puppeteer-core');
const chrome = await chromeLauncher.launch({ chromePath: findChrome(), chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
const browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${chrome.port}`, defaultViewport: { width: 1350, height: 940 } });
try {
  const p = await browser.newPage();
  await p.evaluateOnNewDocument(() => {
    window.__shifts = []; window.__lcp = null;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        if (e.hadRecentInput) continue;
        const src = (e.sources || []).map((s) => {
          const n = s.node;
          if (!n) return '?';
          const id = n.id ? '#' + n.id : '';
          const cls = n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : '';
          return n.tagName.toLowerCase() + id + cls;
        });
        window.__shifts.push({ v: Number(e.value.toFixed(4)), src, t: Math.round(e.startTime) });
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => {
      const e = l.getEntries().at(-1);
      const n = e.element;
      if (n) window.__lcp = { t: Math.round(e.startTime), sel: n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : ''), snip: (n.outerHTML || '').slice(0, 110) };
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  });
  await p.goto(`${BASE}/${page}`, { waitUntil: 'load', timeout: 60000 });
  await new Promise((r) => setTimeout(r, 3000));
  const out = await p.evaluate(() => ({ shifts: window.__shifts, lcp: window.__lcp, cls: window.__shifts.reduce((a, s) => a + s.v, 0) }));
  console.log('CLS', out.cls.toFixed(3), 'LCP', JSON.stringify(out.lcp));
  const bySrc = {};
  for (const s of out.shifts) for (const x of s.src) bySrc[x] = (bySrc[x] || 0) + s.v / s.src.length;
  for (const [k, v] of Object.entries(bySrc).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log('  ', v.toFixed(3), k);
  console.log('  first shifts:', JSON.stringify(out.shifts.slice(0, 5)));
} finally { await browser.disconnect(); await chrome.kill(); }
