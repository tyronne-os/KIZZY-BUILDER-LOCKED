/* WO4.3 (2026-12-01 23:40 CST): the CrowdSec allowlist holds the router, loopback and this computer;
   no netdefense script runs sudo itself; nothing adds a block for a protected address; CrowdSec stays local only;
   the Suricata diff stays in detection mode and is a well-formed patch. Reads files only. */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exposureFrom, parseDecisions, NEVER_BLOCK } from '../netdefense.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ND = path.join(ROOT, 'tools', 'netdefense');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let failed = 0;
function check(name, fn) {
  try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}

const wl = read('tools/netdefense/whitelist.yaml');
const wlIps = [...wl.matchAll(/^\s*-\s*"([^"]+)"\s*$/gm)].map((m) => m[1]);
check('allowlist names kizzy/whitelists with an ip list', () => {
  assert.match(wl, /^name: kizzy\/whitelists$/m);
  assert.match(wl, /^whitelist:\n\s+reason: .+\n\s+ip:$/m);
});
for (const ip of ['127.0.0.1', '192.168.1.254', '192.168.1.79']) {
  check(`allowlist holds ${ip}`, () => assert.ok(wlIps.includes(ip), `missing ${ip}`));
}
check('allowlist holds only own addresses (no LAN range that would also cover Crib 192.168.1.65)', () => {
  for (const ip of wlIps) assert.ok(NEVER_BLOCK.includes(ip), `unexpected ${ip}`);
});

const scripts = fs.readdirSync(ND).filter((f) => f.endsWith('.sh')).map((f) => `tools/netdefense/${f}`);
scripts.push('tools/netdefense.mjs', 'tools/tests/netdefense-dryrun.test.sh');
const code = (text) => text.split('\n').filter((l) => !/^\s*(#|\/\/|\*|\/\*)/.test(l)).join('\n');
check('scripts exist: inspect, apply-baseline, rollback, export-status', () => {
  for (const f of ['inspect.sh', 'apply-baseline.sh', 'rollback.sh', 'export-status.sh']) assert.ok(fs.existsSync(path.join(ND, f)), f);
});
for (const f of scripts) {
  check(`${f} never runs sudo, su, pkexec or doas`, () => {
    assert.doesNotMatch(code(read(f)), /\b(sudo|pkexec|doas)\b|\bsu\s+-/);
  });
  if (f.includes('/tests/')) continue; // the test greps for these words; it runs none of them
  check(`${f} adds no deny or block rule`, () => {
    assert.doesNotMatch(code(read(f)), /ufw\s+(deny|reject|insert)|nft\s+add\s+(rule|element)|iptables\s+-[IA]|cscli\s+decisions\s+add/);
  });
}
check('apply-baseline refuses without root and has --dry-run', () => {
  const s = read('tools/netdefense/apply-baseline.sh');
  assert.match(s, /--dry-run\) DRY=1/);
  assert.match(s, /id -u\)" -ne 0/);
  assert.match(s, /Refusing/);
});
check('apply-baseline pins only after the MAC is confirmed', () => {
  assert.match(read('tools/netdefense/apply-baseline.sh'), /--pin-confirmed/);
});

const install = read('tools/netdefense/INSTALL.md');
check('INSTALL never registers or enrolls CrowdSec with an outside service', () => {
  for (const line of install.split('\n')) {
    if (/capi register|console enroll/i.test(line)) assert.match(line, /\b(not|never|NOT|NEVER)\b/, `line runs it: ${line}`);
  }
  assert.match(install, /online_client/);
});
check('INSTALL copies the allowlist before CrowdSec starts blocking', () => {
  const wlAt = install.indexOf('kizzy-whitelist.yaml');
  const bouncerAt = install.indexOf('systemctl enable --now crowdsec-firewall-bouncer');
  assert.ok(wlAt > 0 && bouncerAt > wlAt, 'allowlist copy must come before the bouncer starts');
});
check('INSTALL marks every step for TJ and has a rollback for every step', () => {
  const steps = install.split(/^## Step /m).slice(1);
  assert.ok(steps.length >= 10, `only ${steps.length} steps`);
  for (const s of steps) {
    const head = s.split('\n')[0];
    assert.match(s, /\[TJ|\[no root/, `step ${head} not marked`);
    assert.match(s, /Rollback/i, `step ${head} has no rollback`);
  }
});

const diff = read('tools/netdefense/suricata.yaml.diff');
check('Suricata diff: HOME_NET is this computer, interface wlo1, profile low, local.rules, detection only', () => {
  assert.match(diff, /^\+\s+HOME_NET: "\[192\.168\.1\.79\/32\]"$/m);
  assert.match(diff, /^\+\s+- interface: wlo1$/m);
  assert.match(diff, /^\+\s+profile: low$/m);
  assert.match(diff, /^\+max-pending-packets: 1024$/m);
  assert.match(diff, /^\+\s+- local\.rules$/m);
  assert.doesNotMatch(diff, /^\+.*(nfq|copy-mode: ips|ips)/im);
});
check('Suricata diff hunks are well formed', () => {
  const lines = diff.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^@@ -\d+,(\d+) \+\d+,(\d+) @@/);
    if (!m) continue;
    let old = 0, neu = 0, j = i + 1;
    while (j < lines.length && !lines[j].startsWith('@@') && lines[j] !== '') {
      const c = lines[j][0];
      if (c === ' ') { old++; neu++; } else if (c === '-') old++; else if (c === '+') neu++;
      j++;
    }
    assert.equal(old, Number(m[1]), `hunk at line ${i + 1} old count`);
    assert.equal(neu, Number(m[2]), `hunk at line ${i + 1} new count`);
  }
});

check('a CrowdSec ban on the router or this computer is flagged', () => {
  const r = parseDecisions(JSON.stringify([{ decisions: [{ value: '192.168.1.254', type: 'ban' }, { value: '192.168.1.65', type: 'ban' }] }]));
  assert.deepEqual(r.protectedHit, ['192.168.1.254']);
});
check('exposure fails on a LAN TCP listener and passes loopback only', () => {
  const ok = exposureFrom({ tcp: 'LISTEN 0 511 127.0.0.1:8099 0.0.0.0:*\nLISTEN 0 4096 [::1]:631 [::]:*\nLISTEN 0 4096 127.0.0.53%lo:53 0.0.0.0:*', udp: '', ufwConf: 'ENABLED=yes', ufwDefault: 'DEFAULT_INPUT_POLICY="DROP"' });
  assert.equal(ok.ok, true);
  const bad = exposureFrom({ tcp: 'LISTEN 0 511 0.0.0.0:8099 0.0.0.0:*', udp: 'UNCONN 0 0 0.0.0.0:5353 0.0.0.0:*', ufwConf: 'ENABLED=no', ufwDefault: 'DEFAULT_INPUT_POLICY="ACCEPT"' });
  assert.equal(bad.ok, false);
  assert.equal(bad.failures.length, 3);
  assert.equal(bad.warnings.length, 1);
});

console.log(failed === 0 ? 'netdefense safety: all pass' : `netdefense safety: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
