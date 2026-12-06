/* raci.mjs — RACI for every work order, unrestricted (TJ, 2026-12-02 CST)
   Responsible does the work, Accountable owns the result, Consulted is asked, Informed is told.
   Stored in .kizzy/RACI.json. Anyone on this computer may read or change any cell; TJ asked for no restrictions.
   A work order that has no row yet gets a default one, so every work order of every project always appears. */
import fs from 'node:fs';
import path from 'node:path';

const OWNERS = {
  'kizzy-forge': { default: 'DeepSeek (kizzy-forge-agent)' },
  'harness-catchup': { 1: 'Security Agent (kizzy-security-agent)', 2: 'Web Performance agent (kizzy-webperf-agent)', 3: 'DeepSeek (kizzy-memory-agent)', 4: 'DeepSeek (kizzy-netdefense-agent)', 5: 'Claude and Ashley protocol fork' },
};
const clip = (v) => String(v ?? '').slice(0, 300);

export function raciFile(root) { return path.join(root, '.kizzy', 'RACI.json'); }

export function defaults(root) {
  const base = path.join(root, '.kizzy', 'projects');
  const rows = [];
  if (!fs.existsSync(base)) return rows;
  for (const proj of fs.readdirSync(base).sort()) {
    const dir = path.join(base, proj);
    if (!fs.existsSync(path.join(dir, 'MASTER.md'))) continue;
    for (const f of fs.readdirSync(dir).filter((x) => /^WO-\d+\.md$/.test(x)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)))) {
      const n = parseInt(f.slice(3));
      const title = /^#\s+(.+)$/m.exec(fs.readFileSync(path.join(dir, f), 'utf8'))?.[1] || f;
      rows.push({ project: proj, wo: n, title: title.replace(/^WO-\d+\s*/, ''), R: OWNERS[proj]?.[n] || OWNERS[proj]?.default || 'unassigned', A: 'TJ', C: 'Ashley (checks), Code Review Agent', I: 'TJ (On-Site board), Kizzy' });
    }
  }
  return rows;
}

export function load(root) {
  let saved = [];
  try { saved = JSON.parse(fs.readFileSync(raciFile(root), 'utf8')).rows || []; } catch { /* first run */ }
  const key = (r) => `${r.project}:${r.wo}`;
  const have = new Map(saved.map((r) => [key(r), r]));
  const rows = defaults(root).map((d) => ({ ...d, ...(have.get(key(d)) || {}) }));
  return { rows, updated: (() => { try { return fs.statSync(raciFile(root)).mtime.toISOString(); } catch { return null; } })() };
}

/* Replace or merge rows. No permission check by design. */
export function save(root, incoming) {
  const list = Array.isArray(incoming?.rows) ? incoming.rows : (incoming?.row ? [incoming.row] : []);
  if (!list.length || list.length > 200) throw new Error('send rows: [{project, wo, R, A, C, I}]');
  const cur = new Map(load(root).rows.map((r) => [`${r.project}:${r.wo}`, r]));
  for (const r of list) {
    const k = `${String(r.project || '')}:${Number(r.wo)}`;
    const old = cur.get(k);
    if (!old) throw new Error(`no work order ${k}`);
    for (const f of ['R', 'A', 'C', 'I']) if (r[f] !== undefined) old[f] = clip(r[f]);
  }
  fs.mkdirSync(path.dirname(raciFile(root)), { recursive: true });
  fs.writeFileSync(raciFile(root), JSON.stringify({ rows: [...cur.values()] }, null, 2));
  return load(root);
}
