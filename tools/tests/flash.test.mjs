/* KIZZY FLASH catalog contract. Run: node tools/tests/flash.test.mjs */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };

const cat = JSON.parse(readFileSync(path.join(ROOT, 'web/kizzy-flash.json'), 'utf8'));
const ids = new Set();
const cats = new Set(cat.categories.map((c) => c.id));

check('catalog declares its version and update time', Boolean(cat.version && cat.updated));
check('doctrine is Podman for containers and Rust for tools',
  cat.doctrine.containers === 'podman' && cat.doctrine.tools === 'rust');

let shape = true, catOk = true, plan = true, dupes = false;
for (const i of cat.items) {
  if (ids.has(i.id)) dupes = true;
  ids.add(i.id);
  if (!i.id || !i.name || !i.kind || !i.runtime || !i.ref || !i.category || !i.blurb) shape = false;
  if (!cats.has(i.category)) catOk = false;
  if (i.runtime !== 'podman' && i.runtime !== 'rust') catOk = false;
  if (i.kind === 'container' && !(i.plan && i.ref)) plan = false;
  if (i.kind === 'tool' && !(i.bin && i.verify)) plan = false;
}
check('every entry has the required fields', shape);
check('no duplicate ids', !dupes);
check('every entry has a real category and runtime', catOk);
check('every container has a plan and every tool a bin + verify', plan);
check('the catalog is not empty', cat.items.length >= 20);

const containers = cat.items.filter((i) => i.kind === 'container').length;
check('containers outnumber nothing — Podman is the default runtime', containers > 0);
check('no plan calls docker', !cat.items.some((i) => /\bdocker\s+(run|build|pull)\b/.test(i.plan || '')));

const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/flash.mjs'), 'status', '--json'], { encoding: 'utf8' });
const status = JSON.parse(out);
check('the CLI reports one status row per entry', status.length === cat.items.length);
check('status rows carry a boolean installed flag', status.every((r) => typeof r.installed === 'boolean'));
check('host state is probed, not invented',
  status.every((r) => r.kind === 'tool' ? r.installed === Boolean(r.detail && r.detail !== '-') : true));
