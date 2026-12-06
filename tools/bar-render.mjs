#!/usr/bin/env node
/* The guarded render half of tools/bar-run.sh (relay step 5, 2026-11-29 CST). It never starts or stops a server.
   It refuses unless Kizzy reports the Highclere server ready, prints the hourly price, and waits for TJ to type YES.
   Each saved prompt renders on its own with privateRun:true (the prompt is used word for word), then ffmpeg takes a
   frame at the start, the middle and the end, and Jev judges each frame through /api/director/confirm.

   node tools/bar-render.mjs --items i01,v01 --out /tmp/opencode/render.json [--api http://127.0.0.1:8099]
   --yes skips the typed YES (only for the stand-in test). */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (n, d = '') => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);
const API = String(opt('api', 'http://127.0.0.1:8099')).replace(/\/$/, '');
const ids = String(opt('items', '')).split(',').map((s) => s.trim()).filter(Boolean);
const out = opt('out', path.join(ROOT, 'docs', 'tests', 'reports', '.render.json'));
const outputs = opt('outputs', path.join(ROOT, 'diffusion', 'outputs'));
const PROMPTS = path.join(ROOT, 'docs', 'tests', 'prompts');
if (!ids.length) { console.error('no items: --items i01,v01'); process.exit(2); }

const ask = (q) => new Promise((res) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); res(a); }); });
const sh = (cmd, args) => new Promise((res, rej) => execFile(cmd, args, { timeout: 120000 }, (e, so) => (e ? rej(e) : res(so))));
const json = async (url, init) => { const r = await fetch(url, init); const d = await r.json().catch(() => ({})); if (!r.ok || d.ok === false) throw new Error(d.error || `HTTP ${r.status}`); return d; };

/* 1. The gate. Ready is the only thing that lets a paid render start; the price is printed before the question. */
let gpu;
try { gpu = await json(`${API}/api/highclere-gpu`); } catch (e) { console.error(`Cannot read the Highclere server: ${e.message}`); process.exit(2); }
if (gpu.ready !== true) {
  console.error(`Refused: Highclere is not ready (${gpu.phase || 'off'}). Start it from Kizzy's page yourself; this script never starts a server.`);
  process.exit(2);
}
const hourly = Number(gpu.hourly) || 0;
console.log(`Highclere: ${gpu.plan || 'A100 80 GB'} at $${hourly.toFixed(3)} per hour, billed from the moment it started (${gpu.startedAt ? new Date(gpu.startedAt).toLocaleString() : 'unknown'}).`);
console.log(`${ids.length} render${ids.length === 1 ? '' : 's'}, one at a time. Each runs until it finishes; nothing is started or stopped.`);
if (!has('yes')) {
  const a = await ask(`Type YES to render ${ids.length} item${ids.length === 1 ? '' : 's'} at $${hourly.toFixed(3)}/hour: `);
  if (a.trim() !== 'YES') { console.error('Not confirmed. Nothing rendered.'); process.exit(3); }
}

/* 2. One render at a time. Each result is saved as it lands, so a stopped run keeps what finished. */
const results = [];
const saveOut = () => { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(results, null, 2)); };
for (const id of ids) {
  let prompt = '';
  try { prompt = fs.readFileSync(path.join(PROMPTS, `${id}.txt`), 'utf8').trim(); } catch { results.push({ id, error: 'no saved prompt' }); saveOut(); continue; }
  try {
    const seconds = /^v/.test(id) ? 10 : 5;
    const body = { prompt, privateRun: true, confirm: true, shot: { seconds, ratio: /^v/.test(id) ? '16:9' : '4:5' } };
    const r = await fetch(`${API}/api/kv/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(60 * 60 * 1000) });
    if (!r.ok) throw new Error(`render answered ${r.status}`);
    const text = await r.text();
    let record = null, err = '';
    for (const line of text.split('\n').filter(Boolean)) {
      let o = null; try { o = JSON.parse(line); } catch { continue; }
      if (o.error) err = o.error;
      if (o.record?.file) record = o.record;
      if (o.stage && o.say) console.log(`  ${id} · ${o.say}`);
    }
    if (!record) throw new Error(err || 'the render did not return a clip');
    const file = path.join(outputs, path.basename(record.file));
    console.log(`  ${id} · clip ${record.file}`);
    /* 3. Frames: start, middle, end. ffprobe gives the length; ffmpeg seeks to the instant. */
    let dur = 0;
    try { dur = Number(await sh('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file])) || 0; } catch {}
    const spots = dur > 1 ? [{ at: 'start', s: 0.1 }, { at: 'middle', s: dur / 2 }, { at: 'end', s: Math.max(0.1, dur - 0.3) }] : [{ at: 'start', s: 0.1 }];
    const frames = [];
    for (const sp of spots) {
      const png = path.join(path.dirname(out), `.frame-${id}-${sp.at}.png`);
      try {
        await sh('ffmpeg', ['-v', 'error', '-y', '-ss', String(sp.s), '-i', file, '-frames:v', '1', '-update', '1', png]);
        const data = `data:image/png;base64,${fs.readFileSync(png).toString('base64')}`;
        const v = await json(`${API}/api/director/confirm`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, frame: data }) });
        frames.push({ at: sp.at, pass: v.pass === true, fidelity: v.fidelity ?? null, primaDonna: v.primaDonna ?? null, starBox: v.starBox || null, fix: v.fix || '', error: '' });
        console.log(`  ${id} · ${sp.at} frame · Jev ${v.pass ? 'pass' : 'no'}${v.fidelity != null ? ` · fidelity ${v.fidelity}` : ''}`);
      } catch (e) { frames.push({ at: sp.at, error: String(e.message || e).slice(0, 200) }); }
      finally { fs.rmSync(png, { force: true }); }
    }
    results.push({ id, clip: record.file, frames });
  } catch (e) { results.push({ id, error: String(e.message || e).slice(0, 300) }); }
  saveOut();
}
console.log(`render results: ${out}`);
