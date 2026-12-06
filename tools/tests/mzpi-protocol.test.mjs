/* Ashley's protocol: spec gate, activate, ETAs, clock, new, dispatch --phase spec. No network, no model. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { project, lint, check, stateOf, activate, activateRetro, setEta, planStatus, clock, newProject, dispatch, brief, replyName, closeWo, ETA_MIN, LINE } from '../mzpi.mjs';

const ok = (n, v) => { console.log(v ? 'PASS' : 'FAIL', n); if (!v) process.exitCode = 1; };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mzpi-proto-'));
const dir = path.join(root, '.kizzy', 'projects', 'proto');
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(path.join(root, 'work'));
fs.mkdirSync(path.join(root, '.kizzy', 'mzpi', 'roles'), { recursive: true });
fs.writeFileSync(path.join(root, '.kizzy', 'mzpi', 'roles', 'review.md'), 'You are the Code Review Agent.\n');
const w = (f, t) => fs.writeFileSync(path.join(dir, f), t);
const wo = (n, agent, rows) => `---\nwo: ${n}\n${agent ? `agent: ${agent}\n` : ''}---\n# WO-${n} Part ${n}\n\n## Index\n| ID | Deliverable | Serves | Role | Check |\n|---|---|---|---|---|\n${rows}\n`;
w('MASTER.md', '---\nworkdir: work\n---\n# Proto\n\n## Master Index\n| ID | Deliverable | Work order |\n|---|---|---|\n| M1 | one | WO-1 |\n| M2 | two | WO-2 |\n');
/* index order is shuffled on purpose: activate must follow LINE order */
w('WO-1.md', wo(1, 'kizzy-test-agent', [
  '| WO1.1 | security audit holds | M1 | security | `true` |',
  '| WO1.2 | perf is inside budget | M1 | perf | `true` |',
  '| WO1.3 | file a exists | M1 | build | `test -f a` |',
  '| WO1.4 | review item | M1 | review | `true` |',
  '| WO1.5 | file a is not empty | M1 | test | `test -s a` |'].join('\n')));
w('WO-2.md', wo(2, '', '| WO2.1 | file b exists | M2 | build | `test -f b` |'));
const P = () => project('proto', root);
const NOW = 1796200000000;
const MIN = 60000;
const ledgerNow = () => JSON.parse(fs.readFileSync(path.join(dir, 'ledger.json'), 'utf8'));

ok('the ETA defaults are the hard-coded ones', JSON.stringify(ETA_MIN) === JSON.stringify({ spec: 10, build: 30, review: 10, test: 15, security: 20, perf: 15 }) && Object.isFrozen(ETA_MIN));

/* not activated => spec, even when every check passes */
fs.writeFileSync(path.join(root, 'work', 'a'), 'x');
fs.writeFileSync(path.join(root, 'work', 'b'), 'x');
const rows = check(P(), {});
ok('every check passes', rows.every((r) => r.ok));
ok('not activated: station is spec no matter what passes', stateOf(P()).every((r) => r.station === 'spec' && r.activated === false));

/* activation needs a spec review */
ok('activate refuses without a spec review and says how to get one', throws(() => activate(P(), 1, { now: NOW }), /No spec review for WO-1.*--phase spec/));
const inbox = path.join(dir, 'inbox'); fs.mkdirSync(inbox);
fs.writeFileSync(path.join(inbox, 'WO-1.review.deepseek.1796100000000.md'), 'a code review, not a spec review');
ok('a code review reply does not count as a spec review', throws(() => activate(P(), 1, { now: NOW }), /No spec review/));
fs.writeFileSync(path.join(inbox, 'WO-1.spec-review.deepseek.1796150000000.md'), 'VERDICT: APPROVED');

/* activation needs a clean spec */
w('WO-1.md', wo(1, 'kizzy-test-agent', '| WO1.1 | docs etc | M1 | security | `true` |'));
ok('activate refuses an unclean spec', throws(() => activate(P(), 1, { now: NOW }), /spec is not clean[\s\S]*etc/));
w('WO-1.md', wo(1, 'kizzy-test-agent', [
  '| WO1.1 | security audit holds | M1 | security | `true` |', '| WO1.2 | perf is inside budget | M1 | perf | `true` |',
  '| WO1.3 | file a exists | M1 | build | `test -f a` |', '| WO1.4 | review item | M1 | review | `true` |', '| WO1.5 | file a is not empty | M1 | test | `test -s a` |'].join('\n')));

/* activation: baseline, ETAs in LINE order, due times, plan in the ledger */
fs.rmSync(path.join(root, 'work', 'a'));
const resultsBefore = JSON.stringify(ledgerNow().results);
const r = activate(P(), 1, { now: NOW });
const items = r.plan.items;
ok('plan items follow LINE order, not index order', items.map((i) => i.role).join() === 'build,review,test,security,perf');
ok('every item has its role default ETA', items.map((i) => i.eta_min).join() === '30,10,15,20,15');
ok('due times are cumulative from activation', items.map((i) => (i.due_ms - NOW) / MIN).join() === '30,40,55,75,90');
ok('the work order is due when its last item is', r.plan.due_ms === NOW + 90 * MIN && r.plan.due === items.at(-1).due);
ok('the plan names the spec review it was activated on', r.plan.spec_review === 'WO-1.spec-review.deepseek.1796150000000.md');
const led = ledgerNow();
ok('the plan is in the ledger', led.plan['1'].items.length === 5);
ok('the baseline is recorded, and never as results', led.baseline['1'].rows.length === 5 && JSON.stringify(led.results) === resultsBefore);
ok('a check that already passes is flagged (cannot fail)', r.warnings.length === 3 && /WO1\.1 passes before any code/.test(r.warnings[0]));
ok('activated section leaves the spec station', stateOf(P())[0].activated && stateOf(P())[0].station !== 'spec');
check(P(), { only: 1 }); // with file a gone: WO1.3 and WO1.5 fail, the rest pass

/* ETA override recomputes everything after it */
const e = setEta(P(), 'WO1.3', 60, { now: NOW });
ok('eta override changes the item and everything after it', e.plan.items.map((i) => (i.due_ms - NOW) / MIN).join() === '60,70,85,105,120');
ok('eta override is marked as set by hand', e.plan.items[0].override === true);
ok('eta refuses nonsense minutes', throws(() => setEta(P(), 'WO1.3', 0), /whole number/) && throws(() => setEta(P(), 'WO1.3', 'soon'), /whole number/));
ok('eta refuses an item with no plan', throws(() => setEta(P(), 'WO2.1', 10), /not in an activated plan/));
ok('planStatus shows the new due times', planStatus(P(), { now: NOW }).plan['1'].items[4].due === e.plan.items[4].due);

/* the clock: late items, written once, never blocks */
const out = [];
const c1 = clock(P(), { now: NOW + 70 * MIN, say: (s) => out.push(s) });
ok('clock lists the work order and what is left', out.some((l) => /WO-1 .*due/.test(l)) && out.some((l) => /WO1\.3\s+build.*OVERDUE by 10 min/.test(l)));
ok('clock marks only items past due as overdue', c1.view.overdue.join() === 'WO1.3');
ok('clock reports a work order not yet activated', out.some((l) => /WO-2 .*not activated/.test(l)));
const overdueFile = path.join(dir, 'OVERDUE.md');
ok('OVERDUE.md has one line for the late item, with date, role and agent', /\| WO1\.3 \| 10 min late \| role build \| agent kizzy-test-agent/.test(fs.readFileSync(overdueFile, 'utf8')));
clock(P(), { now: NOW + 80 * MIN });
ok('an item is written to OVERDUE.md only once', (fs.readFileSync(overdueFile, 'utf8').match(/\| WO1\.3 \|/g) || []).length === 1);
clock(P(), { now: NOW + 200 * MIN });
const lines = fs.readFileSync(overdueFile, 'utf8').split('\n').filter((l) => l.startsWith('- '));
ok('items that go late later get their own single line (passing items never)', lines.length === 2 && /\| WO1\.5 \|/.test(lines[1]) && ledgerNow().events.filter((x) => /^OVERDUE WO1\.3/.test(x.what)).length === 1);
ok('a passing item is never overdue', planStatus(P(), { now: NOW + 500 * MIN }).plan['1'].items.filter((i) => i.ok).every((i) => i.overdue_min === null));
ok('clock never throws and writes nothing with enforce off', (() => { const before = fs.readFileSync(overdueFile, 'utf8'); clock(P(), { now: NOW + 900 * MIN, enforce: false }); return fs.readFileSync(overdueFile, 'utf8') === before; })());

/* retroactive activation */
fs.writeFileSync(path.join(root, 'work', 'b'), 'x');
const done = activateRetro(P(), { now: NOW + 300 * MIN });
ok('retro activates only work orders with no plan', done.join() === '2');
const plan2 = ledgerNow().plan['2'];
ok('retro plan is marked retroactive with no spec review', plan2.retroactive === true && plan2.spec_review === 'retroactive, none existed');
ok('retro: work that already passes costs no time', plan2.items[0].eta_min === 0);
ok('retro does not erase today\'s work: the section is not stuck at spec', stateOf(P())[1].activated && stateOf(P())[1].retroactive && stateOf(P())[1].station !== 'spec');
ok('retro again does nothing', activateRetro(P(), { now: NOW }).length === 0);

/* closing still needs the code review, regardless of the gate */
ok('close still refuses with no code review for an activated section', throws(() => closeWo(P(), 2), /No code review attached/));

/* dispatch --phase spec */
ok('replyName: spec review files are named WO-<n>.spec-review.<agent>.<ts>.md', replyName(3, 'review', 'spec', 'deepseek', 123) === 'WO-3.spec-review.deepseek.123.md');
ok('replyName: other phases keep the role', replyName(3, 'build', undefined, 'deepseek', 123) === 'WO-3.build.deepseek.123.md');
const sent = await dispatch(P(), 1, { role: 'review', phase: 'spec', to: 'deepseek', say: () => {} });
ok('dispatch --phase spec writes the spec-review brief', path.basename(sent.out) === 'WO-1.spec-review.deepseek.md' && fs.existsSync(sent.out));
ok('the brief tells the reviewer to review the SPEC and its checks before any code', /SPEC REVIEW[\s\S]*before any code[\s\S]*Can the check fail/.test(fs.readFileSync(sent.out, 'utf8')));
ok('an ordinary review brief does not carry the spec phase', !/SPEC REVIEW/.test(brief(P(), 1, 'review')));
let refused = false; try { await dispatch(P(), 1, { role: 'build', phase: 'spec', say: () => {} }); } catch (err) { refused = /review role/.test(err.message); }
ok('--phase spec is refused for any role but review', refused);

/* mzpi new */
const made = newProject('fresh', root);
const fp = project('fresh', root);
ok('new scaffolds MASTER, three work orders, RACI and the protocol', ['MASTER.md', 'WO-1.md', 'WO-2.md', 'WO-3.md', 'RACI.md', 'PROTOCOL.md'].every((f) => fs.existsSync(path.join(made, f))));
ok('the scaffold lints clean', lint(fp).length === 0);
ok('WO-3 of the scaffold is the Security Agent with a security item', /Security Agent/.test(fp.orders[2].text) && fp.orders[2].index.some((i) => i.role === 'security'));
ok('the scaffold RACI names TJ accountable for every work order', fs.readFileSync(path.join(made, 'RACI.md'), 'utf8').split('\n').filter((l) => /^\| WO-\d/.test(l)).every((l) => l.split('|')[3].trim() === 'TJ'));
ok('the scaffold protocol is the real protocol', /^# Project protocol/.test(fs.readFileSync(path.join(made, 'PROTOCOL.md'), 'utf8')));
ok('the scaffold stub checks fail until replaced', check(fp, {}).every((x) => !x.ok));
ok('a fresh project is at the spec station', stateOf(fp).every((s) => s.station === 'spec'));
ok('new never overwrites a project', throws(() => newProject('fresh', root), /already exists/));
ok('new rejects bad names', throws(() => newProject('Bad Name', root), /lower-case/));
ok('LINE is untouched', JSON.stringify(LINE) === JSON.stringify(['spec', 'build', 'review', 'test', 'security', 'perf', 'shipped']));
