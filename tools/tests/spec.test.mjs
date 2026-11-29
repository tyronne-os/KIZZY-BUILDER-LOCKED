import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spec } from '../spec.mjs';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${name}`); if (!ok) failed++; };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'spec-'));
const file = (f) => path.join(root, '.kizzy', 'specs', 'demo', f);
const quiet = { root, say: () => {}, complete: async (m) => (/tasks\.md/.test(m[0].content) ? '- [ ] one\n- [ ] two' : 'text') };

check('design waits for requirements', await spec(['design', 'demo'], quiet).then(() => false, () => true));
for (const [c, ...r] of [['new', 'an idea'], ['design'], ['tasks']]) await spec([c, 'demo', ...r], quiet);
check('three files are written', ['requirements.md', 'design.md', 'tasks.md'].every((f) => fs.existsSync(file(f))));
check('an edited file is not overwritten', await spec(['new', 'demo', 'again'], quiet).then(() => false, () => true));
const answer = (ok) => async ({ send }) => send({ type: 'answer', ok, text: 'x', changed: [] });
await spec(['run', 'demo'], { ...quiet, build: answer(null) });
check('no passing check, no tick', fs.readFileSync(file('tasks.md'), 'utf8').startsWith('- [ ] one'));
await spec(['run', 'demo', '--all'], { ...quiet, build: answer(true) });
check('passing tasks are ticked in order', !fs.readFileSync(file('tasks.md'), 'utf8').includes('- [ ]'));
process.exit(failed ? 1 : 0);
