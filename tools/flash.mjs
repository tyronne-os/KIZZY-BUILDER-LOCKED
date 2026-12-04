#!/usr/bin/env node
/* tools/flash.mjs — KIZZY FLASH catalog CLI. No dependencies, no install side effects.
 *
 *   node tools/flash.mjs                     list everything, with host status
 *   node tools/flash.mjs list [--cat voice]  filter by category
 *   node tools/flash.mjs show comfyui        one entry, full detail
 *   node tools/flash.mjs plan comfyui        the exact command, nothing else (pipe to sh when ready)
 *   node tools/flash.mjs status              what this host actually has
 *   node tools/flash.mjs doctor              probed host: podman, rust, catalog validity
 *   node tools/flash.mjs --json              machine-readable output for list/status
 *
 * Doctrine (docs/ZKIZZY_V2.md §3): containers on Podman, host tools in Rust,
 * nothing installs without a plan. This file never runs an install.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(ROOT, 'web', 'kizzy-flash.json');

const argv = process.argv.slice(2);
const asJson = argv.includes('--json');
const flag = (n) => argv.includes(n);
const opt = (n, d = null) => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : d; };

const C = process.stdout.isTTY && !asJson
  ? { d: '\x1b[2m', b: '\x1b[1m', g: '\x1b[32m', y: '\x1b[33m', r: '\x1b[31m', c: '\x1b[36m', x: '\x1b[0m' }
  : { d: '', b: '', g: '', y: '', r: '', c: '', x: '' };

function sh(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 8000 });
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim(), code: r.status };
}

function load() {
  const raw = readFileSync(CATALOG, 'utf8');
  const cat = JSON.parse(raw);
  if (!Array.isArray(cat.items)) throw new Error('catalog has no items array');
  const seen = new Set();
  for (const it of cat.items) {
    for (const f of ['id', 'name', 'kind', 'runtime', 'ref', 'category']) {
      if (!it[f]) throw new Error(`entry ${it.id || '?'} missing ${f}`);
    }
    if (seen.has(it.id)) throw new Error(`duplicate id ${it.id}`);
    seen.add(it.id);
    if (it.kind === 'container' && !it.plan) throw new Error(`${it.id}: container needs a plan`);
    if (it.kind === 'tool' && !it.bin) throw new Error(`${it.id}: tool needs a bin`);
  }
  return cat;
}

function probe(item) {
  if (item.kind === 'container') {
    const has = sh('podman', ['image', 'exists', item.ref]).ok;
    const ctr = sh('podman', ['container', 'exists', item.id]).ok;
    let state = null;
    if (ctr) {
      const i = sh('podman', ['inspect', item.id, '--format', '{{.State.Status}}']);
      if (i.ok) state = i.out;
    }
    return { installed: has || ctr, running: state === 'running', state, detail: has ? 'image' : ctr ? 'container' : '-' };
  }
  const p = sh('sh', ['-c', `command -v ${item.bin}`]);
  return { installed: p.ok, running: false, state: p.ok ? 'binary' : null, detail: p.ok ? p.out : '-' };
}

function doctor() {
  const podman = sh('podman', ['--version']);
  const rust = sh('sh', ['-c', 'command -v cargo']);
  const sysd = sh('sh', ['-c', 'loginctl show-user "$USER" -p Linger --value 2>/dev/null']);
  const pinned = podman.out.match(/(\d+\.\d+\.\d+)/);
  return {
    podman: podman.ok ? { version: pinned ? pinned[1] : podman.out, rootless: true } : { version: null },
    rust: rust.ok ? { cargo: rust.out } : { cargo: null },
    linger: (sysd.out || '').trim() || 'unknown',
    catalog: CATALOG.replace(ROOT + '/', ''),
  };
}

function pad(s, n) {
  const plain = String(s).replace(/\x1b\[[0-9;]*m/g, '');
  return plain.length >= n ? String(s) : String(s) + ' '.repeat(n - plain.length);
}

function list(cat, filterCat) {
  const items = filterCat ? cat.items.filter((i) => i.category === filterCat) : cat.items;
  if (asJson) return items.map((i) => ({ ...i, host: probe(i) }));
  const byCat = new Map();
  for (const i of items) {
    if (!byCat.has(i.category)) byCat.set(i.category, []);
    byCat.get(i.category).push(i);
  }
  console.log(`${C.b}KIZZY FLASH${C.x} ${C.d}catalog ${cat.version} · ${cat.updated} · ${cat.items.length} entries${C.x}\n`);
  for (const c of cat.categories) {
    const rows = byCat.get(c.id);
    if (!rows || !rows.length) continue;
    console.log(`${C.c}${c.label.toUpperCase()}${C.x} ${C.d}${c.note}${C.x}`);
    for (const i of rows) {
      const h = probe(i);
      const mark = h.running ? `${C.g}●${C.x}` : h.installed ? `${C.y}●${C.x}` : `${C.d}○${C.x}`;
      const st = h.running ? `${C.g}running${C.x}` : h.installed ? `${C.y}present${C.x}` : `${C.d}not here${C.x}`;
      console.log(`  ${mark} ${pad(i.id, 14)} ${pad(i.name, 22)} ${C.d}${pad(i.runtime, 8)}${C.x} ${pad(st, 18)} ${C.d}${i.size}${C.x}`);
    }
    console.log('');
  }
  console.log(`${C.d}${cat.doctrine.rule}  node tools/flash.mjs show <id> · plan <id> · doctor${C.x}`);
}

function show(cat, id) {
  const i = cat.items.find((x) => x.id === id);
  if (!i) { console.error(`no entry "${id}". try: node tools/flash.mjs list`); process.exit(1); }
  const h = probe(i);
  if (asJson) return { ...i, host: h };
  console.log(`\n${C.b}${i.name}${C.x} ${C.d}${i.id} · ${cat.categories.find((c) => c.id === i.category)?.label || i.category}${C.x}`);
  console.log(`${C.d}${i.runtime}${C.x} · ${i.ref} · ${i.version} · ${i.size}`);
  console.log(`\n${i.blurb}\n`);
  console.log(`${C.d}tags${C.x}     ${i.tags.join(', ')}`);
  if (i.port) console.log(`${C.d}port${C.x}     ${i.port}`);
  console.log(`${C.d}on host${C.x}  ${h.running ? C.g + 'running' : h.installed ? C.y + 'present (' + h.detail + ')' : C.d + 'not installed'}${C.x}`);
  console.log(`${C.d}verify${C.x}   ${i.verify}`);
  console.log(`\n${C.b}plan${C.x}\n  ${i.plan}\n`);
}

const cat = load();
const CMDS = ['list', 'show', 'plan', 'status', 'doctor'];
const cmd = CMDS.includes(argv[0]) ? argv[0] : 'list';
const target = opt('--id') || (argv[1] && !argv[1].startsWith('--') ? argv[1] : null);

try {
  if (cmd === 'doctor') {
    const d = doctor();
    if (asJson) console.log(JSON.stringify(d, null, 2));
    else {
      console.log(`${C.b}host${C.x}`);
      console.log(`  podman   ${d.podman.version ? C.g + d.podman.version + C.x + ' rootless' : C.r + 'not found' + C.x}`);
      console.log(`  cargo    ${d.rust.cargo ? C.g + d.rust.cargo + C.x : C.y + 'not installed — Rust desk tools show "not here"' + C.x}`);
      console.log(`  linger   ${d.linger === 'yes' ? C.g + 'on' + C.x : C.y + d.linger + C.x + C.d + '  (needed for Podman to start on boot)' + C.x}`);
      console.log(`  catalog  ${C.d}${d.catalog} · ${cat.items.length} entries, valid${C.x}`);
    }
  } else if (cmd === 'status') {
    const rows = cat.items.map((i) => ({ id: i.id, name: i.name, kind: i.kind, runtime: i.runtime, ...probe(i) }));
    if (asJson) console.log(JSON.stringify(rows, null, 2));
    else {
      const here = rows.filter((r) => r.installed);
      console.log(`${C.b}${here.length}/${rows.length}${C.x} catalog entries are on this host`);
      for (const r of here) console.log(`  ${r.running ? C.g + '●' : C.y + '●'}${C.x} ${pad(r.id, 14)} ${r.running ? 'running' : 'present'}`);
    }
  } else if (cmd === 'plan') {
    if (!target) { console.error('usage: node tools/flash.mjs plan <id>'); process.exit(1); }
    show(cat, target);
  } else if (cmd === 'show') {
    if (!target) { console.error('usage: node tools/flash.mjs show <id>'); process.exit(1); }
    show(cat, target);
  } else {
    list(cat, opt('--cat'));
  }
} catch (e) {
  console.error(`${C.r}catalog error${C.x} ${e.message}`);
  process.exit(1);
}
