/* WO4.5 (2026-12-01 23:50 CST): the parser summarizes sample Suricata alerts and CrowdSec decisions.
   Uses tools/netdefense/fixtures/eve.json and decisions.json; needs no root and no installed tool. */
import assert from 'node:assert';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseEve, parseDecisions, parseFiles } from '../netdefense.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FX = path.join(ROOT, 'tools', 'netdefense', 'fixtures');
const EVE = path.join(FX, 'eve.json');
const DEC = path.join(FX, 'decisions.json');
const NOW = new Date('2026-12-01T23:45:00-06:00');
let failed = 0;
function check(name, fn) {
  try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}

const r = parseFiles(EVE, DEC, NOW);
check('counts only alert events and skips bad lines', () => assert.equal(r.suricata.total, 4));
check('alerts in the last hour', () => assert.equal(r.suricata.lastHour, 3));
check('top signature and top source', () => {
  assert.equal(r.suricata.bySignature[0].count, 2);
  assert.match(r.suricata.bySignature[0].signature, /Port 445/);
  assert.deepEqual(r.suricata.bySource[0], { src: '192.168.1.65', count: 3 });
});
check('the local rogue DHCP rule is seen', () => assert.ok(r.suricata.recent.some((a) => a.sid === 9000001)));
check('CrowdSec bans counted, captcha left out', () => {
  assert.equal(r.crowdsec.bans, 2);
  assert.deepEqual(r.crowdsec.ips, ['192.168.1.65', '192.168.1.66']);
  assert.equal(r.crowdsec.decisions[0].scenario, 'crowdsecurity/iptables-scan-multi_ports');
});
check('no protected address banned in the sample', () => { assert.deepEqual(r.crowdsec.protectedHit, []); assert.equal(r.ok, true); });
check('flat decision arrays and empty output are accepted', () => {
  assert.equal(parseDecisions('[{"value":"10.0.0.9","type":"ban"}]').bans, 1);
  assert.equal(parseDecisions('null').bans, 0);
  assert.equal(parseDecisions('').bans, 0);
  assert.equal(parseEve('').total, 0);
});
check('CLI prints the same summary as JSON', () => {
  const out = JSON.parse(execFileSync('node', [path.join(ROOT, 'tools', 'netdefense.mjs'), 'parse', EVE, DEC, '--now', NOW.toISOString()], { encoding: 'utf8' }));
  assert.equal(out.suricata.lastHour, 3);
  assert.equal(out.crowdsec.bans, 2);
});

console.log(failed === 0 ? 'netdefense parse: all pass' : `netdefense parse: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
