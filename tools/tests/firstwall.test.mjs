/* harness-catchup WO1.1: the first wall. Limits, probe strikes, escalating bans, jsonl log.
   Tested with a fake request stream; no server is started. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createFirstWall, centralStamp, probeReason, LIMITS, BAN_LADDER } from '../../server/firstwall.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'firstwall-'));
const logFile = path.join(tmp, 'firstwall.jsonl');
let clock = Date.parse('2026-12-01T23:00:00Z');
const wall = createFirstWall({ logFile, now: () => clock, quiet: true });

function fakeReq(url, { method = 'GET', addr = '10.0.0.9', length = 0, headers = {} } = {}) {
  return { url, method, headers: { ...(length ? { 'content-length': String(length) } : {}), ...headers }, socket: { remoteAddress: addr, destroyed: false, destroy() { this.destroyed = true; } } };
}
function fakeRes() {
  return {
    code: 0, body: '', ended: false, headers: {},
    setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    writeHead(c) { this.code = c; },
    end(b, cb) { this.body = String(b || ''); this.ended = true; if (typeof cb === 'function') cb(); },
    destroy() { this.destroyed = true; },
  };
}
const run = (req) => { const res = fakeRes(); const ok = wall.gate(req, res); return { ok, res, req }; };

/* 1. ordinary requests pass, and carry the security headers */
const plain = run(fakeReq('/index.html'));
check('a plain page passes', plain.ok === true);
check('security headers are set on it', plain.res.headers['x-content-type-options'] === 'nosniff' && !!plain.res.headers['content-security-policy']);
check('a plain api call passes', run(fakeReq('/api/health')).ok === true);

/* 2. per-client token bucket: 120 a minute for /api, 600 for static */
let limited = null;
for (let i = 0; i < LIMITS.api + 5; i++) { const r = run(fakeReq('/api/health', { addr: '10.0.0.20' })); if (!r.ok) { limited = r; break; } }
check('api over 120 a minute gets 429', limited && limited.res.code === 429);
check('static has its own, larger bucket', run(fakeReq('/index.html', { addr: '10.0.0.20' })).ok === true);

/* 3. body cap 2 MB on POST, upload routes excepted by name */
const big = run(fakeReq('/api/settings', { method: 'POST', addr: '10.0.0.30', length: 3 * 1024 * 1024 }));
check('a 3 MB POST gets 413', big.res.code === 413);
check('the socket is destroyed on 413', big.req.socket.destroyed === true);
check('an upload route is excepted by name', run(fakeReq('/api/studio/image', { method: 'POST', addr: '10.0.0.31', length: 3 * 1024 * 1024 })).ok === true);

/* 4. probes are recognised and refused */
const probes = ['/.env', '/.git/config', '/wp-admin/', '/phpmyadmin/index.php', '/../../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd', '/api/x?q=<script>alert(1)</script>', "/api/x?id=1' or 1=1", '/api/x?q=union select password from users', '/api/x;rm -rf /'];
let allBlocked = true;
for (const u of probes) { if (!probeReason('GET', u)) { allBlocked = false; console.log('  not recognised:', u); } }
check('every probe is recognised', allBlocked);
const first = run(fakeReq('/.env', { addr: '10.0.0.40' }));
check('a probe is refused with no route run', first.ok === false && first.res.code === 404);

/* 5. three strikes ban; the ladder is 15 minutes, 1 hour, 24 hours */
check('the ladder is 15 min, 1 hour, 24 hours', BAN_LADDER.map((x) => x / 60000).join(',') === '15,60,1440');
const attacker = '10.0.0.50';
run(fakeReq('/.env', { addr: attacker }));
run(fakeReq('/.git/config', { addr: attacker }));
const third = run(fakeReq('/wp-admin/', { addr: attacker }));
check('the third strike destroys the socket with no reply', third.req.socket.destroyed === true && third.res.ended === false);
const banned = run(fakeReq('/index.html', { addr: attacker }));
check('a banned client gets its socket destroyed', banned.req.socket.destroyed === true && banned.res.ended === false);
const st1 = wall.status();
check('status shows one active ban', st1.bans.length === 1);
check('the first ban is 15 minutes', st1.bans[0].level === 1 && st1.bans[0].minutesLeft === 15);
clock += 16 * 60 * 1000;
check('the ban lifts after 15 minutes', run(fakeReq('/index.html', { addr: attacker })).ok === true);
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: attacker }));
check('the second ban is one hour', wall.status().bans[0]?.level === 2);
clock += 61 * 60 * 1000;
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: attacker }));
check('the third ban is 24 hours', wall.status().bans[0]?.level === 3);

/* 6. jsonl log with Central time, address, path and reason */
const lines = fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
check('the log has strike and ban entries', lines.some((l) => l.event === 'strike') && lines.some((l) => l.event === 'ban'));
check('every entry carries Central time', lines.every((l) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} \S+$/.test(l.at)));
check('strike entries carry address, path and reason', lines.filter((l) => l.event === 'strike').every((l) => l.address && l.path && l.reason));
check('the stamp is Central time', /CST$/.test(centralStamp(Date.parse('2026-12-01T23:00:00Z'))));

/* 7. status counts strikes in the last hour */
const fresh = createFirstWall({ logFile: path.join(tmp, 'b.jsonl'), now: () => clock, quiet: true });
fresh.gate(fakeReq('/.env', { addr: '10.0.0.60' }), fakeRes());
check('status counts strikes in the last hour', fresh.status().strikesLastHour === 1);

/* 8. a ban survives a restart (read back from the log) */
const again = createFirstWall({ logFile, now: () => clock, quiet: true });
check('a ban is restored after a restart', again.status().bans.length >= 1);

fs.rmSync(tmp, { recursive: true, force: true });
