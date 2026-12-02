/* WO4.6 (2026-12-01 23:55 CST): GET /api/netdefense/status answers deployed false when nothing is installed
   and the numbers when it is. Tests the handler the server imports, with fixture files; the Kizzy server is
   not restarted or called. Also checks the route is wired into server/server.mjs and reads only the status file. */
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statusResponse, STATUS_FILE } from '../netdefense.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = path.join(ROOT, 'tools', 'netdefense', 'fixtures', 'netdefense.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kizzy-netdefense-'));
let failed = 0;
function check(name, fn) {
  try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}

check('status file path is ~/.local/share/kizzy/netdefense.json', () => {
  assert.equal(STATUS_FILE, path.join(os.homedir(), '.local', 'share', 'kizzy', 'netdefense.json'));
});
check('absent file answers deployed false', () => {
  const out = statusResponse(path.join(tmp, 'missing.json'));
  assert.equal(out.status, 200);
  assert.deepEqual(out.body, { ok: true, deployed: false });
});
check('a broken file answers deployed false, not a crash', () => {
  const f = path.join(tmp, 'bad.json');
  fs.writeFileSync(f, '{not json');
  const out = statusResponse(f);
  assert.equal(out.body.deployed, false);
  assert.equal(out.body.ok, false);
});
check('fixture answers deployed true with the numbers', () => {
  const out = statusResponse(FIXTURE, 1796190030);
  assert.equal(out.status, 200);
  assert.equal(out.body.deployed, true);
  assert.equal(out.body.stale, false);
  assert.equal(out.body.suricata.alertsLastHour, 3);
  assert.equal(out.body.crowdsec.bans, 2);
  assert.equal(out.body.crowdsec.decisions[0].value, '192.168.1.65');
  assert.equal(out.body.layers.arpPin, true);
  assert.equal(out.body.ufw.logging, 'on (medium)');
  assert.match(out.body.generated, /CST$/);
});
check('one inactive layer means NOT deployed', () => {
  const doc = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
  doc.services['crowdsec-firewall-bouncer'] = 'inactive';
  const f = path.join(tmp, 'partial.json');
  fs.writeFileSync(f, JSON.stringify(doc));
  const out = statusResponse(f, 1796190030);
  assert.equal(out.body.deployed, false);
  assert.equal(out.body.layers.bouncer, false);
});
check('an old file is marked stale', () => {
  assert.equal(statusResponse(FIXTURE, 1796190000 + 3600).body.stale, true);
});
check('server.mjs wires GET /api/netdefense/status to this handler', () => {
  const src = fs.readFileSync(path.join(ROOT, 'server', 'server.mjs'), 'utf8');
  assert.match(src, /import \{ statusResponse as netdefenseStatus \} from '\.\.\/tools\/netdefense\.mjs';/);
  assert.match(src, /req\.method === 'GET' && p === '\/api\/netdefense\/status'\) \{\n\s+const out = netdefenseStatus\(\);/);
});
check('the handler runs no command and writes nothing', () => {
  const src = fs.readFileSync(path.join(ROOT, 'tools', 'netdefense.mjs'), 'utf8');
  const fn = src.slice(src.indexOf('export function statusResponse'), src.indexOf('/* ── CLI'));
  assert.doesNotMatch(fn, /exec|spawn|writeFile|appendFile|unlink|rm\(/);
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed === 0 ? 'netdefense route: all pass' : `netdefense route: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
