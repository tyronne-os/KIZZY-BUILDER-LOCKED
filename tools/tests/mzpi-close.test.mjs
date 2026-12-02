/* Ashley's fixed line and the close step: done/WO-n/ with a copy of the code review attached. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { project, stateOf, closeWo, activateRetro, LINE, STATIONS } from '../mzpi.mjs';

const ok = (n, v) => { console.log(v ? 'PASS' : 'FAIL', n); if (!v) process.exitCode = 1; };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mzpi-close-'));
const dir = path.join(root, '.kizzy', 'projects', 'demo');
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(path.join(root, 'work'));
const w = (f, t) => fs.writeFileSync(path.join(dir, f), t);
w('MASTER.md', '---\nworkdir: work\n---\n# Demo\n\n## Master Index\n| ID | Deliverable | Work order |\n|---|---|---|\n| M1 | one | WO-1 |\n');
w('WO-1.md', '---\nwo: 1\n---\n# WO-1 Part one\n\n## Index\n| ID | Deliverable | Serves | Role | Check |\n|---|---|---|---|---|\n| WO1.1 | file a exists | M1 | build | `test -f a` |\n| WO1.2 | a is not empty | M1 | test | `test -s a` |\n');
const P = () => project('demo', root);

ok('the line is fixed in code, in TJ\'s order', JSON.stringify(LINE) === JSON.stringify(['spec', 'build', 'review', 'test', 'security', 'perf', 'shipped']));
ok('the line cannot be edited at run time', Object.isFrozen(LINE) && STATIONS === LINE);
ok('the code review sits right after build and before test', LINE.indexOf('review') === LINE.indexOf('build') + 1 && LINE.indexOf('review') < LINE.indexOf('test'));

ok('close refuses while a check fails', throws(() => closeWo(P(), 1), /not done: WO1\.1, WO1\.2 failing/));
fs.writeFileSync(path.join(root, 'work', 'a'), 'x');
ok('close refuses with no code review, and names the order', throws(() => closeWo(P(), 1), /No code review attached.*spec > build > review > test/));
ok('an unactivated section stays at spec even when its checks pass', stateOf(P())[0].station === 'spec');
activateRetro(P());
ok('state shows the section waiting at review', stateOf(P())[0].station === 'review');

const inbox = path.join(dir, 'inbox'); fs.mkdirSync(inbox);
const reviewText = '# Review of WO-1\nRead every changed file. No faults.\n';
fs.writeFileSync(path.join(inbox, 'WO-1.review.deepseek.1796190000000.md'), reviewText);
fs.writeFileSync(path.join(inbox, 'WO-1.build.deepseek.1796180000000.md'), 'build reply, not a review');
const r = closeWo(P(), 1);
const done = path.join(dir, 'done', 'WO-1');
ok('close writes ASHLEY.md, STATE.json, checks and review', ['ASHLEY.md', 'STATE.json', 'checks/WO1.1.txt', 'checks/WO1.2.txt', 'review/WO-1.review.deepseek.1796190000000.md'].every((f) => fs.existsSync(path.join(done, f))));
ok('the attached review is an exact copy', fs.readFileSync(path.join(done, 'review', 'WO-1.review.deepseek.1796190000000.md'), 'utf8') === reviewText);
ok('a build reply is never attached as a review', !fs.existsSync(path.join(done, 'review', 'WO-1.build.deepseek.1796180000000.md')));
ok('STATE.json lists every station in order', JSON.parse(fs.readFileSync(path.join(done, 'STATE.json'), 'utf8')).line.map((x) => x.station).join() === LINE.join());
ok('the review station records the attached review', /code review attached: WO-1\.review\.deepseek/.test(r.state.line[2].evidence));
ok('the ledger records the close', JSON.parse(fs.readFileSync(path.join(dir, 'ledger.json'), 'utf8')).closed['1'].review.length === 1);
ok('state now shows it closed', stateOf(P())[0].closed && stateOf(P())[0].station === 'shipped');
