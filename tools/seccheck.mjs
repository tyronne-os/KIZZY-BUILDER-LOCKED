#!/usr/bin/env node
/* Kizzy internal code scanner (harness-catchup WO-1, C3; written 2026-12-01 23:35 CST).
   Audits our own code only; it reads files on this computer and sends nothing anywhere.

   node tools/seccheck.mjs                      every rule over server/ web/ tools/ apps/ (hub addresses: server/ web/)
   node tools/seccheck.mjs --only hub server web  one rule (or a comma list) over the folders named
   Rules: secret   hard-coded keys (NVIDIA nvapi-, sk-, ghp_/github_pat_, hf_, Vultr, Kaggle)
          inject   eval / new Function / exec / execSync / a shell command built from request data
          traversal a file read or write whose path comes straight from request data with no containment check
          load     unsafe loads (pickle, marshal, yaml.load without a safe loader, torch.load without weights_only)
          hub      outside model hub addresses
   Prints file:line for each finding (key values masked) and exits 1 on any finding.
   A reviewed line may carry `seccheck: ok <reason>`; the reason is required. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RULES = ['secret', 'inject', 'traversal', 'load', 'hub'];
const DEFAULT_DIRS = ['server', 'web', 'tools', 'apps'];
const HUB_DEFAULT_DIRS = ['server', 'web'];
const SKIP_DIRS = new Set(['node_modules', '.venv', 'venv', '.git', '__pycache__', '.pytest_cache', '.mypy_cache', 'dist', 'build', 'third_party', 'vendor', 'outputs', 'models', 'data', 'graphify-out', '.ruff_cache', 'site-packages']);
const EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.sh', '.bash', '.html', '.htm', '.css', '.json', '.toml', '.yaml', '.yml', '.cfg', '.ini', '.env', '.txt', '.md']);
const MAX_BYTES = 1024 * 1024;

const SECRETS = [
  ['NVIDIA key', /\bnvapi-[A-Za-z0-9_-]{20,}/],
  ['sk- key', /\bsk-(?:proj-|ant-(?:api\d\d-)?)?[A-Za-z0-9_-]{20,}/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{22,}/],
  ['hub token', /\bhf_[A-Za-z0-9]{30,}\b/],
  ['Kaggle key', /\bKGAT_[A-Fa-f0-9]{32}\b|kaggle[^\n]{0,40}["'][a-f0-9]{32}["']/i],
  ['Vultr key', /vultr[^\n]{0,40}["'][A-Z0-9]{36}["']/i],
];
const HUB = /\b(?:[a-z0-9-]+\.)*(?:huggingface\.co|hf\.co|hf\.space|hf-mirror\.com|modelscope\.cn|modelscope\.com)\b/i;

/* Request data: names a JS file takes from the request. */
const JS_SOURCE = /\breq\.(url|headers|body|kizzyBody|query|params)|\bbody\(\s*req\b|\burl\.searchParams\b|\bsearchParams\.get\(|\brequest\.(body|query|params|url|headers)/;
const PY_SOURCE = /\b(flask\.)?request\.(args|form|json|data|values|files|get_json|headers|cookies)|\bself\.(path|rfile|headers)\b/;
const JS_INJECT = /\beval\s*\(|\bnew\s+Function\s*\(|(?<![.\w])(?:child_process\.)?(?:exec|execSync)\s*\(|\.exec(?:Sync)?\s*\(\s*[`'"]/;
const JS_SHELL = /\b(?:spawn|spawnSync|execFile|execFileSync|execFileAsync)\s*\(\s*['"](?:bash|sh|\/bin\/bash|\/bin\/sh|zsh)['"]\s*,\s*\[\s*['"]-l?c['"]/;
const PY_INJECT = /(?<![.\w])(?:eval|exec)\s*\(|\bos\.(?:system|popen)\s*\(|\bsubprocess\.\w+\([^\n]*shell\s*=\s*True/;
const JS_FS = /\bfsp?\.(?:readFile|readFileSync|createReadStream|writeFile|writeFileSync|appendFile|appendFileSync|unlink|unlinkSync|rm|rmSync|copyFile|copyFileSync|rename|renameSync)\s*\(/;
const CONTAINED = /startsWith\(|safePath\(|path\.basename\(|basename\(|replace\(\/\[\^|\.test\(|relative\(|\.has\(|\.includes\(|if \([^)]*\w\[[^\]]+\]\)/;
/** The first argument of a call that starts at `s` (the path an fs call reads or writes). */
function firstArg(s) {
  let depth = 0, i = s.indexOf('(') + 1, q = '';
  const start = i;
  for (; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q && s[i - 1] !== '\\') q = ''; continue; }
    if (c === '"' || c === "'" || c === '`') q = c;
    else if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (!depth) break; depth--; }
    else if (c === ',' && !depth) break;
  }
  return s.slice(start, i);
}
const PY_LOAD = [
  ['pickle load', /\b(?:pickle|cPickle|dill|joblib)\.loads?\s*\(/],
  ['marshal load', /\bmarshal\.loads?\s*\(/],
  ['yaml.load without a safe loader', /\byaml\.load\s*\((?![^\n]*(?:SafeLoader|CSafeLoader|safe_load))/],
  ['yaml.unsafe_load', /\byaml\.(?:unsafe_load|full_load)\s*\(/],
  ['torch.load without weights_only=True', /\btorch\.load\s*\((?![^\n]*weights_only\s*=\s*True)/],
];

const mask = (s) => s.replace(/(nvapi-|sk-|ghp_|gho_|github_pat_|hf_|KGAT_)?([A-Za-z0-9_-]{4})[A-Za-z0-9_-]{8,}/g, (m, pre = '', head) => `${pre}${head}…`);
const FAKE = /abcdefgh|ABCDEFGH|x{6,}|X{6,}|0{6,}|0123456|1234567|example|placeholder|your[_-]?(api[_-]?)?key|redacted|dummy|fake/i;
const accepted = (line) => /seccheck:\s*ok\s+\S{3,}/.test(line);
const isComment = (line) => /^\s*(\/\/|#|\*|\/\*)/.test(line);

function walk(dir, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.venv')) walk(full, out); continue; }
    if (!e.isFile()) continue;
    const ext = path.extname(e.name).toLowerCase();
    if (!EXTS.has(ext) && !/^\.env/.test(e.name)) continue;
    if (/\.min\.(js|css)$/.test(e.name) || /(^|[-_.])lock\.json$|package-lock\.json$/.test(e.name)) continue;
    out.push(full);
  }
}

/** Taint: variable names a file fills from request data, with the line each was filled on. A name counts only within
    TAINT_REACH lines after that (roughly one route), and an assignment that sanitises the value does not taint it. */
const TAINT_REACH = 40;
const SANITISED = /replace\(\/\[\^|path\.basename\(|basename\(|Number\(|parseInt\(|\.test\(|safePath\(|shellQuote\(|=== ?['"`]|\? ?['"`][^'"`]*['"`] ?:/;
function taintedNames(lines, py) {
  const names = new Map();
  const src = py ? PY_SOURCE : JS_SOURCE;
  lines.forEach((l, i) => {
    const eq = l.search(/[^=!<>]=(?!=|>)/);
    if (eq < 0) return;
    const m = py ? /^\s*([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*=(?!=)/.exec(l)
      : /\b(?:const|let|var)\s+(\{[^}]*\}|\[[^\]]*\]|[A-Za-z_$][\w$]*)\s*=/.exec(l) || /^\s*([A-Za-z_$][\w$]*)\s*=(?!=)/.exec(l);
    if (!m) return;
    const rhs = l.slice(eq + 2);
    /* Filled straight from the request, or from a name that was (one step at a time, so b.path -> target counts).
       A later clean assignment of the same name ends its taint. */
    const tainted = !SANITISED.test(l) && (src.test(rhs) || usesTaint(rhs, names, py, i));
    for (const n of m[1].replace(/[{}[\]]/g, '').split(',')) {
      const name = n.split(':').pop().split('=')[0].trim().replace(/^\.\.\./, '');
      if (/^[A-Za-z_$][\w$]*$/.test(name)) (names.get(name) || names.set(name, []).get(name)).push([i, tainted]);
    }
  });
  return names;
}
const usesTaint = (text, names, py, at) => (py ? PY_SOURCE : JS_SOURCE).test(text)
  || [...names].some(([n, where]) => {
    /* The latest assignment before this line decides (a line's own assignment counts for the lines after it). */
    const last = where.filter(([w]) => w < at).at(-1);
    return !!last && last[1] && at - last[0] <= TAINT_REACH && new RegExp(`(^|[^\\w$.])${n.replace(/\$/g, '\\$')}\\b`).test(text);
  });
/* Interpolations not wrapped in shellQuote(...) */
const rawInterp = (text) => [...text.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1]).filter((x) => !/^\s*shellQuote\(/.test(x));

export function scanFile(file, rel, rules) {
  const findings = [];
  let text;
  try { if (fs.statSync(file).size > MAX_BYTES) return findings; text = fs.readFileSync(file, 'utf8'); } catch { return findings; }
  if (text.includes('\u0000')) return findings;
  const lines = text.split('\n');
  const ext = path.extname(file).toLowerCase();
  const py = ext === '.py';
  const code = ['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.html', '.htm'].includes(ext);
  const names = code && (rules.has('inject') || rules.has('traversal')) ? taintedNames(lines, py) : new Map();
  const add = (i, rule, what, line) => { if (!accepted(line)) findings.push({ file: rel, line: i + 1, rule, what, text: mask(line.trim()).slice(0, 160) }); };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length > 4000) continue;
    if (rules.has('secret')) for (const [what, re] of SECRETS) { const m = re.exec(line); if (m && !FAKE.test(m[0])) { add(i, 'secret', what, line); break; } }
    if (rules.has('hub') && HUB.test(line)) add(i, 'hub', `outside model hub address ${HUB.exec(line)[0]}`, line);
    if (!code || isComment(line)) continue;
    if (rules.has('inject')) {
      if (py) {
        if (PY_INJECT.test(line) && usesTaint(line.slice(line.search(PY_INJECT)), names, true, i)) add(i, 'inject', 'eval/exec/shell built from request data', line);
      } else {
        if (JS_INJECT.test(line) && usesTaint(line.slice(line.search(JS_INJECT)), names, false, i)) add(i, 'inject', 'eval/exec built from request data', line);
        else if (JS_SHELL.test(line)) {
          const tail = lines.slice(i, i + 3).join(' ');
          if (rawInterp(tail).some((x) => usesTaint(x, names, false, i))) add(i, 'inject', 'shell command built from request data', line);
        }
      }
    }
    if (rules.has('traversal') && !py && JS_FS.test(line)) {
      const call = line.slice(line.search(JS_FS));
      /* The path argument; copy and rename write to their second argument, so both count there. */
      const args = /^\w+\.(copyFile|rename)/.test(call) ? call.slice(0, 400) : firstArg(call);
      const before = lines.slice(Math.max(0, i - 15), i + 1).join('\n');
      if (usesTaint(args, names, false, i) && /path\.(join|resolve)\(|`|\+/.test(args) && !CONTAINED.test(before)) add(i, 'traversal', 'file path taken from request data with no containment check', line);
    }
    if (rules.has('load') && py) for (const [what, re] of PY_LOAD) if (re.test(line)) { add(i, 'load', what, line); break; }
  }
  return findings;
}

export function scan({ root = process.cwd(), dirs, only } = {}) {
  const rules = new Set(only?.length ? only : RULES);
  const explicit = !!dirs?.length;
  const list = explicit ? dirs : DEFAULT_DIRS;
  const findings = [];
  let files = 0;
  for (const d of list) {
    const abs = path.resolve(root, d);
    const all = [];
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) all.push(abs); else walk(abs, all);
    const here = new Set(rules);
    if (!explicit && !HUB_DEFAULT_DIRS.includes(d)) here.delete('hub');
    for (const f of all) { files++; findings.push(...scanFile(f, path.relative(root, f), here)); }
  }
  return { files, findings };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  let only = [];
  const dirs = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--only') only = String(args[++i] || '').split(',').filter(Boolean);
    else if (args[i].startsWith('--only=')) only = args[i].slice(7).split(',').filter(Boolean);
    else if (args[i] === '--help' || args[i] === '-h') { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].replace(/^#!.*\n\/\*\s?/, '')); process.exit(0); }
    else dirs.push(args[i]);
  }
  const bad = only.filter((r) => !RULES.includes(r));
  if (bad.length) { console.error(`unknown rule: ${bad.join(', ')} (rules: ${RULES.join(', ')})`); process.exit(2); }
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const t0 = Date.now();
  const { files, findings } = scan({ root, dirs, only });
  for (const f of findings) console.log(`${f.file}:${f.line}  [${f.rule}] ${f.what}\n    ${f.text}`);
  const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).format(new Date()).replace(',', '');
  console.log(`${stamp}  seccheck: ${findings.length} finding${findings.length === 1 ? '' : 's'} in ${files} files (${only.length ? only.join(',') : 'all rules'}; ${dirs.length ? dirs.join(' ') : DEFAULT_DIRS.join(' ')}) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exit(findings.length ? 1 : 0);
}
