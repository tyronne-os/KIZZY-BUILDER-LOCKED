/* The first wall (harness-catchup WO-1, written 2026-12-01 23:40 CST).
   Every request passes here before any route runs. Hostile traffic is throttled, rejected, struck and banned;
   a banned client gets its socket destroyed with no reply. Every strike, ban, throttle and reject is appended to
   data/firstwall.jsonl with the date and Central time. The wall never answers back, scans or touches any outside
   system: elimination means the attacker is cut off and recorded, nothing more.

   Who is a client: Kizzy binds to 127.0.0.1 only, so every request arrives from the loopback address. Banning the
   bare address would let one hostile page lock TJ out of his own Kizzy. On loopback a client is therefore the
   address plus how the browser labels the request (Sec-Fetch-Site or Origin) plus the user agent. A cross-site page
   that probes is banned as itself; Kizzy's own same-origin pages keep working. Off loopback the address alone is
   the client. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MIN = 60e3;
export const LIMITS = { api: 120, static: 600, page: 1200 }; // requests a minute; page = Kizzy's own same-origin pages
export const BODY_CAP = 2 * 1024 * 1024;
export const UPLOAD_CAP = 100 * 1024 * 1024;
/* Routes that take uploads by name (pictures, audio, books, film references). Each also keeps its own smaller cap. */
export const UPLOAD_ROUTES = [
  '/api/stt', '/api/chat', '/api/agent', '/api/studio/image', '/api/director/', '/api/vanity/', '/api/holla',
  '/api/kv/run', '/api/neocortex/ingest', '/api/neocortex/upload', '/api/neocortex/tree', '/api/projects/',
  '/api/diffusion/', '/api/live/voices', '/api/tj-team/portrait', '/api/tj-prompt/',
];
export const STRIKES_TO_BAN = 3;
export const BAN_LADDER = [15 * MIN, 60 * MIN, 24 * 60 * MIN];
const STRIKE_WINDOW = 60 * MIN;
const LADDER_MEMORY = 7 * 24 * 60 * MIN; // a ban within a week moves the next one up the ladder
const FLOOD_STRIKE = 60; // this many throttled requests inside a minute is a strike (never for Kizzy's own pages)
const MAX_CLIENTS = 20000;
export const SECURITY_HEADERS = {
  'content-security-policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob: https:",
    /* http: because the Dr. Jekyll lab streams from its rented server's own address (web/dr-jekyll.js). */
    "connect-src 'self' ws://127.0.0.1:* ws://localhost:* http: https:",
    "frame-src 'self' blob: data: http: https:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; '),
  'x-frame-options': 'SAMEORIGIN',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

const PROBE_PATH = /(^|\/)(\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.htaccess|\.htpasswd|\.ds_store|wp-admin|wp-login\.php|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|myadmin|pma|cgi-bin|server-status|actuator|boaform|hnap1)(\/|\.|_|$)/i;
const TRAVERSAL = /(^|[\/\\])\.\.([\/\\]|$)/;
const ENCODED_TRAVERSAL = /%2e%2e|%2e\.|\.%2e|%252e|\.\.%2f|\.\.%5c|%c0%ae|%c1%9c|%00/i;
const SQL = /union(\s|\+|\/\*[^*]*\*\/)+(all(\s|\+)+)?select|'\s*or\s*'?\d+'?\s*=\s*'?\d+|\bor\s+1\s*=\s*1\b|;\s*drop\s+table|information_schema|\bsleep\s*\(\s*\d+\s*\)/i;
const SHELL = /[;|`<>]|\$\(|\$\{|&&/;
const BAD_METHOD = new Set(['TRACE', 'TRACK', 'CONNECT', 'DEBUG']);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_LOG = process.env.KIZZY_FIREWALL_LOG || path.join(ROOT, 'data', 'firstwall.jsonl');

const central = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZoneName: 'short' });
export function centralStamp(ms = Date.now()) {
  const p = Object.fromEntries(central.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second} ${p.timeZoneName}`;
}

const clean = (s, n = 200) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '?').slice(0, n);
const decode = (s) => { try { return decodeURIComponent(s); } catch { return null; } };

/** Who sent this request (see the note at the top). */
export function clientOf(req) {
  let addr = String(req.socket?.remoteAddress || 'unknown');
  if (addr.startsWith('::ffff:')) addr = addr.slice(7);
  const site = String(req.headers?.['sec-fetch-site'] || '').toLowerCase();
  const own = site === 'same-origin';
  if (addr !== '127.0.0.1' && addr !== '::1') return { addr, key: addr, label: addr, own: false };
  const from = site || (req.headers?.origin ? `origin ${clean(req.headers.origin, 80)}` : 'no-origin');
  const ua = clean(req.headers?.['user-agent'] || 'no-agent', 60);
  return { addr, key: `${addr}|${from}|${ua}`, label: `${from} · ${ua}`, own };
}

/** Why this request is a probe, or '' when it is not. */
export function probeReason(method, rawUrl) {
  if (BAD_METHOD.has(String(method).toUpperCase())) return `method ${method}`;
  const raw = String(rawUrl || '');
  if (!raw.startsWith('/')) return raw === '*' ? '' : 'proxy-style request';
  const q = raw.indexOf('?');
  const rawPath = q < 0 ? raw : raw.slice(0, q);
  const rawQuery = q < 0 ? '' : raw.slice(q + 1);
  if (ENCODED_TRAVERSAL.test(raw)) return 'encoded traversal';
  const p = decode(rawPath);
  const query = decode(rawQuery.replace(/\+/g, ' '));
  if (p === null || query === null) return 'malformed encoding';
  if (TRAVERSAL.test(rawPath) || TRAVERSAL.test(p) || /\.\.[\/\\]/.test(query)) return 'path traversal';
  if (PROBE_PATH.test(p)) return 'probe path';
  if (/<script/i.test(query) || /<script/i.test(p)) return 'script in request';
  if (SQL.test(p) || SQL.test(query)) return 'sql pattern';
  if (p.split('/').some((seg) => SHELL.test(seg))) return 'shell characters in path';
  return '';
}

const uploadRoute = (p) => UPLOAD_ROUTES.some((r) => (r.endsWith('/') ? p.startsWith(r) : p === r || p.startsWith(`${r}/`)));

export function createFirstWall({ logFile = DEFAULT_LOG, now = Date.now, limits = LIMITS, quiet = false } = {}) {
  const clients = new Map(); // key -> { addr, label, own, buckets, strikes[], bans[], banUntil, level, flood[], lastThrottleLog, drops, lastDropLog }
  const recent = []; // strikes, bans and other events for status (last 500)
  /* Old clients are swept off the request path, so no request ever pays for the sweep. */
  setInterval(() => prune(), 60e3).unref();
  try { fs.mkdirSync(path.dirname(logFile), { recursive: true }); } catch {}

  const write = (entry) => {
    const line = { at: centralStamp(entry.ms), ...entry };
    delete line.ms;
    recent.push({ ...line, ms: entry.ms });
    if (recent.length > 500) recent.splice(0, recent.length - 500);
    fs.appendFile(logFile, `${JSON.stringify(line)}\n`, { mode: 0o600 }, (e) => { if (e && !quiet) console.warn(`[firstwall] log: ${e.message}`); });
  };

  const get = (c) => {
    let s = clients.get(c.key);
    if (!s) {
      if (clients.size >= MAX_CLIENTS) prune(true);
      s = { addr: c.addr, label: c.label, own: c.own, buckets: {}, strikes: [], bans: [], banUntil: 0, flood: [], lastThrottleLog: 0, drops: 0, lastDropLog: 0 };
      clients.set(c.key, s);
    }
    return s;
  };

  /* Bring active bans and the ladder back after a restart. */
  try {
    const st = fs.statSync(logFile);
    const fd = fs.openSync(logFile, 'r');
    const len = Math.min(st.size, 2 * 1024 * 1024);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, st.size - len);
    fs.closeSync(fd);
    const t = now();
    for (const line of buf.toString('utf8').split('\n')) {
      if (!line.startsWith('{')) continue;
      let e; try { e = JSON.parse(line); } catch { continue; }
      if (e.event !== 'ban' || !e.key || !e.untilMs) continue;
      const banAt = e.untilMs - (BAN_LADDER[Math.min((e.level || 1) - 1, BAN_LADDER.length - 1)] || 0);
      if (t - banAt > LADDER_MEMORY) continue;
      const s = get({ key: e.key, addr: e.address, label: e.client, own: false });
      s.bans.push(banAt);
      if (e.untilMs > s.banUntil) s.banUntil = e.untilMs;
    }
  } catch {}

  function prune(force = false) {
    const t = now();
    for (const [k, s] of clients) {
      s.strikes = s.strikes.filter((x) => t - x < STRIKE_WINDOW);
      s.bans = s.bans.filter((x) => t - x < LADDER_MEMORY);
      const idle = Object.values(s.buckets).every((b) => t - b.at > 5 * MIN);
      if (idle && !s.strikes.length && !s.bans.length && s.banUntil < t) clients.delete(k);
    }
    if (force && clients.size >= MAX_CLIENTS) {
      for (const k of [...clients.keys()].slice(0, clients.size - MAX_CLIENTS + 1000)) if (clients.get(k).banUntil < t) clients.delete(k);
    }
  }

  function strike(s, c, req, reason, t) {
    s.strikes = s.strikes.filter((x) => t - x < STRIKE_WINDOW);
    s.strikes.push(t);
    write({ ms: t, event: 'strike', address: c.addr, client: c.label, key: c.key, method: clean(req.method, 12), path: clean(req.url), reason, strikes: s.strikes.length });
    if (s.strikes.length < STRIKES_TO_BAN) return false;
    s.bans = s.bans.filter((x) => t - x < LADDER_MEMORY);
    const level = Math.min(s.bans.length + 1, BAN_LADDER.length);
    s.bans.push(t);
    s.banUntil = t + BAN_LADDER[level - 1];
    s.strikes = [];
    write({ ms: t, event: 'ban', address: c.addr, client: c.label, key: c.key, path: clean(req.url), reason, level, minutes: BAN_LADDER[level - 1] / MIN, until: centralStamp(s.banUntil), untilMs: s.banUntil });
    return true;
  }

  const drop = (req, res) => {
    try { res.shouldKeepAlive = false; } catch {}
    try { req.socket?.destroy(); } catch {}
    try { res.destroy?.(); } catch {}
    return false;
  };

  const reply = (res, code, body, extra = {}) => {
    const buf = Buffer.from(JSON.stringify(body));
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': buf.length, 'cache-control': 'no-store', ...extra });
    res.end(buf);
    return false;
  };

  function take(s, cls, t) {
    const cap = limits[cls];
    const b = (s.buckets[cls] ||= { tokens: cap, at: t });
    b.tokens = Math.min(cap, b.tokens + ((t - b.at) * cap) / MIN);
    b.at = t;
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  }

  function status() {
    const t = now();
    const hour = recent.filter((e) => t - e.ms < 60 * MIN);
    const bans = [];
    for (const [, s] of clients) if (s.banUntil > t) bans.push({ address: s.addr, client: s.label, level: s.bans.length, until: centralStamp(s.banUntil), minutesLeft: Math.ceil((s.banUntil - t) / MIN), dropped: s.drops });
    return {
      ok: true, at: centralStamp(t), bans,
      strikesLastHour: hour.filter((e) => e.event === 'strike').length,
      bansLastHour: hour.filter((e) => e.event === 'ban').length,
      throttledLastHour: hour.filter((e) => e.event === 'throttle').length,
      rejectedLastHour: hour.filter((e) => e.event === 'reject').length,
      recent: hour.slice(-25).map(({ ms, key, untilMs, ...e }) => e),
      limits: { ...limits, bodyCapMB: BODY_CAP / 1048576, strikesToBan: STRIKES_TO_BAN, banMinutes: BAN_LADDER.map((x) => x / MIN) },
    };
  }

  /** True when the request may continue to the routes; false when the wall has already answered or cut it off. */
  function gate(req, res) {
    const t = now();
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    const c = clientOf(req);
    const s = get(c);
    if (s.banUntil > t) {
      s.drops++;
      if (t - s.lastDropLog > MIN) { s.lastDropLog = t; write({ ms: t, event: 'drop', address: c.addr, client: c.label, key: c.key, path: clean(req.url), dropped: s.drops, until: centralStamp(s.banUntil) }); }
      return drop(req, res);
    }
    const why = probeReason(req.method, req.url);
    if (why) {
      const banned = strike(s, c, req, why, t);
      if (banned) return drop(req, res);
      return reply(res, why === 'proxy-style request' || why === 'malformed encoding' ? 400 : 404, { ok: false, error: 'not found' }, { connection: 'close' });
    }
    const raw = String(req.url || '/');
    const p = raw.split('?')[0];
    const cls = c.own ? 'page' : p.startsWith('/api/') ? 'api' : 'static';
    if (!take(s, cls, t)) {
      if (!c.own) {
        s.flood = s.flood.filter((x) => t - x < MIN);
        s.flood.push(t);
        if (s.flood.length >= FLOOD_STRIKE) { s.flood = []; if (strike(s, c, req, 'flood', t)) return drop(req, res); }
      }
      if (t - s.lastThrottleLog > MIN) { s.lastThrottleLog = t; write({ ms: t, event: 'throttle', address: c.addr, client: c.label, key: c.key, path: clean(req.url), limit: `${limits[cls]}/min ${cls}` }); }
      return reply(res, 429, { ok: false, error: 'too many requests' }, { 'retry-after': '30' });
    }
    const method = String(req.method || 'GET').toUpperCase();
    if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
      const len = Number(req.headers?.['content-length']);
      const cap = uploadRoute(p) ? UPLOAD_CAP : BODY_CAP;
      if (Number.isFinite(len) && len > cap) {
        write({ ms: t, event: 'reject', address: c.addr, client: c.label, key: c.key, path: clean(req.url), reason: `body ${len} bytes over ${cap}` });
        res.writeHead(413, { 'content-type': 'application/json; charset=utf-8', connection: 'close' });
        res.end(JSON.stringify({ ok: false, error: 'payload too large' }), () => { try { req.socket?.destroy(); } catch {} });
        return false;
      }
    }
    if (method === 'GET' && p === '/api/firstwall/status') return reply(res, 200, status());
    return true;
  }

  /** The same wall for WebSocket upgrades: banned or probing clients lose the socket. */
  function upgrade(req, socket) {
    const t = now();
    const c = clientOf(req);
    const s = get(c);
    if (s.banUntil > t) { s.drops++; socket.destroy(); return false; }
    const why = probeReason(req.method, req.url);
    if (why) { strike(s, c, req, why, t); socket.destroy(); return false; }
    return true;
  }

  return { gate, upgrade, status, prune, clients };
}

let wall = null;
const theWall = () => (wall ||= createFirstWall());
/** Wired as the first line of the server's request handler. */
export function firstWall(req, res) { return theWall().gate(req, res); }
export function firstWallUpgrade(req, socket) { return theWall().upgrade(req, socket); }
export function firstWallStatus() { return theWall().status(); }
