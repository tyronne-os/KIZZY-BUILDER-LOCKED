/* tether: DeepSeek steps become one live record the On-Site board reads. Stand-in runner, no network. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createTether } from '../../server/tether.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'tether-root-'));
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tether-data-'));
let release;
const gate = new Promise((ok) => { release = ok; });

const t = createTether({
  root, dataDir,
  run: async ({ task, send }) => {
    assert.match(task, /deepseek-brief/);
    assert.match(task, /Start here/);
    send({ type: 'brain', model: 'deepseek-v4.1-flash-1017:free' });
    send({ type: 'step', step: 1, tool: 'read_file', thought: 'read the work order', detail: '.kizzy/projects/harness-catchup/WO-2.md' });
    send({ type: 'result', step: 1, tool: 'read_file', ok: true, text: 'SECRET-TOOL-OUTPUT' });
    send({ type: 'step', step: 2, tool: 'run', thought: 'check it', detail: 'node tools/designcheck.mjs 2  # WO2.7' });
    send({ type: 'step', step: 3, tool: 'edit_file', thought: 'add tertiary', detail: 'web/kizzy-components.css' });
    send({ type: 'step', step: 4, tool: 'edit_file', thought: 'outside', detail: '../../etc/passwd' });
    await gate;
    send({ type: 'answer', text: 'Added tertiary.', changed: ['.kizzy/DESIGN.md'], ok: true });
  },
});

const first = await t.assign({ text: 'fix the design tokens', agent: 'kizzy-webperf-agent' });
assert.equal(first.status, 'working');
await assert.rejects(() => t.assign({ text: 'again' }), /already working/);
await new Promise((ok) => setTimeout(ok, 30));

let live = t.live().rec;
assert.equal(live.brain, 'deepseek-v4.1-flash-1017:free');
assert.equal(live.project, 'harness-catchup');
assert.equal(live.wo, 2);
assert.equal(live.item, 'WO2.7');
assert.equal(live.page, 'web/kizzy-components.css');
assert.equal(live.url, '/kizzy-components.css');
assert.equal(live.steps, 4);
assert.match(live.doing, /^edit_file/);
assert.ok(!JSON.stringify(live).includes('SECRET-TOOL-OUTPUT'), 'tool output is never stored');
assert.ok(!JSON.stringify(live.log).includes('/etc/passwd') || live.page === 'web/kizzy-components.css', 'outside paths never become the page');

release();
await new Promise((ok) => setTimeout(ok, 30));
live = t.live().rec;
assert.equal(live.status, 'idle');
assert.deepEqual(live.changed, ['.kizzy/DESIGN.md']);
assert.match(live.answer, /tertiary/);
assert.ok(fs.readFileSync(path.join(dataDir, 'tether.jsonl'), 'utf8').split('\n').length > 5);

/* a runner that throws shows an error, and a stop aborts */
const t2 = createTether({ root, dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'tether-data-')), run: async () => { throw new Error('no brain answered'); } });
await t2.assign({ text: 'x' });
await new Promise((ok) => setTimeout(ok, 20));
assert.equal(t2.live().rec.status, 'error');
assert.throws(() => t2.stop(), /nothing is running/);

console.log('tether: ok');
