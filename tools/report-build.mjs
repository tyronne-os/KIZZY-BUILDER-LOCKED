#!/usr/bin/env node
/* report-build.mjs — renders docs/REPORT_2026-12-02.md to web/report-2026-12-02.html (2026-12-01 CST)
   Fills {{PROJECT_RACI}} from the live RACI data so the report and the On-Site page always agree.  node tools/report-build.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { load } from '../server/raci.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'docs', 'REPORT_2026-12-02.md');
const OUT = path.join(ROOT, 'web', 'report-2026-12-02.html');

const raciTable = () => ['| Project | WO | Work order | R | A | C | I |', '|---|---|---|---|---|---|---|',
  ...load(ROOT).rows.map((r) => `| ${r.project} | WO-${r.wo} | ${r.title} | ${r.R} | ${r.A} | ${r.C} | ${r.I} |`)].join('\n');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');

export function render(md) {
  const lines = md.split('\n'); const out = []; let i = 0;
  const flushPara = (buf) => { if (buf.length) out.push(`<p>${inline(buf.join(' '))}</p>`); };
  let para = [];
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*$/.test(l)) { flushPara(para); para = []; i++; continue; }
    if (/^---+$/.test(l)) { flushPara(para); para = []; out.push('<hr>'); i++; continue; }
    const h = /^(#{1,3})\s+(.*)$/.exec(l);
    if (h) { flushPara(para); para = []; out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\|/.test(l) && /^\|[-| :]+\|$/.test(lines[i + 1] || '')) {
      flushPara(para); para = [];
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(l); i += 2; const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(cells(lines[i])); i++; }
      out.push(`<div class="tw"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (/^(\s*)([-*]|\d+\.)\s+/.test(l)) {
      flushPara(para); para = [];
      const ordered = /^\s*\d+\./.test(l); const items = [];
      while (i < lines.length && /^(\s*)([-*]|\d+\.)\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, '')); i++; }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    para.push(l.trim()); i++;
  }
  flushPara(para);
  return out.join('\n');
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const md = fs.readFileSync(SRC, 'utf8').replace('{{PROJECT_RACI}}', raciTable());
  const title = /^#\s+(.+)$/m.exec(md)[1];
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
:root{--bg:#0b0b12;--ink:#e9e6df;--mut:#8d8aa0;--gold:#f6d77a;--red:#ff5d5d;--line:rgba(255,255,255,.12)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.65 Georgia,'Times New Roman',serif}
main{max-width:860px;margin:0 auto;padding:64px 22px 120px}
h1{font:800 40px/1.12 Georgia,serif;margin:0 0 18px;letter-spacing:-.01em}
h2{font:700 24px/1.25 Georgia,serif;margin:52px 0 10px;color:var(--gold);border-top:1px solid var(--line);padding-top:26px}
h3{font:700 18px/1.3 Georgia,serif;margin:30px 0 8px;color:#fff}
p,li{max-width:70ch}li{margin:5px 0}b{color:#fff}i{color:var(--mut)}
code{font:13px 'JetBrains Mono',monospace;background:rgba(255,255,255,.07);padding:1px 6px;border-radius:5px;color:#ffd9a0}
hr{border:0;border-top:1px solid var(--line);margin:34px 0}
.tw{overflow-x:auto;margin:16px 0}table{border-collapse:collapse;font:13px/1.45 'JetBrains Mono',monospace;min-width:100%}
th{text-align:left;color:var(--gold);padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
td{padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.top{font:12px 'JetBrains Mono',monospace;color:var(--mut);margin-bottom:22px}.top a{color:var(--gold)}
</style></head><body><main><div class="top"><a href="/on-site.html">← On Site</a> · investigative report · private, served on this computer only</div>
${render(md)}
</main></body></html>`;
  fs.writeFileSync(OUT, html);
  console.log(`wrote ${path.relative(ROOT, OUT)} (${html.length} bytes)`);
}
