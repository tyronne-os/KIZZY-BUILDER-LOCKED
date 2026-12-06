#!/usr/bin/env node
/* _navpad.mjs — put the nav bar's body padding in each page head so it lands before first paint */
import { readFileSync, writeFileSync } from 'node:fs';

const pages = ['classroom', 'dr-jekyll', 'holla', 'holla-mix', 'holla-tools', 'index', 'kizzy-edu', 'krewe', 'library', 'on-site', 'report', 'security', 'studio', 'tj-team', 'highclere-backend'];
const TAG = '<style id="kz-nav-pad">body{padding-top:48px!important}</style>';
for (const p of pages) {
  const f = `web/${p}.html`;
  let s = readFileSync(f, 'utf8');
  if (s.includes('kz-nav-pad')) { console.log('skip', f); continue; }
  const i = s.indexOf('<head>');
  if (i < 0) { console.log('NO HEAD', f); continue; }
  s = s.slice(0, i + 6) + '\n' + TAG + s.slice(i + 6);
  writeFileSync(f, s);
  console.log('padded', f);
}
