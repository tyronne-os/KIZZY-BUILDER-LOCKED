#!/usr/bin/env node
/* Kizzy network defense checks (WO-4, written 2026-12-01 23:35 CST). Runs without root and changes nothing.
     node tools/netdefense.mjs exposure                         exit 1 on any non-loopback TCP listener, or ufw not
                                                                enabled with DEFAULT_INPUT_POLICY DROP; UDP listeners
                                                                reachable from the LAN are warnings
     node tools/netdefense.mjs parse <eve.json> <decisions.json> [--now <ISO time>]
                                                                Suricata alerts and CrowdSec decisions as JSON
   The server imports statusResponse() for GET /api/netdefense/status. That route only reads
   ~/.local/share/kizzy/netdefense.json (written by the root timer, tools/netdefense/export-status.sh). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const NEVER_BLOCK = ['127.0.0.1', '::1', '192.168.1.254', '192.168.1.79'];
export const STATUS_FILE = path.join(os.homedir(), '.local', 'share', 'kizzy', 'netdefense.json');
const STALE_SECONDS = 300;

/* ── exposure ─────────────────────────────────────────────────────────── */

/* "127.0.0.53%lo:53" -> "127.0.0.53", "[::1]:631" -> "::1", "*:22" -> "*" */
export function hostOf(local) {
  const s = String(local || '').trim();
  let host = s.startsWith('[') ? s.slice(1, s.indexOf(']')) : s.slice(0, s.lastIndexOf(':'));
  return host.replace(/%.*$/, '');
}
export function isLoopback(host) {
  return /^127\./.test(host) || host === '::1' || host === 'localhost' || /^::ffff:127\./i.test(host);
}
/* ss -ltnH / -lunH lines: State Recv-Q Send-Q Local Peer [Process] */
export function listeners(ssText) {
  return String(ssText || '').split('\n').map((l) => l.trim().split(/\s+/)).filter((f) => f.length >= 5)
    .map((f) => ({ local: f[3], host: hostOf(f[3]) }));
}
function confValue(text, key) {
  const m = String(text || '').match(new RegExp(`^${key}=(.*)$`, 'm'));
  return m ? m[1].trim().replace(/^"|"$/g, '') : null;
}
export function exposureFrom({ tcp, udp, ufwConf, ufwDefault }) {
  const failures = [];
  const warnings = [];
  const tcpOpen = listeners(tcp).filter((l) => !isLoopback(l.host));
  for (const l of tcpOpen) failures.push(`TCP listener reachable from the network: ${l.local}`);
  const enabled = confValue(ufwConf, 'ENABLED');
  const policy = confValue(ufwDefault, 'DEFAULT_INPUT_POLICY');
  if (enabled !== 'yes') failures.push(`ufw not enabled (ENABLED=${enabled ?? 'unreadable'})`);
  if (policy !== 'DROP') failures.push(`ufw default incoming is not DROP (DEFAULT_INPUT_POLICY=${policy ?? 'unreadable'})`);
  const udpOpen = [...new Set(listeners(udp).filter((l) => !isLoopback(l.host)).map((l) => l.local))];
  for (const u of udpOpen) warnings.push(`UDP listener reachable from the LAN: ${u}`);
  return {
    ok: failures.length === 0,
    tcpNonLoopback: tcpOpen.length,
    ufw: { enabled: enabled === 'yes', defaultInput: policy },
    udpNonLoopback: udpOpen,
    failures,
    warnings,
  };
}
function readOr(file) { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } }
function ss(flags) { try { return execFileSync('ss', [flags], { encoding: 'utf8', timeout: 10000 }); } catch { return ''; } }
export function exposure() {
  return exposureFrom({ tcp: ss('-ltnH'), udp: ss('-lunH'), ufwConf: readOr('/etc/ufw/ufw.conf'), ufwDefault: readOr('/etc/default/ufw') });
}

/* ── parse ────────────────────────────────────────────────────────────── */

export function parseEve(text, now = new Date()) {
  const alerts = [];
  for (const line of String(text || '').split('\n')) {
    if (!line.trim()) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.event_type !== 'alert' || !e.alert) continue;
    alerts.push({ time: e.timestamp, src: e.src_ip, dest: e.dest_ip, dest_port: e.dest_port, proto: e.proto,
      sid: e.alert.signature_id, signature: e.alert.signature, severity: e.alert.severity });
  }
  const hourAgo = now.getTime() - 3600 * 1000;
  const count = (key) => Object.entries(alerts.reduce((m, a) => ((m[a[key]] = (m[a[key]] || 0) + 1), m), {}))
    .sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ [key]: key === 'sid' ? Number(k) : k, count: n }));
  return {
    total: alerts.length,
    lastHour: alerts.filter((a) => Date.parse(a.time) >= hourAgo && Date.parse(a.time) <= now.getTime()).length,
    bySignature: count('signature'),
    bySource: count('src'),
    recent: alerts.slice(-20),
  };
}
/* cscli decisions list -o json: an array of alerts, each with decisions[]; also accepts a flat decisions array. */
export function parseDecisions(text) {
  let raw;
  try { raw = JSON.parse(String(text || '').trim() || '[]') || []; } catch { raw = []; }
  if (!Array.isArray(raw)) raw = [raw];
  const decisions = [];
  for (const item of raw) {
    const list = item && Array.isArray(item.decisions) ? item.decisions : [item];
    for (const d of list) {
      if (!d || typeof d !== 'object' || !d.value) continue;
      decisions.push({ value: d.value, type: d.type || 'ban', scenario: d.scenario || item.scenario || '', duration: d.duration || '', origin: d.origin || '' });
    }
  }
  const bans = decisions.filter((d) => d.type === 'ban');
  const protectedHit = bans.filter((d) => NEVER_BLOCK.includes(d.value)).map((d) => d.value);
  return { bans: bans.length, ips: [...new Set(bans.map((d) => d.value))], decisions: bans.slice(0, 50), protectedHit };
}
export function parseFiles(evePath, decisionsPath, now = new Date()) {
  const suricata = parseEve(readOr(evePath), now);
  const crowdsec = parseDecisions(readOr(decisionsPath));
  return { suricata, crowdsec, ok: crowdsec.protectedHit.length === 0 };
}

/* ── status route ─────────────────────────────────────────────────────── */

function layersFrom(doc) {
  const svc = doc.services || {};
  return {
    ufw: !!(doc.ufw && doc.ufw.active && doc.ufw.defaultIncoming === 'deny'),
    arpPin: !!(doc.arpPin && doc.arpPin.permanent),
    arpwatch: svc.arpwatch === 'active',
    suricata: svc.suricata === 'active',
    crowdsec: svc.crowdsec === 'active',
    bouncer: svc['crowdsec-firewall-bouncer'] === 'active',
  };
}
/* GET /api/netdefense/status. Reads one file; never runs a command, never writes. */
export function statusResponse(file = STATUS_FILE, nowEpoch = Math.floor(Date.now() / 1000)) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return { status: 200, body: { ok: true, deployed: false } }; }
  let doc;
  try { doc = JSON.parse(text); } catch { return { status: 200, body: { ok: false, deployed: false, error: 'status file is not valid JSON' } }; }
  const layers = layersFrom(doc);
  const age = Number.isFinite(doc.generatedEpoch) ? nowEpoch - doc.generatedEpoch : null;
  return {
    status: 200,
    body: {
      ok: true,
      deployed: Object.values(layers).every(Boolean),
      generated: String(doc.generated || ''),
      stale: age === null || age > STALE_SECONDS,
      layers,
      ufw: { logging: String(doc.ufw?.logging || 'unknown') },
      suricata: { alertsLastHour: Number(doc.suricata?.alertsLastHour) || 0, recent: (doc.suricata?.recent || []).slice(-20) },
      crowdsec: { bans: Number(doc.crowdsec?.bans) || 0, decisions: (doc.crowdsec?.decisions || []).slice(0, 50) },
      arpwatch: (doc.arpwatch || []).slice(-20).map(String),
    },
  };
}

/* ── CLI ──────────────────────────────────────────────────────────────── */

function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'exposure') {
    const r = exposure();
    for (const f of r.failures) console.log(`FAIL  ${f}`);
    for (const w of r.warnings) console.log(`WARN  ${w}`);
    console.log(r.ok
      ? `PASS  no non-loopback TCP listener; ufw enabled, default incoming ${r.ufw.defaultInput}`
      : `exposure check failed: ${r.failures.length} problem(s)`);
    return r.ok ? 0 : 1;
  }
  if (cmd === 'parse') {
    const files = rest.filter((a, i) => !a.startsWith('--') && rest[i - 1] !== '--now');
    const nowIdx = rest.indexOf('--now');
    const now = nowIdx >= 0 ? new Date(rest[nowIdx + 1]) : new Date();
    if (files.length !== 2 || Number.isNaN(now.getTime())) {
      console.error('usage: node tools/netdefense.mjs parse <eve.json> <decisions.json> [--now <ISO time>]');
      return 2;
    }
    const r = parseFiles(files[0], files[1], now);
    console.log(JSON.stringify(r, null, 1));
    return r.ok ? 0 : 1;
  }
  console.error('usage: node tools/netdefense.mjs exposure | parse <eve.json> <decisions.json> [--now <ISO time>]');
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
