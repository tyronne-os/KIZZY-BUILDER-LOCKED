#!/usr/bin/env node
/* Copies the "## Node summary" sections of the Framework and the Protocol & Standard into the KIZZY FRAMEWORK V1
   node of Neocortex. Only that node's two entries are written; the rest of her memory is not touched or printed. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ensureTrees, cleanLeaf } from '../server/neocortex.mjs';

const SOURCES = [
  { id: 'framework-v1', title: 'KIZZY FRAMEWORK V1', file: 'docs/KIZZY_FRAMEWORK_V1.md' },
  { id: 'protocol-std', title: 'KIZZY PROTOCOL & STANDARD', file: 'docs/KIZZY_PROTOCOL_AND_STANDARD.md' },
];

export const summaryOf = (md) => /^## Node summary\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(md)?.[1].trim() || '';

function pieces(text, size = 1100) {
  const out = [''];
  for (const line of text.split('\n')) {
    if (out.at(-1).length + line.length > size && out.at(-1)) out.push('');
    out[out.length - 1] += `${line}\n`;
  }
  return out.map((p) => p.trim()).filter(Boolean);
}

export function syncFramework(root, file = path.join(root, 'data', 'neocortex.json')) {
  if (!fs.existsSync(file)) return 'No Neocortex on this computer: nothing to sync.';
  const leaves = SOURCES.flatMap((s) => {
    let md = '';
    try { md = fs.readFileSync(path.join(root, s.file), 'utf8'); } catch {}
    return pieces(summaryOf(md)).map((text, i) => cleanLeaf({ id: `${s.id}-${i + 1}`, text: `${s.title}: ${text}`, weight: 4, privacy: 'asked' }, 'framework'));
  }).filter(Boolean);
  if (!leaves.length) return 'No node summaries yet: Neocortex unchanged.';
  const d = ensureTrees(JSON.parse(fs.readFileSync(file, 'utf8')));
  const mine = (l) => SOURCES.some((s) => l.id.startsWith(`${s.id}-`));
  const kept = (d.trees.framework.leaves || []).filter((l) => !mine(l));
  const same = JSON.stringify((d.trees.framework.leaves || []).filter(mine).map((l) => l.text)) === JSON.stringify(leaves.map((l) => l.text));
  if (same) return 'Neocortex already up to date.';
  fs.copyFileSync(file, `${file}.bak-framework`);
  d.trees.framework.leaves = [...kept, ...leaves];
  d.updatedAt = new Date().toISOString();
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(d, null, 2), { mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
  return `Neocortex: KIZZY FRAMEWORK V1 holds ${d.trees.framework.leaves.length} entries.`;
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  console.log(syncFramework(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')));
}
