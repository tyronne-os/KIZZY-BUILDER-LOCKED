#!/usr/bin/env node
/* kizzy-version: no change left behind. Commits everything Git is allowed to track as the next version.
     kizzy-version            commit the changes in this project (does nothing if there are none)
     kizzy-version --push     commit, write the change notes, commit those, push to origin
     kizzy-version --install  make it automatic here: after each Claude turn, and on git push and pull
   A change that looks like it carries a key, or a very large file, stops the commit and says which. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const KEY_RE = /\boc_sk_[A-Za-z0-9_-]{16,}|nvapi-[A-Za-z0-9_-]{20,}|\bhf_[A-Za-z0-9]{30,}|\bsk-[A-Za-z0-9_-]{24,}|\bgh[pousr]_[A-Za-z0-9]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/;
export const FILE_RE = /(^|\/)(\.env(\.[^/]*)?|(providers|settings)\.json[^/]*|neocortex[^/]*\.json[^/]*|id_(rsa|ed25519)|[^/]*\.(pem|key))$/;
const MAX_BYTES = 20 * 1024 * 1024;

export const stamp = (at = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).formatToParts(at).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} ${p.timeZoneName}`;
};

export const git = (root, ...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }).replace(/\n$/, '');

export function problems(root, files) {
  const found = [];
  for (const f of files) {
    if (FILE_RE.test(f)) { found.push(`${f}: a key or private file`); continue; }
    const full = path.join(root, f);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) continue;
    if (fs.statSync(full).size > MAX_BYTES) { found.push(`${f}: larger than 20 MB`); continue; }
    const added = git(root, 'diff', '--cached', '-U0', '--', f).split('\n').filter((l) => l.startsWith('+'));
    if (added.some((l) => KEY_RE.test(l))) found.push(`${f}: a line looks like a key`);
  }
  return found;
}

export function version(root, say = console.log) {
  const gitDir = path.resolve(root, git(root, 'rev-parse', '--git-dir'));
  if (['MERGE_HEAD', 'rebase-merge', 'rebase-apply', 'CHERRY_PICK_HEAD'].some((f) => fs.existsSync(path.join(gitDir, f)))) { say('A merge or rebase is in progress: not versioning.'); return null; }
  if (!git(root, 'status', '--porcelain')) return null;
  const lock = path.join(gitDir, 'kizzy-version.lock');
  try { fs.writeFileSync(lock, String(process.pid), { flag: 'wx' }); }
  catch { if (Date.now() - fs.statSync(lock).mtimeMs < 120000) return null; fs.writeFileSync(lock, String(process.pid)); }
  try {
    git(root, 'add', '-A');
    const changed = git(root, 'diff', '--cached', '--name-status', '--no-renames').split('\n').filter(Boolean).map((l) => l.split('\t'));
    if (!changed.length) return null;
    const bad = problems(root, changed.filter(([s]) => s !== 'D').map(([, f]) => f));
    if (bad.length) { git(root, 'reset', '-q'); throw new Error(`Not versioned. Fix or add to .gitignore:\n  ${bad.join('\n  ')}`); }
    const vfile = path.join(root, 'VERSION');
    const old = fs.existsSync(vfile) ? fs.readFileSync(vfile, 'utf8').trim() : '';
    const next = /^(\d+)\.(\d+)\.(\d+)$/.test(old) ? old.replace(/\d+$/, (n) => Number(n) + 1) : '1.0.0';
    const when = stamp();
    const words = { A: 'added', M: 'changed', D: 'removed' };
    const stat = git(root, 'diff', '--cached', '--shortstat').trim();
    const log = path.join(root, 'docs', 'CHANGELOG.md');
    const head = '# Change log\n\nWritten by kizzy-version. Newest first.\n';
    const before = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').replace(head, '') : '';
    fs.mkdirSync(path.dirname(log), { recursive: true });
    fs.writeFileSync(log, `${head}\n## ${when}: v${next}\n${stat}\n${changed.map(([s, f]) => `- ${words[s] || s} \`${f}\``).join('\n')}\n${before}`);
    fs.writeFileSync(vfile, `${next}\n`);
    git(root, 'add', 'VERSION', 'docs/CHANGELOG.md');
    const names = changed.slice(0, 3).map(([, f]) => path.basename(f)).join(', ');
    git(root, 'commit', '-q', '-m', `${when}: v${next}: ${names}${changed.length > 3 ? ` and ${changed.length - 3} more` : ''}`);
    say(`v${next}: ${stat}`);
    return next;
  } finally { fs.rmSync(lock, { force: true }); }
}

export function install(root, say = console.log) {
  const hooks = path.resolve(root, git(root, 'rev-parse', '--git-path', 'hooks'));
  fs.mkdirSync(hooks, { recursive: true });
  const docs = path.join(HERE, 'kizzy-docs.mjs');
  const run = `[ -n "$KIZZY_DOCS_DONE" ] || (cd "$(git rev-parse --show-toplevel)" && nohup "${process.execPath}" "${docs}" >> "$(git rev-parse --git-dir)/kizzy-docs.log" 2>&1 &)`;
  for (const [name, guard] of [['pre-push', '[ "$1" = origin ] || exit 0\n'], ['post-merge', '']]) {
    const file = path.join(hooks, name);
    if (fs.existsSync(file) && !fs.readFileSync(file, 'utf8').includes('kizzy-docs')) { say(`${name} hook already exists: left alone.`); continue; }
    fs.writeFileSync(file, `#!/bin/sh\n# kizzy-docs: refresh the change notes after an update\n${guard}${run}\nexit 0\n`, { mode: 0o755 });
  }
  const settings = path.join(root, '.claude', 'settings.json');
  let s = {};
  if (fs.existsSync(settings)) s = JSON.parse(fs.readFileSync(settings, 'utf8'));
  const command = `"${process.execPath}" "${path.join(HERE, 'kizzy-version.mjs')}" --hook`;
  const stop = ((s.hooks ||= {}).Stop ||= []);
  if (!JSON.stringify(stop).includes('kizzy-version')) stop.push({ hooks: [{ type: 'command', command, timeout: 120 }] });
  fs.mkdirSync(path.dirname(settings), { recursive: true });
  fs.writeFileSync(settings, `${JSON.stringify(s, null, 2)}\n`);
  say('Automatic: a version after each Claude turn; change notes on git push and pull.');
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const mode = process.argv[2];
  try {
    const root = git(process.cwd(), 'rev-parse', '--show-toplevel');
    if (mode === '--install') install(root);
    else if (mode === '--hook') version(root, (t) => console.log(JSON.stringify({ systemMessage: t })));
    else if (mode === '--push') {
      version(root);
      execFileSync(process.execPath, [path.join(HERE, 'kizzy-docs.mjs')], { cwd: root, stdio: 'inherit' });
      version(root);
      execFileSync('git', ['-C', root, 'push', 'origin', 'HEAD'], { stdio: 'inherit', env: { ...process.env, KIZZY_DOCS_DONE: '1' } });
    } else if (!version(root)) console.log('Nothing to version.');
  } catch (e) {
    if (mode === '--hook') console.log(JSON.stringify({ systemMessage: `kizzy-version: ${e.message}` }));
    else { console.error(e.message); process.exit(1); }
  }
}
