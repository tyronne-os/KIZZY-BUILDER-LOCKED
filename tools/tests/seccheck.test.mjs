/* harness-catchup WO1.4 (2026-12-02 00:05 CST): tools/seccheck.mjs finds planted secrets, injection, traversal, unsafe
   loads and hub addresses in a fixture folder, prints file:line, exits 1; and finds nothing in a clean file.
   The fixture is written to a temporary folder at run time and the planted values are assembled from pieces, so no
   key-shaped text or hub address sits in this file (the real-tree scan walks tools/ too). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scan } from '../seccheck.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const root = new URL('../..', import.meta.url).pathname;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seccheck-fixture-'));
const j = (...p) => p.join('');
const run16 = 'Q7mZ2xK9pL4vR8tW';
const hub = j('hugging', 'face', '.co');

fs.writeFileSync(path.join(dir, 'keys.mjs'), [
  `const nv = '${j('nv', 'api-', run16, run16)}';`,
  `const sk = '${j('s', 'k-', run16, run16)}';`,
  `const gh = '${j('gh', 'p_', run16, run16, 'aB3d')}';`,
  `const vultr = { vultrKey: '${j('Q7MZ2XK9PL4VR8TW', 'Q7MZ2XK9PL4VR8TWQ7MZ')}' };`,
  `const kaggle = '${j('KG', 'AT_', 'a1b2c3d4e5f6a7b8', 'c9d0e1f2a3b4c5d6')}';`,
  `const fake = '${j('nv', 'api-', 'abcdefghijklmnopqrstuvwxyz')}'; // a test value, not a key`,
].join('\n'));
fs.writeFileSync(path.join(dir, 'routes.mjs'), [
  "import { exec } from 'node:child_process';",
  'export async function handle(req, res) {',
  '  const b = await body(req);',
  '  const target = String(b.path || "").trim();',
  '  eval(b.code);', // seccheck: ok planted fixture text, written to a temp folder
  '  const fn = new Function(req.headers["x-fn"]);', // seccheck: ok planted fixture text, written to a temp folder
  '  exec(`convert ${b.file} out.png`);', // seccheck: ok planted fixture text, written to a temp folder
  "  execFile('bash', ['-lc', `ls ${b.dir}`]);", // seccheck: ok planted fixture text, written to a temp folder
  "  await fsp.writeFile(path.join(target, 'x.txt'), 'hi');", // seccheck: ok planted fixture text, written to a temp folder
  '}',
].join('\n'));
fs.writeFileSync(path.join(dir, 'loads.py'), [
  'import pickle, yaml, torch',
  "data = pickle.load(open('m.pkl', 'rb'))",
  "cfg = yaml.load(open('c.yml'))",
  "w = torch.load('w.pt')",
  "ok = torch.load('w.pt', weights_only=True)",
  "safe = yaml.load(open('c.yml'), Loader=yaml.SafeLoader)",
].join('\n'));
fs.writeFileSync(path.join(dir, 'hub.js'), `const url = 'https://${hub}/some/model';\nconst space = 'https://x.${j('hf', '.space')}/run';`);
fs.writeFileSync(path.join(dir, 'clean.mjs'), [
  "import { execFile } from 'node:child_process';",
  'export async function ok(req) {',
  '  const b = await body(req);',
  "  const name = String(b.name || '').replace(/[^a-z0-9._-]/gi, '_');",
  "  await fsp.writeFile(path.join(OUT, name), 'x');",
  "  execFile('git', ['status']);",
  "  execFile('bash', ['-lc', `kaggle kernels status ${shellQuote(b.slug)}`]);",
  "  const out = execSync('ss -tlnp');",
  '}',
].join('\n'));

const { findings } = scan({ root, dirs: [dir] });
const at = (file, rule) => findings.filter((f) => f.file.endsWith(file) && f.rule === rule);
check('finds the NVIDIA, sk-, GitHub, Vultr and Kaggle keys', ['NVIDIA key', 'sk- key', 'GitHub token', 'Vultr key', 'Kaggle key'].every((w) => at('keys.mjs', 'secret').some((f) => f.what === w)));
check('skips an obviously fake test key', !at('keys.mjs', 'secret').some((f) => f.line === 6));
check('never prints a key in full', findings.filter((f) => f.rule === 'secret').every((f) => !f.text.includes(run16 + run16)));
check('finds eval and new Function from request data', at('routes.mjs', 'inject').some((f) => f.line === 5) && at('routes.mjs', 'inject').some((f) => f.line === 6));
check('finds exec built from request data', at('routes.mjs', 'inject').some((f) => f.line === 7));
check('finds a shell command built from request data', at('routes.mjs', 'inject').some((f) => f.line === 8));
check('finds a write to a path taken from the request', at('routes.mjs', 'traversal').some((f) => f.line === 9));
check('finds pickle, yaml.load and torch.load without weights_only', [2, 3, 4].every((n) => at('loads.py', 'load').some((f) => f.line === n)));
check('accepts the safe loads', ![5, 6].some((n) => at('loads.py', 'load').some((f) => f.line === n)));
check('finds hub addresses', at('hub.js', 'hub').length === 2);
check('a clean file has no findings', at('clean.mjs', 'inject').length + at('clean.mjs', 'traversal').length + at('clean.mjs', 'secret').length === 0);

let out = '', code = 0;
try { out = execFileSync(process.execPath, [path.join(root, 'tools', 'seccheck.mjs'), dir], { encoding: 'utf8' }); } catch (e) { out = String(e.stdout); code = e.status; }
check('the command exits 1 on findings', code === 1);
check('and prints file:line for each', /keys\.mjs:1\s+\[secret\]/.test(out) && /routes\.mjs:5\s+\[inject\]/.test(out) && /hub\.js:1\s+\[hub\]/.test(out));
check('and stamps its summary with Central time', /\d{4}-\d{2}-\d{2} \d{2}:\d{2} C[SD]T\s+seccheck:/.test(out));
let only = ''; try { only = execFileSync(process.execPath, [path.join(root, 'tools', 'seccheck.mjs'), '--only', 'hub', dir], { encoding: 'utf8' }); } catch (e) { only = String(e.stdout); }
check('--only hub narrows to hub addresses', /\[hub\]/.test(only) && !/\[secret\]|\[inject\]/.test(only));

/* The real tree: nothing, and fast (budget 60 s). */
const t0 = Date.now();
const real = scan({ root });
const secs = (Date.now() - t0) / 1000;
for (const f of real.findings.slice(0, 10)) console.log(`  ${f.file}:${f.line} [${f.rule}] ${f.what}`);
check(`the real tree (${real.files} files) has no findings`, real.findings.length === 0);
check(`the scan took ${secs.toFixed(1)} s (budget 60 s)`, secs < 60);

fs.rmSync(dir, { recursive: true, force: true });
