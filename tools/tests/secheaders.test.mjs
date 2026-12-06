/* harness-catchup WO1.3 (2026-12-01 23:30 CST): security headers on html, js and api responses of the real server.
   Starts a private copy of server/server.mjs on a free loopback port with its own wall log, reads a page, a script,
   a stylesheet, real API routes, a 404 and a refused probe, then stops it. The running Kizzy on 8099 is never touched. */
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const root = new URL('../..', import.meta.url).pathname;
const port = await new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'secheaders-'));
const child = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, KIZZY_PORT: String(port), KIZZY_FIREWALL_LOG: path.join(tmp, 'firstwall.jsonl') }, stdio: 'ignore' });
const stop = () => { try { child.kill('SIGKILL'); } catch {} };
process.on('exit', stop);

const get = (p) => new Promise((resolve) => {
  const r = http.request({ host: '127.0.0.1', port, path: p, agent: false, headers: { 'user-agent': 'secheaders-test', 'sec-fetch-site': 'same-origin' } }, (res) => {
    res.resume(); res.on('end', () => resolve({ code: res.statusCode, h: res.headers }));
  });
  r.on('error', (e) => resolve({ code: 0, h: {}, error: e.code }));
  r.setTimeout(15000, () => r.destroy(new Error('timeout')));
  r.end();
});

let up = false;
for (let i = 0; i < 120 && !up; i++) { await new Promise((r) => setTimeout(r, 250)); up = (await get('/api/firstwall/status')).code === 200; }
check('the private server came up', up);
if (!up) { stop(); process.exit(1); }

const want = (h) => /default-src 'self'/.test(h['content-security-policy'] || '') && /frame-ancestors 'self'/.test(h['content-security-policy'] || '')
  && h['x-frame-options'] === 'SAMEORIGIN' && h['x-content-type-options'] === 'nosniff' && h['referrer-policy'] === 'no-referrer';
const cases = [
  ['html page', '/', /text\/html/],
  ['On-Site board html', '/on-site.html', /text\/html/],
  ['javascript', '/app.js', /javascript/],
  ['stylesheet', '/style.css', /text\/css/],
  ['json data file', '/kv-lenses.json', /json/],
  ['api route', '/api/experts', /json/],
  ['api route the board polls', '/api/tether/live', /json/],
  ['wall status', '/api/firstwall/status', /json/],
  ['not found', '/no-such-page.html', null],
  ['refused probe', '/.env', null],
];
for (const [name, p, type] of cases) {
  const r = await get(p);
  check(`${name} (${p}) carries CSP, X-Frame-Options, nosniff and Referrer-Policy [${r.code}]`, r.code > 0 && want(r.h) && (!type || type.test(r.h['content-type'] || '')));
}
stop();
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(process.exitCode || 0);
