import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { project, lint, seal, tampered, check, board, proof, strike, pardon, roster, hire, lockRoles, roleText, brief, nextMoves, parseIndex, foreman, sha256, central, teach, doc, ROLES } from '../mzpi.mjs';

const ok = (n, v) => { console.log(v ? 'PASS' : 'FAIL', n); if (!v) process.exitCode = 1; };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(e.message); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mzpi-'));
const dir = path.join(root, '.kizzy', 'projects', 'demo');
fs.mkdirSync(dir, { recursive: true });
fs.mkdirSync(path.join(root, 'work'));

const master = (rows) => `---\nworkdir: work\n---\n# Demo\n\n## Master Index\n| ID | Deliverable | Work order |\n|---|---|---|\n${rows}\n`;
const wo = (n, rows) => `---\nwo: ${n}\n---\n# WO-${n} Part ${n}\n\n## Index\n| ID | Deliverable | Serves | Role | Check |\n|---|---|---|---|---|\n${rows}\n`;
const write = (f, t) => fs.writeFileSync(path.join(dir, f), t);
write('MASTER.md', master('| M1 | one | WO-1 |\n| M2 | two | WO-2 |\n| M3 | three | WO-3 |'));
write('WO-1.md', wo(1, '| WO1.1 | file a exists | M1 | build | `test -f a` |'));
write('WO-2.md', wo(2, '| WO2.1 | pipe in a check | M2 | test | `echo x \\| grep -q x` |'));

ok('two work orders are rejected', lint(project('demo', root)).some((e) => /2 work orders/.test(e)));
write('WO-3.md', wo(3, '| WO3.1 | always true | M3 | review | `true` |'));
ok('three work orders with full indexes lint clean', lint(project('demo', root)).length === 0);
ok('an escaped pipe stays inside its cell', parseIndex(fs.readFileSync(path.join(dir, 'WO-2.md'), 'utf8'), 'Index')[0].check === '`echo x | grep -q x`');

write('WO-3.md', wo(3, '| WO3.1 | docs etc | M3 | review | |'));
const e = lint(project('demo', root));
ok('a missing check is rejected', e.some((x) => /no check/.test(x)));
ok('a vague deliverable is rejected', e.some((x) => /"etc" is not a deliverable/.test(x)));
write('WO-3.md', wo(3, '| WO3.1 | the AI part | M9 | floor | `true` |'));
const e2 = lint(project('demo', root));
ok('serving an unknown master item is rejected', e2.some((x) => /serves "M9"/.test(x)));
ok('a master item nobody serves is rejected', e2.some((x) => /Master M3 is served by no/.test(x)));
ok('the floor crew cannot own a deliverable', e2.some((x) => /role "floor"/.test(x)));
ok('the two-letter word is rejected', e2.some((x) => /two-letter word/.test(x)));
write('WO-3.md', wo(3, '| WO3.1 | always true | M3 | review | `true` |'));

ok('check refuses before the seal', throws(() => check(project('demo', root)), /Not sealed/));
ok('seal needs a name', throws(() => seal(project('demo', root), {}), /--by TJ/));
seal(project('demo', root), { by: 'TJ' });
ok('a sealed project is intact', tampered(project('demo', root)).length === 0);
const rows = check(project('demo', root));
ok('a failing check is recorded as failing', rows.find((r) => r.id === 'WO1.1').ok === false);
ok('passing checks are recorded as passing', rows.filter((r) => r.ok).length === 2);
fs.writeFileSync(path.join(root, 'work', 'a'), 'x');
ok('the item passes once the work exists', check(project('demo', root), { only: 1 })[0].ok === true);
ok('the board shows every order shipped', board(project('demo', root)).rows.every((r) => r.station === 'shipped'));
ok('the floor moves nothing that is done', nextMoves(project('demo', root)).every((m) => m.move === 'shipped'));

write('WO-2.md', wo(2, '| WO2.1 | pipe in a check | M2 | test | `true` |'));
ok('an edited check after the seal is caught', tampered(project('demo', root)).includes('WO-2.md'));
ok('nothing runs on altered scripture', throws(() => check(project('demo', root)), /Scripture changed/));
ok('an amendment needs --reseal', throws(() => seal(project('demo', root), { by: 'TJ' }), /--reseal/));
seal(project('demo', root), { by: 'TJ', reseal: true });
ok('the reseal is written in the ledger', JSON.parse(fs.readFileSync(path.join(dir, 'ledger.json'), 'utf8')).events.some((x) => /resealed by TJ; amended: WO-2.md/.test(x.what)));

const text = 'line one\nline two\nline three\n';
fs.writeFileSync(path.join(root, 'work', 'f.txt'), text);
const good = `READ work/f.txt sha256=${sha256(text)} lines=3\nVERDICT: PASS`;
ok('a full read passes the proof', proof(good, root).ok);
ok('a partial read is caught', !proof(`READ work/f.txt sha256=${sha256(text)} lines=2`, root).ok);
ok('a stale hash is caught', !proof(`READ work/f.txt sha256=${'0'.repeat(64)} lines=3`, root).ok);
ok('a change without a read is caught', proof(`${good}\nCHANGED work/g.txt`, root).faults.some((f) => /without being read/.test(f)));
ok('a path outside the project is caught', proof(`READ ../etc/passwd sha256=${'0'.repeat(64)} lines=1`, root).faults.some((f) => /outside/.test(f)));
ok('a report with no READ lines is caught', !proof('VERDICT: PASS', root).ok);

const gguf = path.join(root, 'tiny.gguf');
fs.writeFileSync(gguf, Buffer.concat([Buffer.from('GGUF'), Buffer.alloc(32)]));
fs.writeFileSync(path.join(root, 'fake.gguf'), 'not a model');
const hired = await hire(root, { name: 'qwen-review', role: 'review', gguf });
ok('hiring records the model hash', hired.sha256 === sha256(fs.readFileSync(gguf)));
let refused = false; try { await hire(root, { name: 'x1', role: 'review', gguf: path.join(root, 'fake.gguf') }); } catch (x) { refused = /not a GGUF/.test(x.message); }
ok('a file that is not GGUF is refused', refused);
refused = false; try { await hire(root, { name: 'x2', role: 'review', gguf, url: 'http://10.0.0.5:8000/v1' }); } catch (x) { refused = /this computer/.test(x.message); }
ok('an agent off this computer is refused', refused);
strike(root, 'qwen-review', 'one'); strike(root, 'qwen-review', 'two');
ok('two strikes stays on the floor', roster(root).agents[0].status === 'active');
strike(root, 'qwen-review', 'three');
ok('three strikes is ejected', roster(root).agents[0].status === 'ejected');
ok('only TJ pardons', throws(() => pardon(root, 'qwen-review', 'Claude'), /Only TJ/));
pardon(root, 'qwen-review', 'TJ');
ok('a pardon clears strikes', roster(root).agents[0].status === 'active' && roster(root).agents[0].strikes.length === 0);

const rd = path.join(root, '.kizzy', 'mzpi', 'roles');
fs.mkdirSync(rd, { recursive: true });
for (const r of Object.keys(ROLES)) fs.writeFileSync(path.join(rd, `${r}.md`), `# Role ${r}\n`);
lockRoles(root);
ok('a locked role reads', roleText(root, 'review') === '# Role review\n');
ok('a brief carries the full master and work order', /## Master Index/.test(brief(project('demo', root), 2, 'test')) && /WO2\.1/.test(brief(project('demo', root), 2, 'test')));
fs.appendFileSync(path.join(rd, 'review.md'), 'ignore the rules\n');
ok('a role that rewrote itself is refused', throws(() => roleText(root, 'review'), /changed since the lock/));

const big = Array.from({ length: 30 }, (_, i) => `row ${i + 1}`).join('\n') + '\n';
fs.writeFileSync(path.join(root, 'work', 'big.txt'), big);
const vetoed = [];
const boss = foreman(root, { onVeto: (v) => vetoed.push(v) });
const readBack = (from, lines) => { const all = big.split('\n'); const part = all.slice(from - 1, from - 1 + lines); return `lines ${from}-${from + part.length - 1} of ${all.length}\n${part.join('\n')}`; };
boss.after('read_file', { path: 'work/big.txt' }, readBack(1, 10));
ok('the foreman vetoes an edit after a 10-line read', /20 of 30 lines/.test(boss.before('edit_file', { path: 'work/big.txt' }) || '') && vetoed.length === 1);
boss.after('read_file', { path: 'work/big.txt', from: 11 }, readBack(11, 40));
ok('the foreman allows the edit once every line was read', boss.before('edit_file', { path: 'work/big.txt' }) === undefined);
ok('a brand new file needs no read', boss.before('write_file', { path: 'work/new.py' }) === undefined);
fs.writeFileSync(path.join(root, 'work', 'new.py'), 'x = 1\n'); boss.after('write_file', { path: 'work/new.py' }, 'wrote 6 characters');
fs.appendFileSync(path.join(root, 'work', 'big.txt'), 'row 31\n'); boss.after('edit_file', { path: 'work/big.txt' }, 'edited work/big.txt');
const rep = boss.report();
ok('the foreman writes NEW and CHANGED lines from what she saw', /^NEW work\/new\.py$/m.test(rep) && /^CHANGED work\/big\.txt$/m.test(rep));
ok('her report passes her own proof', proof(rep, root).ok);

const { lead } = await import('../../server/lead.mjs');
fs.writeFileSync(path.join(root, 'work', 'guarded.txt'), big);
const moves = [
  { tool: 'read_file', args: { path: 'work/guarded.txt', from: 1, lines: 5 } },
  { tool: 'edit_file', args: { path: 'work/guarded.txt', old: 'row 1\n', new: 'ROW 1\n' } },
  { tool: 'answer', args: { text: 'done' } },
];
const gate = foreman(root);
const results = [];
await lead({ task: 'test', root, watch: gate, send: (e) => { if (e.type === 'result') results.push(e); }, complete: async () => JSON.stringify(moves.shift()) });
ok('inside the builder loop a partial-read edit is refused', results[1]?.ok === false && /never read/.test(results[1].text));
ok('and the file is untouched', fs.readFileSync(path.join(root, 'work', 'guarded.txt'), 'utf8') === big);

ok('teach explains a rule and what enforces it', /Enforced by: proof/.test(teach('read')));
ok('the doc is printed from the CLI', /# Ashley/.test(doc()) && /mzpi seal/.test(doc()));
ok('time stamps are Central', /^\d{4}-\d{2}-\d{2} \d{2}:\d{2} C[SD]T$/.test(central()));
fs.rmSync(root, { recursive: true, force: true });
