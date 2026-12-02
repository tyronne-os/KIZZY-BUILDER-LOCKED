#!/usr/bin/env node
/* _kids.mjs — heights of #app children on index (scratch) */
import puppeteer from 'puppeteer-core';
import { findChrome } from './webperf.mjs';

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const p = await browser.newPage();
await p.setViewport({ width: 1350, height: 940 });
await p.goto('http://127.0.0.1:8099/index.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 2500));
console.log(await p.evaluate(() => [...document.getElementById('app').children]
  .map(c => { const r = c.getBoundingClientRect(); return `${c.tagName}#${c.id}.${c.className} top=${r.top} h=${r.height}`; }).join('\n')));
await browser.close();
