import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { version, git } from '../kizzy-version.mjs';
import { docs } from '../kizzy-docs.mjs';
import { syncFramework } from '../kizzy-neocortex.mjs';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${name}`); if (!ok) failed++; };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ver-'));
const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
const quiet = () => {};
git(root, 'init', '-q'); git(root, 'config', 'user.email', 't@t'); git(root, 'config', 'user.name', 't');

put('beryl-vanity/HANDOFF.md', '# h\n'); put('docs/KIZZY_OWNERS_MANUAL.md', '# m\n'); put('a.js', '1\n');
check('first version', version(root, quiet) === '1.0.0');
check('no change, no version', version(root, quiet) === null);
put('b.js', '2\n');
check('next version, logged', version(root, quiet) === '1.0.1' && fs.readFileSync(path.join(root, 'docs/CHANGELOG.md'), 'utf8').includes('added `b.js`'));
put('c.js', `const k = "nvapi-${'x'.repeat(30)}";\n`);
check('a key stops the commit', (() => { try { version(root, quiet); return false; } catch { return !git(root, 'ls-files').includes('c.js'); } })());
fs.rmSync(path.join(root, 'c.js'));
await docs(root, { graph: false, say: quiet, complete: async () => 'handoff words\n=== MANUAL ===\nmanual words' });
check('notes reach handoff and manual', fs.readFileSync(path.join(root, 'beryl-vanity/HANDOFF.md'), 'utf8').includes('handoff words') && fs.readFileSync(path.join(root, 'docs/KIZZY_OWNERS_MANUAL.md'), 'utf8').includes('manual words'));

put('docs/KIZZY_FRAMEWORK_V1.md', '# f\n## Node summary\nbuild with care\n## 1\nmore\n');
put('data/neocortex.json', JSON.stringify({ sections: { keep: 1 }, trees: {} }));
syncFramework(root);
const d = JSON.parse(fs.readFileSync(path.join(root, 'data/neocortex.json'), 'utf8'));
check('Framework node is written, the rest kept', d.sections.keep === 1 && d.trees.framework.leaves[0].text === 'KIZZY FRAMEWORK V1: build with care');
process.exit(failed ? 1 : 0);
