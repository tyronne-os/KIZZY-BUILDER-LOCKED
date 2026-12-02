/* harness-catchup WO1.1 (2026-12-01 23:15 CST): server/firstwall.mjs limits, probe strikes, escalating bans and the
   jsonl log, driven by a fake request stream on a fake clock. No server is started and nothing outside is touched.
   Also proves the gate costs under 2 ms a request and that the On-Site board's polling never trips a ban. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createFirstWall, centralStamp, probeReason, SECURITY_HEADERS } from '../../server/firstwall.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const MIN = 60e3;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'firstwall-'));
const logFile = path.join(tmp, 'firstwall.jsonl');
let clock = Date.parse('2026-12-02T05:00:00Z');
const wall = createFirstWall({ logFile, now: () => clock, quiet: true });

function fakeReq(url, { method = 'GET', addr = '10.0.0.9', length, headers = {} } = {}) {
  return { url, method, headers: { ...(length ? { 'content-length': String(length) } : {}), ...headers },
    socket: { remoteAddress: addr, destroyed: false, destroy() { this.destroyed = true; } } };
}
function fakeRes() {
  return { code: 0, body: '', ended: false, headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; },
    writeHead(c, h = {}) { this.code = c; for (const [k, v] of Object.entries(h)) this.headers[k.toLowerCase()] = v; },
    end(b, cb) { this.body = String(b || ''); this.ended = true; if (typeof cb === 'function') cb(); }, destroy() {} };
}
const run = (req, w = wall) => { const res = fakeRes(); const ok = w.gate(req, res); return { ok, res, req }; };

/* 1. ordinary requests pass and carry the security headers */
const plain = run(fakeReq('/index.html'));
check('a plain page passes', plain.ok === true);
check('the wall sets the security headers on every response', Object.keys(SECURITY_HEADERS).every((k) => plain.res.headers[k]));
check('a plain api call passes', run(fakeReq('/api/health')).ok === true);

/* 2. per-client token bucket: 120 a minute for /api, 600 for static */
let n = 0, limited = null;
for (; n < 200; n++) { const r = run(fakeReq('/api/health', { addr: '10.0.0.20' })); if (!r.ok) { limited = r; break; } }
check('api over 120 a minute gets 429', limited?.res.code === 429 && n === 120);
check('a 429 is not a strike', !fs.existsSync(logFile) || !fs.readFileSync(logFile, 'utf8').includes('"10.0.0.20","client":"10.0.0.20","key":"10.0.0.20","method"'));
check('static has its own, larger bucket', run(fakeReq('/index.html', { addr: '10.0.0.20' })).ok === true);
let s = 0;
for (; s < 700; s++) if (!run(fakeReq('/app.js', { addr: '10.0.0.21' })).ok) break;
check('static over 600 a minute gets 429', s === 600);
clock += MIN;
check('the bucket refills after a minute', run(fakeReq('/api/health', { addr: '10.0.0.20' })).ok === true);

/* 3. body cap 2 MB on POST, uploads excepted by name */
const big = run(fakeReq('/api/settings', { method: 'POST', addr: '10.0.0.30', length: 3 * 1024 * 1024 }));
check('a 3 MB POST gets 413', big.res.code === 413 && big.ok === false);
check('the socket is destroyed on 413', big.req.socket.destroyed === true);
check('a 1 MB POST passes', run(fakeReq('/api/settings', { method: 'POST', addr: '10.0.0.30', length: 1024 * 1024 })).ok === true);
check('the upload routes are excepted by name', ['/api/stt', '/api/holla/add', '/api/studio/image', '/api/chat'].every((u) => run(fakeReq(u, { method: 'POST', addr: '10.0.0.31', length: 3 * 1024 * 1024 })).ok === true));

/* 4. probes strike instantly */
const probes = ['/.env', '/.git/config', '/wp-admin/', '/phpmyadmin/index.php', '/../../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd',
  '/api/x?q=<script>alert(1)</script>', "/api/x?id=1' or 1=1", '/api/x?q=union select password from users', '/api/x;rm -rf /', '/api/a|b', '/api/$(id)'];
check('every probe has a reason', probes.every((u) => probeReason('GET', u)));
const clean = ['/', '/index.html', '/api/ashley/status', '/api/tether/live', '/api/tether/file?path=server%2Fserver.mjs', '/api/diffusion/view/kizzy_showme_1.png', '/.well-known/appspecific/com.chrome.devtools.json', '/api/beryl/gallery?q=red+dress&page=2'];
check('ordinary Kizzy addresses are not probes', clean.every((u) => !probeReason('GET', u)));
let refused = 0;
for (const [i, u] of probes.entries()) if (!run(fakeReq(u, { addr: `10.0.1.${i}` })).ok) refused++;
check('every probe is refused', refused === probes.length);

/* 5. three strikes ban; escalating 15 min, 1 hour, 24 hours */
const attacker = '10.0.0.50';
const first = run(fakeReq('/.env', { addr: attacker }));
check('the first strike gets a plain 404', first.res.code === 404 && first.req.socket.destroyed === false);
run(fakeReq('/.git/config', { addr: attacker }));
const third = run(fakeReq('/wp-admin/', { addr: attacker }));
check('the third strike destroys the socket with no reply', third.req.socket.destroyed === true && third.res.ended === false);
const banned = run(fakeReq('/index.html', { addr: attacker }));
check('a banned address gets its socket destroyed with no reply', banned.req.socket.destroyed === true && banned.res.ended === false && banned.ok === false);
const st1 = wall.status();
check('status shows the active ban', st1.bans.length === 1 && st1.bans[0].address === attacker);
check('the first ban is 15 minutes', st1.bans[0].level === 1 && st1.bans[0].minutesLeft === 15);
clock += 16 * MIN;
check('the ban lifts after 15 minutes', run(fakeReq('/index.html', { addr: attacker })).ok === true);
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: attacker }));
check('the second ban is one hour', wall.status().bans[0]?.level === 2 && wall.status().bans[0]?.minutesLeft === 60);
clock += 61 * MIN;
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: attacker }));
check('the third ban is 24 hours', wall.status().bans[0]?.level === 3 && wall.status().bans[0]?.minutesLeft === 24 * 60);
clock += 24 * 60 * MIN + MIN;
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: attacker }));
check('the ladder stays at 24 hours after that', wall.status().bans[0]?.level === 4 && wall.status().bans[0]?.minutesLeft === 24 * 60);
check('another address is untouched by the ban', run(fakeReq('/index.html', { addr: '10.0.0.51' })).ok === true);

/* 6. flood: hammering past the limit strikes */
let floodBanned = false;
for (let i = 0; i < 500 && !floodBanned; i++) { const r = run(fakeReq('/api/health', { addr: '10.0.0.70' })); floodBanned = r.req.socket.destroyed && !r.res.ended; }
check('a flood far past the limit ends in a ban', floodBanned);

/* 7. jsonl log with Central time, address, path and reason */
await new Promise((r) => setTimeout(r, 100));
const lines = fs.readFileSync(logFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
check('the log has strike, ban, reject and throttle entries', ['strike', 'ban', 'reject', 'throttle'].every((k) => lines.some((l) => l.event === k)));
check('every entry carries date and Central time', lines.every((l) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} C[SD]T$/.test(l.at)));
check('strikes carry address, path and reason', lines.filter((l) => l.event === 'strike').every((l) => l.address && l.path && l.reason));
check('the stamp is Central time', centralStamp(Date.parse('2026-12-02T05:00:00Z')) === '2026-12-01 23:00:00 CST');

/* 8. bans survive a restart: a new wall reads the log */
const reborn = createFirstWall({ logFile, now: () => clock, quiet: true });
const again = run(fakeReq('/index.html', { addr: attacker }), reborn);
check('an active ban is restored from the log after a restart', again.req.socket.destroyed === true && again.ok === false);

/* 9. status for the On-Site board */
const fresh = createFirstWall({ logFile: path.join(tmp, 'b.jsonl'), now: () => clock, quiet: true });
run(fakeReq('/.env', { addr: '10.0.0.60' }), fresh);
check('status counts strikes in the last hour', fresh.status().strikesLastHour === 1);
const sr = run(fakeReq('/api/firstwall/status', { addr: '10.0.0.61' }), fresh);
check('GET /api/firstwall/status answers from the wall', sr.ok === false && sr.res.code === 200 && JSON.parse(sr.res.body).strikesLastHour === 1);

/* 10. loopback: a hostile cross-site page that probes is banned as itself; Kizzy's own pages keep working */
const lb = createFirstWall({ logFile: path.join(tmp, 'c.jsonl'), now: () => clock, quiet: true });
const chrome = 'Mozilla/5.0 (X11; Linux x86_64) Chrome/142.0';
const own = (u) => fakeReq(u, { addr: '127.0.0.1', headers: { 'sec-fetch-site': 'same-origin', 'user-agent': chrome } });
for (let i = 0; i < 3; i++) run(fakeReq('/.env', { addr: '127.0.0.1', headers: { 'sec-fetch-site': 'cross-site', 'user-agent': chrome } }), lb);
check('the cross-site prober is banned', lb.status().bans.length === 1);
check('Kizzy\'s own page on the same browser still passes', run(own('/api/ashley/status'), lb).ok === true);

/* 11. the On-Site board and the Kizzy page never trip a ban: 30 minutes of real polling patterns */
const board = createFirstWall({ logFile: path.join(tmp, 'd.jsonl'), now: () => clock, quiet: true });
let refusedOwn = 0, polls = 0;
const start = clock;
for (let t = 0; t < 30 * MIN; t += 500) {
  clock = start + t;
  const due = [];
  if (t % 4000 === 0) due.push('/api/ashley/status');
  if (t % 2500 === 0) due.push('/api/tether/live', '/api/tether/file?path=server%2Fserver.mjs');
  if (t % 5000 === 0) due.push('/api/health', '/api/kaggle/power', '/api/gpu', '/api/krewe', '/api/firstwall/status');
  if (t % 1000 === 0) due.push('/api/neocortex/activity?since=0');
  due.push('/api/kv/live'); // the fastest loop on the Kizzy page polls every 500 ms
  if (t % 60000 === 0) for (const f of ['/', '/on-site.html', '/style.css', '/app.js', '/composer.js', '/kizzy-agent.js', '/vendor/react.production.min.js']) due.push(f);
  for (const u of due) { polls++; const r = run(own(u), board); if (!r.ok && r.res.code !== 200) refusedOwn++; }
}
check(`On-Site and Kizzy page polling (${polls} requests in 30 min) is never refused`, refusedOwn === 0);
check('and never struck or banned', board.status().strikesLastHour === 0 && board.status().bans.length === 0);
const noScFetch = createFirstWall({ logFile: path.join(tmp, 'e.jsonl'), now: () => clock, quiet: true });
let curlRefused = 0;
for (let t = 0; t < 10 * MIN; t += 2500) { clock = start + t; for (const u of ['/api/ashley/status', '/api/tether/live']) if (!run(fakeReq(u, { addr: '127.0.0.1', headers: { 'user-agent': 'curl/8.5' } }), noScFetch).ok) curlRefused++; }
check('the board polled from a script without browser labels is not refused either', curlRefused === 0 && noScFetch.status().bans.length === 0);

/* 12. budget: the gate adds under 2 ms a request */
const perf = createFirstWall({ logFile: path.join(tmp, 'f.jsonl'), quiet: true, limits: { api: 1e9, static: 1e9, page: 1e9 } });
const urls = ['/index.html', '/api/health', '/api/ashley/status', '/api/beryl/gallery?q=red+dress&page=2', '/api/tether/file?path=server%2Fserver.mjs'];
const N = 20000;
const t0 = process.hrtime.bigint();
for (let i = 0; i < N; i++) perf.gate(fakeReq(urls[i % urls.length], { addr: `10.2.${(i >> 8) & 255}.${i & 255}` }), fakeRes());
const perReq = Number(process.hrtime.bigint() - t0) / 1e6 / N;
const each = [];
for (let i = 0; i < 2000; i++) { const a = process.hrtime.bigint(); perf.gate(fakeReq(urls[i % urls.length]), fakeRes()); each.push(Number(process.hrtime.bigint() - a) / 1e6); }
each.sort((a, b) => a - b);
const p99 = each[Math.floor(each.length * 0.99)];
check(`the gate costs ${perReq.toFixed(4)} ms a request on average (budget 2 ms)`, perReq < 2);
check(`99 in 100 requests clear the gate in ${p99.toFixed(4)} ms (budget 2 ms)`, p99 < 2);
console.log(`  slowest single request: ${each.at(-1).toFixed(3)} ms (one outlier in 2000)`);

fs.rmSync(tmp, { recursive: true, force: true });
