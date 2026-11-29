// Kizzy Highclere pipeline (Highclere only) with fake models, a fake Director and a fake renderer: nothing is generated or billed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { kvPipeline, modelIn } from '../../server/kvpipeline.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kv-'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=teal:size=160x90:duration=1', '-pix_fmt', 'yuv420p', path.join(dir, 'clip.mp4')]);
fs.writeFileSync(path.join(dir, 'media-index.json'), JSON.stringify({ 'old.mp4': { prompt: 'harbor at dusk, slow push in', engine: 'lite' } }));
let blocked = false, started = [], passOn = 1, rounds = 0, specImage = null;
const ask = async (m) => (JSON.stringify(m).includes('safety gate') ? JSON.stringify({ blocked }) : '{"score":8,"why":"good skin"}');
const call = async (method, url, body) => { if (method === 'POST') { started.push(body); return { job: 'j1' }; } return { status: 'done', segments: [{ name: 'clip.mp4' }] }; };
const director = {
  spec: async (t, img) => { specImage = img; return { location: 'outdoor', time_of_day: 'golden hour', light: { key: 'sun behind silk', fill_ratio: '3:1' }, lens_mm: 65, t_stop: 'T2.0' }; },
  compose: async (t, e, s, fix) => `DIRECTED(${t})${fix ? ' fixed' : ''} ${s.lens_mm}mm`,
  confirm: async () => { rounds++; return rounds >= passOn ? { pass: true, items: {} } : { pass: false, fix: 'add negative fill' }; },
};
const kv = kvPipeline({ dataDir: dir, root: path.resolve(import.meta.dirname, '../..'), outputs: dir, call, ask, director, embed: async (t) => t.map((x) => [x.length % 7, 1, 2]), wait: async () => {} });
const events = [];
const r = await kv.run({ prompt: 'a woman on a beach', image: 'data:image/png;base64,AAAA', confirm: true }, (e) => events.push(e));
check('every stage runs', [0, 1, 2, 3, 4, 5, 6].every((s) => events.some((e) => e.stage === s)));
check('Realism Spec reads the words and the reference', specImage === 'data:image/png;base64,AAAA' && /golden hour/.test(events.find((e) => e.node === 'Realism Spec' && !e.running).say));
check('the directed prompt is what renders, on Highclere', started[0].engine === 'flagship' && started[0].prompt === 'DIRECTED(a woman on a beach) 65mm' && r.tier === 'top');
check('Jev confirms before the render', /CONFIRMED/.test(events.find((e) => e.node === 'Jev Governance').say));
check('the verdict is kept with the run', r.verdict.pass === true && r.asked === 'a woman on a beach');
rounds = 0; passOn = 3;
await kv.run({ prompt: 'portrait', confirm: true }, () => {});
check('a rejected prompt is revised with the fix', started[1].prompt.endsWith('fixed 65mm') && rounds === 3);
let paid = ''; try { await kv.run({ prompt: 'a ferry at dawn' }, () => {}); } catch (e) { paid = e.message; }
check('the paid render waits for confirm', /paid render/.test(paid) && started.length === 2);
const priv = []; rounds = 0;
await kv.run({ prompt: 'secret shot', confirm: true, own: true, privateRun: true }, (e) => priv.push(e));
check('a private run sends nothing to the Director or Jev', rounds === 0 && started[2].prompt === 'secret shot');
check('the naming words are still removed', modelIn('model: wan\nShe turns.').text === 'She turns.');
blocked = true;
let why = ''; try { await kv.run({ prompt: 'x', confirm: true }, () => {}); } catch (e) { why = e.message; }
check('the safety gate stops the run', /safety gate/.test(why) && started.length === 3);

blocked = false; passOn = 1; rounds = 0;
const { cleanLook, withLook } = await import('../../server/kvpipeline.mjs');
check('a preset wins over the Realism Spec, unknown fields dropped', withLook({ light: { key: 'x', rim: 'r' } }, cleanLook({ key: 'silk', lens_mm: '85', evil: 1 })).light.key === 'silk' && cleanLook({ evil: 1 }).evil === undefined);
await kv.run({ prompt: 'long one', confirm: true, shot: { seconds: 15, ratio: '9:16', seed: 7, mode: 'cut' }, look: { lens_mm: '85' } }, () => {});
const last = started.at(-1);
check('length, shape, seed and mode reach the render', last.seconds === 15 && last.width === 576 && last.height === 1024 && last.seed === 7 && last.mode === 'cut' && last.prompt.endsWith('85mm'));
const { lensProfile } = await import('../../server/kvpipeline.mjs');
const root2 = path.resolve(import.meta.dirname, '../..');
const lp = lensProfile(root2, { lens: 'Cooke S4 FF/i, warm' }, {});
check('a lens named by the Realism Spec is mounted with its optics', lp?.id === 'cooke_s4' && lp.mm === 75 && typeof lp.vignette === 'number');
check('an anamorphic choice carries its squeeze', lensProfile(root2, {}, { lens: 'Cooke Anamorphic/i' })?.squeeze === 2 && lensProfile(root2, { lens: 'none' }, {}) === null);

/* Review fixes, 2026-11-29. */
const base = { dataDir: dir, root: root2, outputs: dir, ask, embed: async (t) => t.map(() => [1, 1, 1]), wait: async () => {} };
const seen = [];
await kv.run({ prompt: 'own server shot', confirm: true, own: true }, (e) => seen.push(e));
check('own server still retrieves and scores', !seen.some((e) => /private run/.test(e.say || '')) && seen.some((e) => e.score === 8));
const down = []; const before = started.length; const said = [];
await kvPipeline({ ...base, call, director: { ...director, compose: async () => '' } }).run({ prompt: 'porch', confirm: true, look: { grade: 'warm print' } }, (e) => said.push(e));
check('a failed Director is reported and keeps the words and look', said.some((e) => /Director failed/.test(e.say || '')) && started[before].prompt === 'porch. warm print');
const no = kvPipeline({ ...base, call, director: { ...director, confirm: async () => ({ pass: false, fix: 'light' }) } });
const n = started.length; let refused = '';
try { await no.run({ prompt: 'porch', confirm: true }, () => {}); } catch (e) { refused = e.message; }
check('a shot Jev rejects does not render', /did not confirm/.test(refused) && started.length === n);
await no.run({ prompt: 'porch', confirm: true, override: true }, () => {});
check('override renders it anyway', started.length === n + 1);
const ctl = new AbortController();
const stopper = kvPipeline({ ...base, director, wait: async () => ctl.abort(), call: async (m, u) => { down.push(u); return { job: 'j9' }; } });
try { await stopper.run({ prompt: 'long', confirm: true }, () => {}, ctl.signal); } catch {}
check('Stop cancels the render job', down.includes('/api/diffusion/long/j9/cancel'));
const odd = lensProfile(root2, { lens: 'Cooke S4 FF/i', t_stop: 'T2.0-T2.8', lens_mm: '65mm' }, {});
check('a T-stop range and "65mm" become numbers', odd.t_stop === 'T2.0' && odd.mm === 65);
