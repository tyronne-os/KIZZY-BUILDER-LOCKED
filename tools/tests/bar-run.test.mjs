/* The stand-in test for tools/bar-run.sh --render (relay step 5, 2026-11-29 CST). No paid server, no model calls: a
   local stand-in answers the three routes the script uses, and a two-second clip gives ffmpeg real frames to cut. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bar-run-'));

const listen = (server) => new Promise((res) => server.listen(0, '127.0.0.1', () => res(server.address().port)));
const run = (args, input = '') => new Promise((res) => {
  const p = execFile('bash', [path.join(ROOT, 'tools', 'bar-run.sh'), ...args], { cwd: ROOT }, (e, so, se) => res({ code: e ? e.code || 1 : 0, out: `${so}${se}` }));
  p.stdin.end(input);
});

/* One stand-in, told whether the server is ready; it records what was asked of it. */
function standin({ ready = true } = {}) {
  const hits = [];
  const s = http.createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    const send = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/api/highclere-gpu') return send({ ok: true, ready, phase: ready ? 'ready' : 'off', hourly: 2.397, plan: 'A100 80 GB (stand-in)', startedAt: Date.now() - 60000 });
    if (req.url === '/api/director/confirm') {
      let body = ''; req.on('data', (d) => (body += d)); req.on('end', () => {
        let frame = ''; try { frame = JSON.parse(body).frame || ''; } catch {}
        send({ ok: true, pass: true, fidelity: 82, primaDonna: true, starBox: { x: 0.1, y: 0.1, w: 0.5, h: 0.6 }, fix: '', sawFrame: frame.startsWith('data:image/png;base64,') });
      });
      return;
    }
    if (req.url === '/api/kv/run') {
      let body = ''; req.on('data', (d) => (body += d)); req.on('end', () => {
        let b = {}; try { b = JSON.parse(body); } catch {}
        hits.push(`privateRun=${b.privateRun === true} confirm=${b.confirm === true}`);
        res.writeHead(200, { 'content-type': 'application/x-ndjson' });
        res.write(JSON.stringify({ stage: 4, say: 'Rendering (stand-in)' }) + '\n');
        res.write(JSON.stringify({ stage: 6, say: 'Render complete', record: { file: 'standin.mp4' } }) + '\n');
        res.end();
      });
      return;
    }
    res.writeHead(404); res.end('{}');
  });
  return { s, hits };
}

/* A real two-second clip for ffmpeg to seek in. */
const outputs = path.join(tmp, 'outputs');
fs.mkdirSync(outputs, { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=red:s=64x64:d=2', '-pix_fmt', 'yuv420p', path.join(outputs, 'standin.mp4')]);
const fixture = path.join(tmp, 'results.ndjson');
fs.writeFileSync(fixture, [
  JSON.stringify({ case: { id: 'i01', type: 'image', source: 'saved', mean: 9, pass: true, deepseekPass: true, jev: true, fidelity: 82, primaDonna: true, lensSeen: null, fix: '' } }),
  JSON.stringify({ done: { at: Date.now(), version: 'bar-v1', lens: null, saved: true, cases: 1, passed: 1, mean: 9, change: 0 } }),
].join('\n') + '\n');

const a = standin();
const portA = await listen(a.s);
const reportA = path.join(tmp, 'report-a.md');
const rA = await run(['--items', 'i01', '--render', '--yes', '--api', `http://127.0.0.1:${portA}`, '--results', fixture, '--report', reportA, '--outputs', outputs]);
const md = fs.existsSync(reportA) ? fs.readFileSync(reportA, 'utf8') : '';
check('the stand-in run finishes', rA.code === 0);
check('the report exists and keeps the scored row', /THE BAR/.test(md) && /\| i01 \| 1 \| 9 \|/.test(md));
check('a rendered clip and three judged frames reach the report', /standin\.mp4/.test(md) && ['start', 'middle', 'end'].every((f) => new RegExp(`\\| i01 \\| standin\\.mp4 \\| ${f} \\|`).test(md)));
check('the render used privateRun and confirm, and Jev saw a PNG', a.hits.includes('privateRun=true confirm=true') && a.hits.filter((h) => h === 'POST /api/director/confirm').length === 3);
check('the script never asks the stand-in to start or stop a server', !a.hits.some((h) => /\/api\/highclere-gpu`?$/.test(h) && !h.startsWith('GET')) && a.hits.filter((h) => h === 'GET /api/highclere-gpu').length === 1);
a.s.close();

/* The guard: not ready means no render at all. */
const b = standin({ ready: false });
const portB = await listen(b.s);
const rB = await run(['--items', 'i01', '--render', '--yes', '--api', `http://127.0.0.1:${portB}`, '--results', fixture, '--report', path.join(tmp, 'report-b.md'), '--outputs', outputs]);
check('not ready is refused, with no render request', rB.code !== 0 && /not ready/i.test(rB.out) && !b.hits.includes('POST /api/kv/run'));
b.s.close();

/* And no YES means nothing renders, even on a ready server. */
const c = standin();
const portC = await listen(c.s);
const rC = await run(['--items', 'i01', '--render', '--api', `http://127.0.0.1:${portC}`, '--results', fixture, '--report', path.join(tmp, 'report-c.md')], 'no\n');
check('without a typed YES nothing renders', rC.code !== 0 && !c.hits.includes('POST /api/kv/run'));
c.s.close();

/* bash -n is part of the contract too. */
const syn = await new Promise((res) => execFile('bash', ['-n', path.join(ROOT, 'tools', 'bar-run.sh')], (e) => res(!e)));
check('bar-run.sh passes bash -n', syn);
