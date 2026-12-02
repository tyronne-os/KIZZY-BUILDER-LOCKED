/* securitydash.mjs: the security dashboard's data (2026-12-01 23:45 CST). Read-only. Never throws.
   Five layers, router to GPU account, each with a light.

   RAG RULES
     RED    a confirmed exposure: a non-loopback TCP listener, ufw not enabled with incoming DROP, the Kizzy server
            bound to anything but loopback, a ban storm (more than 50 bans in an hour), or a deployed service
            heartbeat (netdefense.json) older than 10 minutes.
     AMBER  not deployed, no data, or a warning (UDP listeners reachable from the LAN, an unreviewed item, a failing
            watcher). A source that cannot be read is AMBER "no data", never an error.
     GREEN  checked and clean.
   Overall light = the worst of the five. Layers:
     1 Router and LAN   2 This computer (host)   3 Kizzy app wall   4 Identity and accounts   5 DNS, edge and GPU
   Things only TJ can confirm are read from data/security-review.json (optional), e.g.
     {"vultrActivityLog":"2026-12-02","vultrKeyRotated":"...","cribIdentified":"...","routerReviewed":"...","opencodePasswordRotated":"..."}
   A value counts when it is a date within the last 30 days. */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DAY = 24 * 3600e3;
const HEARTBEAT_STALE_S = 600;
const BAN_STORM = 50;
const CLOUDFLARE_FILTERING = ['1.1.1.2', '1.1.1.3', '1.0.0.2', '1.0.0.3', '2606:4700:4700::1112', '2606:4700:4700::1113'];
const ORDER = { GREEN: 0, AMBER: 1, RED: 2 };
const worst = (lights) => lights.reduce((a, b) => (ORDER[b] > ORDER[a] ? b : a), 'GREEN');

/* ── small helpers ── */
const safe = (fn, fallback = null) => { try { const v = fn(); return v === undefined ? fallback : v; } catch { return fallback; } };
export function redact(line) {
  return String(line).replace(/\b(nvapi-|hf_|sk-|ghp_|gho_)[A-Za-z0-9_-]{8,}/g, '[hidden]').replace(/\b[A-Za-z0-9_-]{32,}\b/g, '[hidden]');
}
/* "2026-12-01 23:40 CST" or "2026-12-01 23:40:05 CST" (Central, fixed -6) or any ISO time */
export function toMs(text) {
  const s = String(text || '').trim();
  const c = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(CST|CDT)$/.exec(s);
  if (c) return Date.parse(`${c[1]}T${c[2]}:${c[3] || '00'}${c[4] === 'CDT' ? '-05:00' : '-06:00'}`);
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}
const stamp = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(ms).replace(',', '');
const fresh = (value, nowMs) => { const t = toMs(value); return t !== null && nowMs - t <= 30 * DAY; };

/* ── ufw log: UFW BLOCK lines in the last 24 hours ── */
export function parseUfw(text, nowMs) {
  const perHour = Array(24).fill(0); const bySrc = new Map(); const events = [];
  let total = 0;
  for (const line of String(text || '').split('\n')) {
    if (!line.includes('UFW BLOCK')) continue;
    const t = toMs(line.split(' ')[0]);
    if (t === null || nowMs - t > DAY || t > nowMs + 60e3) continue;
    const src = /SRC=(\S+)/.exec(line)?.[1] || '?';
    const dpt = /DPT=(\d+)/.exec(line)?.[1];
    const proto = /PROTO=(\S+)/.exec(line)?.[1] || '?';
    total++; perHour[Math.min(23, Math.floor((nowMs - t) / 3600e3))]++;
    bySrc.set(src, (bySrc.get(src) || 0) + 1);
    events.push({ ms: t, source: 'ufw', text: `blocked ${proto} from ${src}${dpt ? ` to port ${dpt}` : ''}` });
  }
  const top = [...bySrc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([src, count]) => ({ src, count }));
  return { total24h: total, perHour: perHour.reverse(), top, events: events.slice(-60) };
}

/* ── the five layers ── */
export function judge(s, nowMs) {
  const nd = s.netdefense; // { doc, deployed, ageSeconds, layers }
  const exp = s.exposure;
  const reviews = s.reviews || {};
  const fw = s.firewall;
  const ndFresh = nd && nd.deployed && nd.ageSeconds !== null && nd.ageSeconds <= HEARTBEAT_STALE_S;
  const ndStale = nd && nd.deployed && (nd.ageSeconds === null || nd.ageSeconds > HEARTBEAT_STALE_S);
  const layers = [];

  /* 1 Router and LAN */
  {
    let light = 'AMBER'; let reason;
    if (ndStale) { light = 'RED'; reason = 'the network defense heartbeat is more than 10 minutes old'; }
    else if (!nd || !nd.deployed) reason = 'ARP pin and arpwatch not deployed; router settings (WPA3, client isolation) not reviewed';
    else if (!nd.layers.arpPin || !nd.layers.arpwatch) reason = `gateway ARP ${nd.layers.arpPin ? 'pinned' : 'NOT pinned'}, arpwatch ${nd.layers.arpwatch ? 'active' : 'NOT active'}`;
    else if (!reviews.routerReviewed || !fresh(reviews.routerReviewed, nowMs)) reason = 'ARP pinned and watched; router settings (WPA3, client isolation) not reviewed by TJ yet';
    else { light = 'GREEN'; reason = 'ARP pinned and watched; router reviewed'; }
    const crib = (s.ufw?.top || []).find((t) => t.src === '192.168.1.65');
    layers.push({ id: 'router', name: 'Router and LAN', light, reason, detail: { lanBlocked24h: s.ufw ? s.ufw.total24h : null, unidentifiedDevice: crib ? `192.168.1.65 ("Crib") blocked ${crib.count} times in 24 h` : null } });
  }

  /* 2 This computer (host) */
  {
    let light = 'AMBER'; let reason;
    const bans = nd?.crowdsecBans ?? 0;
    if (exp && !exp.ok) { light = 'RED'; reason = exp.failures[0]; }
    else if (ndStale) { light = 'RED'; reason = 'a defense service heartbeat is more than 10 minutes old'; }
    else if (bans > BAN_STORM) { light = 'RED'; reason = `ban storm: ${bans} active bans`; }
    else if (!exp) reason = 'no data: the exposure check could not run';
    else if (!ndFresh) reason = `ufw ${exp.ufw?.enabled ? 'enabled, incoming ' + exp.ufw.defaultInput : 'unknown'}; Suricata and CrowdSec not deployed yet (needs TJ's sudo steps)`;
    else if (!Object.values(nd.layers).every(Boolean)) reason = `layers down: ${Object.entries(nd.layers).filter(([, v]) => !v).map(([k]) => k).join(', ')}`;
    else if (exp.warnings.length) reason = `${exp.warnings.length} UDP listener(s) reachable from the LAN`;
    else { light = 'GREEN'; reason = 'no exposed listener; ufw, ARP, Suricata and CrowdSec active'; }
    layers.push({ id: 'host', name: 'This computer', light, reason, detail: { tcpNonLoopback: exp?.tcpNonLoopback ?? null, udpNonLoopback: exp?.udpNonLoopback ?? [], ufw: exp?.ufw ?? null, services: nd?.layers ?? null } });
  }

  /* 3 Kizzy app wall */
  {
    let light = 'AMBER'; let reason;
    if (s.bindHost && !['127.0.0.1', '::1', 'localhost'].includes(s.bindHost)) { light = 'RED'; reason = `the Kizzy server is bound to ${s.bindHost}, not loopback`; }
    else if (fw && fw.bansLastHour > BAN_STORM) { light = 'RED'; reason = `ban storm: ${fw.bansLastHour} bans in the last hour`; }
    else if (!fw) reason = 'the first wall is not answering (server/firstwall.mjs missing or not loaded)';
    else if (!s.bindHost) reason = 'first wall active; could not read the server bind address';
    else { light = 'GREEN'; reason = `first wall active, server on ${s.bindHost}; ${fw.strikesLastHour} strikes and ${fw.bansLastHour} bans in the last hour`; }
    layers.push({ id: 'app', name: 'Kizzy app wall', light, reason, detail: { bindHost: s.bindHost ?? null, strikesLastHour: fw?.strikesLastHour ?? null, bansLastHour: fw?.bansLastHour ?? null, throttledLastHour: fw?.throttledLastHour ?? null } });
  }

  /* 4 Identity and accounts */
  {
    const failures = (s.vultrWatch || []).filter((l) => /could not read/i.test(l) && (toMs(l.split('\t')[0]) ?? 0) > nowMs - DAY).length;
    const needed = ['vultrActivityLog', 'vultrKeyRotated', 'opencodePasswordRotated'];
    const open = needed.filter((k) => !reviews[k] || !fresh(reviews[k], nowMs));
    let light = 'AMBER'; let reason;
    if (s.vultrWatch === null) reason = 'no data: ~/vultr-watch.log not readable';
    else if (open.length) reason = `not confirmed by TJ: ${open.map((k) => ({ vultrActivityLog: 'Vultr Activity Log reviewed', vultrKeyRotated: 'Vultr API key rotated', opencodePasswordRotated: 'OpenCode password rotated' }[k])).join(', ')}`;
    else if (failures) reason = `the Vultr watcher failed ${failures} time(s) in the last 24 h`;
    else { light = 'GREEN'; reason = 'Vultr watcher running; account and keys reviewed'; }
    layers.push({ id: 'identity', name: 'Identity and accounts', light, reason, detail: { watcherFailures24h: failures, unreviewed: open } });
  }

  /* 5 DNS, edge and GPU */
  {
    const dns = s.dns || [];
    const cf = dns.length > 0 && dns.every((d) => CLOUDFLARE_FILTERING.includes(d));
    let light = 'AMBER'; let reason;
    if (!s.dns) reason = 'no data: resolver settings not readable';
    else if (!cf) reason = `DNS goes to ${dns.join(', ') || 'unknown'}: not Cloudflare filtering (1.1.1.2) yet`;
    else if (!reviews.cloudflareDomain || !fresh(reviews.cloudflareDomain, nowMs)) reason = 'this computer uses Cloudflare filtering DNS; the domain DNSSEC and registrar lock are not confirmed by TJ';
    else { light = 'GREEN'; reason = 'Cloudflare filtering DNS; domain protected'; }
    layers.push({ id: 'edge', name: 'DNS, edge and GPU', light, reason, detail: { resolvers: dns } });
  }
  return layers;
}

/* what only TJ can do */
export function needsTJ(s, nowMs) {
  const r = s.reviews || {}; const out = [];
  const nd = s.netdefense;
  if (!nd || !nd.deployed) out.push('Run the sudo lockdown steps in tools/netdefense/INSTALL.md (ufw, ARP pin, arpwatch, Suricata, CrowdSec).');
  if (!r.vultrActivityLog || !fresh(r.vultrActivityLog, nowMs)) out.push('Review the Vultr Activity Log, API keys and Users in the Vultr panel (who removed the kizzy-vultr SSH key at 22:30 on 12-01?).');
  if (!r.vultrKeyRotated || !fresh(r.vultrKeyRotated, nowMs)) out.push('Replace the Vultr API key (it has full owner rights) with a restricted one, and turn on the API access list.');
  if (!r.opencodePasswordRotated || !fresh(r.opencodePasswordRotated, nowMs)) out.push('Rotate the OpenCode service password (it was printed once on 12-01 at 21:49).');
  if (!r.cribIdentified || !fresh(r.cribIdentified, nowMs)) out.push('Identify "Crib" (192.168.1.65) in the router device list; block it at the router if it is not yours.');
  if (!r.routerReviewed || !fresh(r.routerReviewed, nowMs)) out.push('Router: WPA3 if offered, client isolation, WPS and remote admin off, firmware current.');
  if (!(s.dns || []).every((d) => CLOUDFLARE_FILTERING.includes(d)) || !(s.dns || []).length) out.push('Move this computer\'s DNS to Cloudflare filtering (1.1.1.2) and put the domain on Cloudflare with DNSSEC.');
  return out;
}

/* ── default readers (each may throw; the aggregator catches) ── */
function tailFile(file, bytes) {
  const fd = fs.openSync(file, 'r');
  try { const { size } = fs.fstatSync(fd); const len = Math.min(size, bytes); const buf = Buffer.alloc(len); fs.readSync(fd, buf, 0, len, size - len); return buf.toString('utf8'); }
  finally { fs.closeSync(fd); }
}
export function defaultReaders(root = ROOT) {
  const home = os.homedir();
  return {
    ufwLog: () => tailFile('/var/log/ufw.log', 4 * 1024 * 1024),
    exposure: async () => { const m = await import(path.join(root, 'tools', 'netdefense.mjs')); return m.exposure(); },
    netdefenseDoc: () => JSON.parse(fs.readFileSync(path.join(home, '.local', 'share', 'kizzy', 'netdefense.json'), 'utf8')),
    firewall: async () => { const m = await import(path.join(root, 'server', 'firstwall.mjs')); return m.firstWallStatus(); },
    vultrWatch: () => tailFile(path.join(home, 'vultr-watch.log'), 8192).split('\n').filter(Boolean).slice(-8),
    bindHost: () => /^const HOST = '([^']+)'/m.exec(fs.readFileSync(path.join(root, 'server', 'server.mjs'), 'utf8'))?.[1] ?? null,
    listeners: () => execFileSync('ss', ['-ltnuH'], { encoding: 'utf8', timeout: 5000 }),
    ledger: () => JSON.parse(fs.readFileSync(path.join(root, '.kizzy', 'projects', 'harness-catchup', 'ledger.json'), 'utf8')),
    ledgerOrders: () => fs.readdirSync(path.join(root, '.kizzy', 'projects', 'harness-catchup')).filter((f) => /^WO-\d+\.md$/.test(f)),
    agents: () => fs.readdirSync(path.join(root, '.kizzy', 'agents')).filter((f) => /^kizzy-sec-.*\.md$/.test(f)).map((f) => f.replace(/\.md$/, '')),
    reviews: () => JSON.parse(fs.readFileSync(path.join(root, 'data', 'security-review.json'), 'utf8')),
    dns: () => {
      const t = fs.readFileSync('/run/systemd/resolve/resolv.conf', 'utf8');
      return [...t.matchAll(/^nameserver\s+(\S+)/gm)].map((m) => m[1]);
    },
  };
}

const call = async (reader) => { try { return typeof reader === 'function' ? await reader() : null; } catch { return null; } };

/* ── the aggregate ── */
export function createDashboard({ readers = defaultReaders(), now = Date.now, ttlMs = 5000 } = {}) {
  let cache = null;
  async function build() {
    const nowMs = now();
    const sources = {};
    const get = async (name, reader) => { const v = await call(reader); sources[name] = v === null ? 'no data' : 'ok'; return v; };
    const [ufwText, exposure, ndDoc, firewall, vultrWatch, bindHost, listenText, ledger, orders, agents, reviews, dns] = await Promise.all([
      get('ufw log', readers.ufwLog), get('exposure check', readers.exposure), get('netdefense status', readers.netdefenseDoc), get('first wall', readers.firewall),
      get('vultr watch', readers.vultrWatch), get('server bind', readers.bindHost), get('listeners', readers.listeners), get('ashley ledger', readers.ledger),
      get('work orders', readers.ledgerOrders), get('security agents', readers.agents), get('reviews', readers.reviews), get('dns', readers.dns),
    ]);

    const ufw = ufwText === null ? null : parseUfw(ufwText, nowMs);
    let nd = null;
    if (ndDoc) {
      const svc = ndDoc.services || {};
      const layers = {
        ufw: !!(ndDoc.ufw && ndDoc.ufw.active && ndDoc.ufw.defaultIncoming === 'deny'), arpPin: !!(ndDoc.arpPin && ndDoc.arpPin.permanent), arpwatch: svc.arpwatch === 'active',
        suricata: svc.suricata === 'active', crowdsec: svc.crowdsec === 'active', bouncer: svc['crowdsec-firewall-bouncer'] === 'active',
      };
      nd = { doc: ndDoc, deployed: true, layers, ageSeconds: Number.isFinite(ndDoc.generatedEpoch) ? Math.floor(nowMs / 1000) - ndDoc.generatedEpoch : null, crowdsecBans: Number(ndDoc.crowdsec?.bans) || 0 };
    } else sources['netdefense status'] = 'not deployed';

    const nonLoopback = listenText === null ? null : String(listenText).split('\n').filter((l) => l.trim()).filter((l) => {
      const local = l.trim().split(/\s+/)[4] || '';
      const host = (local.startsWith('[') ? local.slice(1, local.indexOf(']')) : local.slice(0, local.lastIndexOf(':'))).replace(/%.*$/, '');
      return !(/^127\./.test(host) || host === '::1' || /^::ffff:127\./i.test(host));
    }).length;

    const state = { ufw, exposure, netdefense: nd, firewall, vultrWatch: vultrWatch === null ? null : vultrWatch.map(redact), bindHost, reviews: reviews || {}, dns };
    const layers = judge(state, nowMs);
    const overallLight = worst(layers.map((l) => l.light));
    const worstLayer = layers.find((l) => l.light === overallLight);

    /* live events, newest first */
    const events = [];
    for (const e of firewall?.recent || []) { const ms = toMs(e.at); if (ms !== null) events.push({ ms, source: 'firstwall', text: `${e.event}${e.address ? ' ' + e.address : ''}${e.path ? ' ' + e.path : ''}${e.reason ? ' (' + e.reason + ')' : ''}` }); }
    for (const a of ndDoc?.suricata?.recent || []) { const ms = toMs(a.time); if (ms !== null) events.push({ ms, source: 'suricata', text: `${a.signature || a.msg || 'alert'} ${a.src || ''} to ${a.dest || ''}${a.dest_port ? ':' + a.dest_port : ''}`.trim() }); }
    for (const e of ufw?.events || []) events.push(e);
    events.sort((a, b) => b.ms - a.ms);
    const eventRows = events.slice(0, 30).map((e) => ({ at: stamp(e.ms), source: e.source, text: redact(e.text) }));

    const bans = [
      ...(firewall?.bans || []).map((b) => ({ source: 'first wall', address: b.address, reason: `level ${b.level}`, left: `${b.minutesLeft} min` })),
      ...(ndDoc?.crowdsec?.decisions || []).map((d) => ({ source: 'crowdsec', address: String(d.value || d.ip || d.address || d.src || '?'), reason: String(d.scenario || d.reason || d.type || ''), left: String(d.duration || d.until || '') })),
    ].slice(0, 50);

    /* Ashley's work in progress for the security work orders */
    const wip = [];
    if (ledger?.results) {
      for (const [wo, title] of [[1, 'WO-1 first wall and code'], [4, 'WO-4 network defense']]) {
        const items = Object.values(ledger.results).filter((r) => r.wo === wo).map((r) => ({ id: r.id, ok: !!r.ok }));
        if (items.length) wip.push({ wo, title, passing: items.filter((i) => i.ok).length, total: items.length, items: items.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })) });
      }
    }

    return {
      ok: true, at: stamp(nowMs), overall: { light: overallLight, reason: `${worstLayer.name}: ${worstLayer.reason}` },
      layers, events: eventRows, bans,
      ufw: ufw ? { total24h: ufw.total24h, perHour: ufw.perHour, top: ufw.top } : null,
      listeningNonLoopback: nonLoopback,
      vultrWatch: state.vultrWatch, wip, needsTJ: needsTJ(state, nowMs), agents: agents || [], sources,
    };
  }
  return async function dashboard() {
    const t = now();
    if (cache && t - cache.at < ttlMs) return cache.value;
    let value;
    try { value = await build(); }
    catch (e) { value = { ok: false, at: stamp(t), overall: { light: 'AMBER', reason: 'the dashboard could not be built: ' + String(e.message || e).slice(0, 120) }, layers: [], events: [], bans: [], needsTJ: [], sources: {} }; }
    cache = { at: t, value };
    return value;
  };
}

let shared = null;
/* GET /api/security/dashboard */
export const dashboard = () => (shared ||= createDashboard())();
