/* harness-catchup WO1.1: firstwall.mjs limits, probe strikes, escalating bans, jsonl log.
   Tested with a fake request stream; no server is started. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createFirstWall, centralStamp } from '../../server/firstwall.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'firstwall-'));
const logFile = path.join(tmp, 'firstwall.jsonl');
let clock = Date.parse('2026-12-01T23:00:00Z');
const wall = createFirstWall({ logFile, now: () => clock });

function fakeReq(url, { method = 'GET', addr = '10.0.0.9', length = 0 } = {}) {
  return { url, method, headers: length ? { 'content-length': String(length) } : {}, socket: { remoteAddress: addr, destroyed: false, destroy() { this.destroyed = true; } } };
}
function fakeRes() {
  const r = { code: 0, body: '', ended: false, writeHead(c) { this.code = c; }, end(b) { this.body = String(b || ''); this.ended = true; } };
  return r;
}
const run = (req) => { const res = fakeRes(); const ok = wall.firstWall(req, res); return { ok, res, req }; };

/* 1. ordinary requests pass */
check('a plain page passes', run(fakeReq('/index.html')).ok === true);
check('a plain api call passes', run(fakeReq('/api/health')).ok === true);

/* 2. per-address token bucket: 120 a minute for /api */
let limited = null;
for (let i = 0; i < 130; i++) { const r = run(fakeReq('/api/health', { addr: '10.0.0.20' })); if (!r.ok) { limited = r; break; } }
check('api over 120 a minute gets 429', limited && limited.res.code === 429);
check('static has its own, larger bucket', run(fakeReq('/index.html', { addr: '10.0.0.20' })).ok === true);

/* 3. body cap 2 MB on POST, uploads excepted */
const big = run(fakeReq('/api/settings', { method: 'POST', addr: '10.0.0.30', length: 3 * 1024 * 1024 }));
check('a 3 MB POST gets 413', big.res.code === 413);
check('the socket is destroyed on 413', big.req.socket.destroyed === true);
check('an upload route is excepted by name', run(fakeReq('/api/upload', { method: 'POST', addr: '10.0.0.31', length: 3 * 1024 * 1024 })).ok === true);

/* 4. probes strike instantly */
const probes = ['/.env', '/.git/config', '/wp-admin/', '/phpmyadmin/index.php', '/../../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd', '/api/x?q=<script>alert(1)</script>', "/api/x?id=1' or 1=1", '/api/x?q=union select password from users', '/api/x;rm -rf /'];
let allBlocked = true;
for (const u of probes) { const r = run(fakeReq(u, { addr: '10.0.0.40' })); if (r.ok) { allBlocked = false; console.log('  not blocked:', u); } }
check('every probe is refused', allBlocked);

/* 5. three strikes ban; escalating 15 min, 1 hour, 24 hours */
const attacker = '10.0.0.50';
run(fakeReq('/.env', { addr: attacker }));
run(fakeReq('/.git/config', { addr: attacker }));
const third = run(fakeReq('/wp-admin/', { addr: attacker }));
check('the third strike destroys the socket with no reply', third.req.socket.destroyed === true && third.res.ended === false);
const banned = run(fakeReq('/index.html', { addr: attacker }));
check('a banned address gets its socket destroyed', banned.req.socket.destroyed === true && banned.res.ended === false);
const st1 = wall.status();
check('status shows one active ban', st1.activeBans === 1);
check('the first ban is 15 minutes', st1.bans[0].level === 1);
clock += 16 * 60 * 1000;
check('the ban lifts after 15 minutes', run(fakeReq('/index.html', { addr: attacker })).ok === true);
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: attacker }));
check('the second ban is one hour', wall.status().bans[0]?.level === 2);
clock += 61 * 60 * 1000;
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: attacker }));
check('the third ban is 24 hours', wall.status().bans[0]?.level === 3);

/* 6. jsonl log with Central time, address, path and reason */
const lines = fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
check('the log has strike and ban entries', lines.some((l) => l.kind === 'strike') && lines.some((l) => l.kind === 'ban'));
check('every entry carries Central time', lines.every((l) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} CST$/.test(l.at)));
check('entries carry address, path and reason', lines.filter((l) => l.kind === 'strike').every((l) => l.addr && l.path && l.reason));
check('the stamp is Central time', /CST$/.test(centralStamp(new Date('2026-12-01T23:00:00Z'))));

/* 7. status counts strikes in the last hour */
const fresh = createFirstWall({ logFile: path.join(tmp, 'b.jsonl'), now: () => clock });
fresh.firstWall(fakeReq('/.env', { addr: '10.0.0.60' }), fakeRes());
check('status counts strikes in the last hour', fresh.status().strikesLastHour === 1);

fs.rmSync(tmp, { recursive: true, force: true });
