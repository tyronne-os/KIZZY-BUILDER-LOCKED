import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { load, save, defaults } from '../../server/raci.mjs';

/* real tree: every work order of every project appears */
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const real = defaults(ROOT);
for (const [proj, n] of [['kizzy-forge', 5], ['harness-catchup', 5]]) assert.equal(real.filter((r) => r.project === proj).length, n, `${proj} has ${n} rows`);
assert.ok(real.every((r) => r.R && r.A === 'TJ' && r.C && r.I), 'every row has R A C I');

/* edits are unrestricted and persist */
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'raci-'));
const d = path.join(root, '.kizzy', 'projects', 'p'); fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(d, 'MASTER.md'), '# p\n'); fs.writeFileSync(path.join(d, 'WO-1.md'), '# WO-1 One\n');
assert.equal(load(root).rows.length, 1);
save(root, { row: { project: 'p', wo: 1, R: 'anyone', A: 'anyone else', C: 'x', I: 'y' } });
const r = load(root).rows[0];
assert.deepEqual([r.R, r.A, r.C, r.I], ['anyone', 'anyone else', 'x', 'y']);
assert.throws(() => save(root, { row: { project: 'p', wo: 9, R: 'x' } }), /no work order/);
console.log('raci: ok');
