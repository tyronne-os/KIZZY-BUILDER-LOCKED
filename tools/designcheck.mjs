#!/usr/bin/env node
/* designcheck.mjs — Ashley checks for Kizzy Design (2026-12-01 CST)
   node tools/designcheck.mjs <1..6>   exit 0 = pass, 1 = fail with the reason */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const rd = (p) => fs.existsSync(path.join(ROOT, p)) ? fs.readFileSync(path.join(ROOT, p), 'utf8') : null;
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };
const n = Number(process.argv[2]);

const design = rd('.kizzy/DESIGN.md');
const edu = rd('web/kizzy-edu.html');
const css = rd('web/kizzy-components.css');

if (n === 1) {
  if (!design) fail('.kizzy/DESIGN.md missing');
  const fm = /^---\n([\s\S]*?)\n---/.exec(design);
  if (!fm) fail('no YAML front matter');
  for (const k of ['name:', 'colors:', 'typography:', 'rounded:', 'spacing:']) if (!fm[1].includes(k)) fail(`front matter lacks ${k}`);
  const heads = design.slice(fm[0].length).match(/^##\s+.+$/gm) || [];
  if (heads.length < 6) fail(`${heads.length} prose sections, need 6`);
} else if (n === 2) {
  if (!design) fail('.kizzy/DESIGN.md missing');
  const block = /\ncolors:\n([\s\S]*?)\n[a-z]/.exec(design)?.[1] || '';
  const roles = ['primary', 'on-primary', 'secondary', 'on-secondary', 'tertiary', 'error', 'surface', 'on-surface'];
  for (const r of roles) if (!new RegExp(`^\\s+${r}:\\s*['"]?#[0-9a-fA-F]{6}['"]?`, 'm').test(block)) fail(`color role ${r} missing or not a 6-digit hex`);
} else if (n === 3) {
  if (!edu) fail('web/kizzy-edu.html missing');
  if (!/shelf/i.test(edu) || !/book|cover|spine/i.test(edu)) fail('page shows no shelf of books');
} else if (n === 4) {
  if (!edu) fail('web/kizzy-edu.html missing');
  for (const w of ['family', 'publisher', 'field']) if (!new RegExp(w, 'i').test(edu)) fail(`covers never show ${w}`);
} else if (n === 5) {
  if (!css) fail('web/kizzy-components.css missing');
  for (const c of ['.kz-cam', '.kz-badge', '.kz-ticker', '.kz-render-panel', '.kz-nav', '.kz-job-row', '.kz-btn-primary', '.kz-btn-ghost']) if (!css.includes(c)) fail(`class ${c} missing`);
} else if (n === 6) {
  for (const f of ['.kizzy/DESIGN.md', 'web/kizzy-edu.html', 'web/kizzy-components.css', 'web/index.html']) {
    const t = rd(f); if (!t) continue;
    if (/\bAI\b/.test(t)) fail(`${f} contains the two-letter word`);
    if (/huggingface\.co|\bhf\.co\/|hf\.space/i.test(t)) fail(`${f} has an outside model hub address`);
  }
} else fail('use 1..6');
console.log('PASS');
