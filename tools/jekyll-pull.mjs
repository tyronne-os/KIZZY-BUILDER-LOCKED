#!/usr/bin/env node
// KIZZY Dr. Jekyll model puller (TJ, 2026-11-30 CST)
// node tools/jekyll-pull.mjs <repo> <file> [--dir D]
// node tools/jekyll-pull.mjs --list <repo>
// node tools/jekyll-pull.mjs --search <query>
// Personal lab only. The product never calls this.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const BASE = path.join(os.homedir(), 'jekyll-models');
const argv = process.argv.slice(2);
const after = (n) => argv[argv.indexOf(n) + 1];

async function api(p) {
  const r = await fetch('https://huggingface.co' + p, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error('HF ' + r.status + ' ' + p);
  return r.json();
}

async function search(q) {
  const list = await api('/api/models?search=' + encodeURIComponent(q) + '&limit=20&sort=downloads&direction=-1');
  for (const m of list) console.log(m.id + '  downloads=' + (m.downloads || 0));
}

async function list(repo) {
  const tree = await api('/api/models/' + repo + '/tree/main?recursive=true');
  for (const f of tree) if (f.type === 'file') console.log((f.size / 1e9).toFixed(2) + ' GB  ' + f.path);
}

async function pull(repo, file, dir) {
  const out = path.join(dir || path.join(BASE, repo.split('/').pop()), path.basename(file));
  await fsp.mkdir(path.dirname(out), { recursive: true });
  const url = 'https://huggingface.co/' + repo + '/resolve/main/' + file;
  let have = 0;
  try { have = (await fsp.stat(out)).size; } catch {}
  const headers = have ? { range: 'bytes=' + have + '-' } : {};
  const r = await fetch(url, { headers, redirect: 'follow' });
  if (!r.ok && r.status !== 206) throw new Error('download ' + r.status);
  const total = Number(r.headers.get('content-length') || 0) + have;
  const ws = fs.createWriteStream(out, { flags: have ? 'a' : 'w' });
  let got = have;
  let last = 0;
  for await (const chunk of r.body) {
    got += chunk.length;
    if (!ws.write(chunk)) await new Promise((ok) => ws.once('drain', ok));
    if (got - last > 200e6) { last = got; console.log((got / 1e9).toFixed(2) + ' / ' + (total / 1e9).toFixed(2) + ' GB'); }
  }
  await new Promise((ok) => ws.end(ok));
  console.log('done ' + out + ' ' + (got / 1e9).toFixed(2) + ' GB');
  const man = path.join(path.dirname(out), 'manifest.json');
  let m = {};
  try { m = JSON.parse(await fsp.readFile(man, 'utf8')); } catch {}
  m[path.basename(file)] = { repo, file, bytes: got, at: new Date().toISOString() };
  await fsp.writeFile(man, JSON.stringify(m, null, 2));
}

const q = argv[0];
if (q === '--search') await search(after('--search'));
else if (q === '--list') await list(after('--list'));
else if (q && argv[1]) await pull(q, argv[1], after('--dir'));
else console.log('usage: jekyll-pull.mjs <repo> <file> [--dir D] | --list <repo> | --search <q>');
