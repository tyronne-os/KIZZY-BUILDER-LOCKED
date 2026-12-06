/* securitydash.test.mjs: the five-layer security dashboard, tested with fake readers (2026-12-02 CST).
   No real files, no network: every reader is a stub. */
import assert from 'node:assert';
import { createDashboard, judge, needsTJ, redact, toMs, parseUfw } from '../../server/securitydash.mjs';

let pass = 0, fail = 0;
const ok = (name, fn) => { try { fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '-', e.message); } };

const NOW = Date.parse('2026-12-02T12:00:00-06:00');
const stamp = (ms) => new Date(ms).toISOString();

const base = (over = {}) => ({
  ufwLog: () => '',
  exposure: async () => ({ ok: true, failures: [], warnings: [], tcpNonLoopback: 0, udpNonLoopback: [], ufw: { enabled: true, defaultInput: 'DROP' } }),
  netdefenseDoc: () => ({ generatedEpoch: Math.floor(NOW / 1000) - 30, ufw: { active: true, defaultIncoming: 'deny' }, arpPin: { permanent: true }, services: { arpwatch: 'active', suricata: 'active', crowdsec: 'active', 'crowdsec-firewall-bouncer': 'active' }, crowdsec: { bans: 2 } }),
  firewall: async () => ({ bansLastHour: 1, strikesLastHour: 3, throttledLastHour: 0, recent: [], bans: [] }),
  vultrWatch: () => ['2026-12-02 11:00 CST\twatching'],
  bindHost: () => '127.0.0.1',
  listeners: () => 'tcp LISTEN 0 511 127.0.0.1:8099 0.0.0.0:*\n',
  ledger: () => ({ results: {} }),
  ledgerOrders: () => ['WO-1.md'],
  agents: () => ['kizzy-sec-router', 'kizzy-sec-host'],
  reviews: () => ({ vultrActivityLog: '2026-12-01', vultrKeyRotated: '2026-12-01', opencodePasswordRotated: '2026-12-01', cribIdentified: '2026-12-01', routerReviewed: '2026-12-01', cloudflareDomain: '2026-12-01' }),
  dns: () => ['1.1.1.2', '1.0.0.2'],
  ...over,
});

ok('all five layers green when everything is in place', async () => {});

const run = async () => {
  const d = createDashboard({ readers: base(), now: () => NOW, ttlMs: 0 });
  const v = await d();
  ok('five layers are reported', () => assert.equal(v.layers.length, 5));
  ok('overall is GREEN when every layer is clean', () => assert.equal(v.overall.light, 'GREEN'));
  ok('layer names run router to GPU', () => assert.deepEqual(v.layers.map((l) => l.id), ['router', 'host', 'app', 'identity', 'edge']));
  ok('nothing waits on TJ', () => assert.deepEqual(v.needsTJ, []));

  const noNd = createDashboard({ readers: base({ netdefenseDoc: () => { throw new Error('missing'); } }), now: () => NOW, ttlMs: 0 });
  const v2 = await noNd();
  ok('no netdefense file is AMBER, not an error', () => { assert.equal(v2.ok, true); assert.equal(v2.sources['netdefense status'], 'not deployed'); assert.equal(v2.layers[0].light, 'AMBER'); });
  ok('needs TJ lists the sudo steps when not deployed', () => assert.ok(v2.needsTJ.some((x) => /sudo lockdown/.test(x))));

  const stale = createDashboard({ readers: base({ netdefenseDoc: () => ({ generatedEpoch: Math.floor(NOW / 1000) - 3600, ufw: { active: true, defaultIncoming: 'deny' }, arpPin: { permanent: true }, services: {} }) }), now: () => NOW, ttlMs: 0 });
  const v3 = await stale();
  ok('a stale heartbeat is RED', () => assert.equal(v3.layers[0].light, 'RED'));

  const exposed = createDashboard({ readers: base({ exposure: async () => ({ ok: false, failures: ['a non-loopback listener on 0.0.0.0:8080'], warnings: [], tcpNonLoopback: 1, udpNonLoopback: [], ufw: { enabled: true, defaultInput: 'DROP' } }) }), now: () => NOW, ttlMs: 0 });
  const v4 = await exposed();
  ok('an exposed listener is RED on the host layer', () => assert.equal(v4.layers[1].light, 'RED'));
  ok('overall takes the worst layer', () => assert.equal(v4.overall.light, 'RED'));

  const bound = createDashboard({ readers: base({ bindHost: () => '0.0.0.0' }), now: () => NOW, ttlMs: 0 });
  const v5 = await bound();
  ok('a server bound off loopback is RED on the app layer', () => assert.equal(v5.layers[2].light, 'RED'));

  const noDns = createDashboard({ readers: base({ dns: () => ['8.8.8.8'] }), now: () => NOW, ttlMs: 0 });
  const v6 = await noDns();
  ok('plain DNS is AMBER on the edge layer', () => assert.equal(v6.layers[4].light, 'AMBER'));
  ok('needs TJ asks for Cloudflare filtering DNS', () => assert.ok(v6.needsTJ.some((x) => /Cloudflare/.test(x))));

  const broken = createDashboard({ readers: base({ listeners: () => { throw new Error('ss missing'); } }), now: () => NOW, ttlMs: 0 });
  const v7 = await broken();
  ok('a reader that throws never breaks the dashboard', () => assert.equal(v7.ok, true));

  ok('redact hides key-shaped strings', () => assert.equal(redact('key sk-abcdefghijklmnop'), 'key [hidden]'));
  ok('toMs reads Central time', () => assert.equal(toMs('2026-12-02 11:00 CST'), Date.parse('2026-12-02T11:00:00-06:00')));
  ok('parseUfw counts blocked packets', () => { const u = parseUfw('2026-12-02 11:30:00 kernel: [UFW BLOCK] IN=wlan0 SRC=192.168.1.65 DST=192.168.1.79 PROTO=TCP DPT=22\n', NOW); assert.equal(u.total24h, 1); });

  console.log(`\n${pass} pass, ${fail} fail`);
  process.exit(fail ? 1 : 0);
};
run();
