/* harness-catchup WO1.2 (2026-12-01 23:25 CST): the first wall is wired as the first line of the real server's request
   handler, and a live probe of /.env from a test client gets banned. Starts a private copy of server/server.mjs on a
   free loopback port with its own wall log, probes it, then stops it. The running Kizzy on 8099 is never touched. */
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const root = new URL('../..', import.meta.url).pathname;
const src = fs.readFileSync(path.join(root, 'server', 'server.mjs'), 'utf8');

/* 1. wiring: the wall is the first statement of the handler, and of the WebSocket upgrade */
const handler = /http\.createServer\(async \(req, res\) => \{\s*\n\s*([^\n]+)/.exec(src)?.[1] || '';
check('firstWall(req, res) is the first line of the request handler', /^if \(!firstWall\(req, res\)\) return;/.test(handler));
const upgrade = /server\.on\('upgrade', \(req, socket, head\) => \{\s*\n\s*([^\n]+)/.exec(src)?.[1] || '';
check('firstWallUpgrade is the first line of the upgrade handler', /^if \(!firstWallUpgrade\(req, socket\)\) return;/.test(upgrade));
check('the server still binds to 127.0.0.1 only', /const HOST = '127\.0\.0\.1';/.test(src) && /server\.listen\(PORT, HOST/.test(src) && !/listen\(\s*PORT\s*\)/.test(src) && !/0\.0\.0\.0['"]?\s*\)/.test(src.split('server.listen').slice(1).join('')));

/* 2. live: a private server copy on a free port */
const port = await new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'firstwall-live-'));
const logFile = path.join(tmp, 'firstwall.jsonl');
const child = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, KIZZY_PORT: String(port), KIZZY_FIREWALL_LOG: logFile }, stdio: ['ignore', 'pipe', 'pipe'] });
let out = '';
child.stdout.on('data', (d) => { out += d; });
child.stderr.on('data', (d) => { out += d; });
const stop = () => { try { child.kill('SIGKILL'); } catch {} };
process.on('exit', stop);

function get(p, ua = 'firstwall-live-test') {
  return new Promise((resolve) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method: 'GET', agent: false, headers: { 'user-agent': ua, host: `127.0.0.1:${port}` } }, (res) => {
      let body = ''; res.on('data', (d) => { body += d; }); res.on('end', () => resolve({ code: res.statusCode, headers: res.headers, body }));
    });
    r.on('error', (e) => resolve({ code: 0, error: e.code || e.message }));
    r.setTimeout(8000, () => { r.destroy(new Error('timeout')); });
    r.end();
  });
}

let up = false;
for (let i = 0; i < 120 && !up; i++) {
  await new Promise((r) => setTimeout(r, 250));
  const r = await get('/api/firstwall/status', 'firstwall-live-boot');
  up = r.code === 200;
}
check('the private server came up', up);
if (!up) { console.log(out.slice(-1500)); stop(); process.exit(1); }

try {
  const locals = execFileSync('ss', ['-ltnH', `sport = :${port}`], { encoding: 'utf8' }).trim().split('\n').filter(Boolean).map((l) => l.trim().split(/\s+/)[3]);
  check(`the live server listens on 127.0.0.1 only (${locals.join(', ')})`, locals.length > 0 && locals.every((a) => a === `127.0.0.1:${port}`));
} catch { check('the live server listens on 127.0.0.1 only (ss not available)', false); }

const page = await get('/');
check('an ordinary page passes the wall', page.code === 200);
check('and carries the security headers', page.headers['content-security-policy'] && page.headers['x-frame-options'] && page.headers['x-content-type-options'] === 'nosniff' && page.headers['referrer-policy']);

const p1 = await get('/.env');
const p2 = await get('/.env');
check('the first two probes of /.env get a plain 404', p1.code === 404 && p2.code === 404);
const p3 = await get('/.env');
check('the third probe has its socket destroyed with no reply', p3.code === 0 && /ECONNRESET|socket hang up|EPIPE/i.test(String(p3.error)));
const after = await get('/');
check('the banned test client is cut off from every page', after.code === 0);
const other = await get('/', 'another-client');
check('a different client still gets in', other.code === 200);
const st = await get('/api/firstwall/status', 'firstwall-live-board');
let status = {}; try { status = JSON.parse(st.body); } catch {}
check('/api/firstwall/status shows the ban', st.code === 200 && status.bans?.some((b) => /firstwall-live-test/.test(b.client) && b.level === 1 && b.minutesLeft === 15));
check('and the strikes of the last hour', status.strikesLastHour >= 3);

await new Promise((r) => setTimeout(r, 200));
const lines = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
check('data log has the strikes and the ban, each with Central time', lines.filter((l) => l.event === 'strike').length >= 3 && lines.some((l) => l.event === 'ban' && l.path === '/.env') && lines.every((l) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} C[SD]T$/.test(l.at)));

stop();
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(process.exitCode || 0);
