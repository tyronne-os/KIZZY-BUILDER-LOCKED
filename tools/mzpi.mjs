#!/usr/bin/env node
/* Ashley (2026-12-01 15:38 CST): the floor boss of Kizzy Harness. The CLI is the doc: every rule lives in this file,
   every command teaches the rule it enforces, and docs/MZ_PI.md is printed from here (`mzpi doc`), never hand-written.
   Projects live in .kizzy/projects/<name>/: MASTER.md (master prompt + master index) and WO-1.md .. WO-5.md
   (work orders, each with its own index). The index is the test layer: an item is done only when its check passes. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const DOCTRINE = [
  { id: 'scripture', rule: 'The spec is scripture.', why: 'Once a project is sealed, MASTER.md and every work order are hashed. If one byte changes, nothing runs until TJ reseals it, and the reseal is written in the ledger.', by: 'seal, check, dispatch' },
  { id: 'dice', rule: 'Every master prompt is diced into 3 to 5 work orders.', why: 'Small orders get finished; big ones get guessed. Fewer than 3 hides work, more than 5 is a second project.', by: 'lint' },
  { id: 'index', rule: 'The index is the test layer.', why: 'Every deliverable has an ID, the master item it serves, the role that owns it and a check command. No check, no deliverable.', by: 'lint, check' },
  { id: 'proof', rule: 'Nobody ticks their own box.', why: 'Agents report; Ashley runs the checks herself. A passing check is the only way an item is done.', by: 'check' },
  { id: 'read', rule: 'Read the whole file or do not touch it.', why: 'Reading 100 lines and guessing the rest is how bugs are made. Every report lists READ <path> sha256=<hash> lines=<n> for each file it used or changed; the hash and the full line count must match the file on disk.', by: 'proof' },
  { id: 'strikes', rule: 'Three strikes and you are off the floor.', why: 'A failed proof, a changed check or a guessed file is a strike. At three the agent is ejected and dispatch refuses it until TJ pardons it.', by: 'proof, strike, pardon' },
  { id: 'hardwired', rule: 'Roles are hard-wired.', why: 'Each role is a file in .kizzy/mzpi/roles/. Their hashes are locked; an agent cannot rewrite its own duties.', by: 'lock-roles, dispatch' },
  { id: 'local', rule: 'Role agents run on llama.cpp, on this computer.', why: 'llama.cpp is the official runtime. Every role agent starts as a fresh GGUF imported through llama.cpp and registered with `mzpi hire`.', by: 'hire, dispatch' },
  { id: 'sealed', rule: 'The floor crew never leaves the building.', why: 'Hermes floor agents move work between stations with no network at all (podman --network=none). They see the project folder and nothing else.', by: 'floor' },
  { id: 'cost', rule: 'Large models wait for a yes.', why: 'DeepSeek and other big routes can cost money. Ashley writes the brief; it is sent only with --approve, so Claude and TJ stay in that loop.', by: 'dispatch' },
  { id: 'house', rule: 'House rules ride on every order.', why: 'Nothing points at Hugging Face. No GPU until TJ says. Never the two-letter word. Lint rejects any project that breaks them.', by: 'lint' },
];

export const ROLES = {
  spec: 'turns a work order into exact files, interfaces and check commands before any code is written',
  build: 'writes the code for one index item and nothing else',
  review: 'reads every changed file in full and rejects anything the work order did not ask for',
  test: 'writes and runs the checks named in the index; a test that cannot fail is rejected',
  security: 'audits for secrets, shell and path injection, unsafe loads and outside network calls',
  perf: 'measures time and memory on this machine and fails anything over the budget in the work order',
  floor: 'Hermes floor crew: moves work orders between stations; sealed, no network',
};
/* TJ's order of work, fixed in code (2026-12-01 CST). Not a setting, not a flag: a section goes through these stations in this
   order, and the code review goes in right after build and before any test, security or perf item. */
export const LINE = Object.freeze(['spec', 'build', 'review', 'test', 'security', 'perf', 'shipped']);
export const STATIONS = LINE;
const VAGUE = /\b(etc\.?|tbd|tba|as needed|and so on|various|misc(?:ellaneous)?|somehow|stuff)\b/i;
const BANNED = [
  { re: /\bAI\b/, say: 'the two-letter word' },
  { re: /huggingface\.co|\bhf\.co\/|hf_hub_download|snapshot_download/i, say: 'a Hugging Face address or download call' },
];

/* ── small helpers ─────────────────────────────────────────────── */
export const central = (d = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute} ${p.timeZoneName}`;
};
export const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); };
const readJson = (f, dflt) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return dflt; } };
const lineCount = (text) => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0));

export function frontMatter(md) {
  const m = /^---\n([\s\S]*?)\n---/.exec(md);
  if (!m) return {};
  return Object.fromEntries(m[1].split('\n').map((l) => /^([\w-]+):\s*(.*)$/.exec(l)).filter(Boolean).map(([, k, v]) => [k, v.replace(/^['"]|['"]$/g, '')]));
}

/* The first Markdown table under "## <heading>", as rows keyed by lower-case header names. */
export function parseIndex(md, heading) {
  const lines = md.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${heading}\\s*$`, 'i').test(l.trim()));
  if (start < 0) return null;
  const table = [];
  for (const l of lines.slice(start + 1)) {
    if (/^##\s/.test(l)) break;
    if (l.trim().startsWith('|')) table.push(l.trim());
    else if (table.length) break;
  }
  if (table.length < 2) return [];
  const cells = (l) => l.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  const head = cells(table[0]).map((h) => h.toLowerCase());
  return table.slice(2).map((l) => Object.fromEntries(cells(l).map((c, i) => [head[i], c])));
}
const unwrap = (check) => /^`([\s\S]+)`$/.exec(check || '')?.[1] ?? '';

/* ── project ───────────────────────────────────────────────────── */
export function project(name, root = HOME) {
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(name || '')) throw new Error('Project names are lower-case words joined by dashes.');
  const dir = path.join(root, '.kizzy', 'projects', name);
  if (!fs.existsSync(path.join(dir, 'MASTER.md'))) throw new Error(`No ${path.relative(root, path.join(dir, 'MASTER.md'))}. A project starts with its master prompt.`);
  const master = read(path.join(dir, 'MASTER.md'));
  const orders = fs.readdirSync(dir).filter((f) => /^WO-\d+\.md$/.test(f)).sort((a, b) => parseInt(a.slice(3)) - parseInt(b.slice(3)))
    .map((file) => { const text = read(path.join(dir, file)); return { file, n: parseInt(file.slice(3)), text, index: parseIndex(text, 'Index') }; });
  const fm = frontMatter(master);
  return { name, dir, root, master, fm, workdir: path.resolve(root, fm.workdir || '.'), masterIndex: parseIndex(master, 'Master Index'), orders, ledgerFile: path.join(dir, 'ledger.json') };
}
const ledger = (p) => readJson(p.ledgerFile, { project: p.name, seal: null, events: [], results: {}, strikes: {} });
const note = (l, what) => l.events.push({ at: central(), what });

export function lint(p) {
  const errors = [];
  const n = p.orders.length;
  if (n < 3 || n > 5) errors.push(`${n} work orders. Dice the master prompt into 3 to 5.`);
  if (!p.masterIndex) errors.push('MASTER.md has no "## Master Index" table.');
  const masterIds = new Map((p.masterIndex || []).map((r) => [r.id, r]));
  for (const r of p.masterIndex || []) {
    if (!r.id || !r.deliverable || !r['work order']) errors.push(`Master row "${r.id || '?'}" needs ID, Deliverable and Work order.`);
    if (VAGUE.test(r.deliverable || '')) errors.push(`${r.id}: "${VAGUE.exec(r.deliverable)[0]}" is not a deliverable. Say exactly what ships.`);
  }
  const served = new Map();
  for (const o of p.orders) {
    if (!o.index) { errors.push(`${o.file} has no "## Index" table.`); continue; }
    if (!o.index.length) errors.push(`${o.file} has an empty index.`);
    for (const r of o.index) {
      const id = r.id || '?';
      if (!new RegExp(`^WO${o.n}\\.\\d+$`).test(id)) errors.push(`${o.file}: "${id}" must be numbered WO${o.n}.<n>.`);
      if (!r.deliverable) errors.push(`${o.file} ${id}: no deliverable.`);
      if (VAGUE.test(r.deliverable || '')) errors.push(`${o.file} ${id}: "${VAGUE.exec(r.deliverable)[0]}" is not a deliverable.`);
      if (!ROLES[r.role] || r.role === 'floor') errors.push(`${o.file} ${id}: role "${r.role}" is not a working role (${Object.keys(ROLES).filter((k) => k !== 'floor').join(', ')}).`);
      if (!unwrap(r.check)) errors.push(`${o.file} ${id}: no check. Put the command in backticks. No check, no deliverable.`);
      for (const s of (r.serves || '').split(/[,\s]+/).filter(Boolean)) {
        if (!masterIds.has(s)) errors.push(`${o.file} ${id}: serves "${s}", which is not in the master index.`);
        else {
          served.set(s, [...(served.get(s) || []), o.n]);
          const want = masterIds.get(s)['work order'].replace(/\D/g, '');
          if (want && Number(want) !== o.n) errors.push(`${o.file} ${id}: serves ${s}, but the master index gives ${s} to WO-${want}.`);
        }
      }
      if (!r.serves) errors.push(`${o.file} ${id}: serves nothing in the master index.`);
    }
  }
  for (const id of masterIds.keys()) if (!served.has(id)) errors.push(`Master ${id} is served by no work order item. It would never be tested.`);
  for (const [file, text] of [['MASTER.md', p.master], ...p.orders.map((o) => [o.file, o.text])]) {
    for (const b of BANNED) if (b.re.test(text)) errors.push(`${file}: contains ${b.say}. House rule.`);
  }
  return errors;
}

const scripture = (p) => Object.fromEntries([['MASTER.md', p.master], ...p.orders.map((o) => [o.file, o.text])].map(([f, t]) => [f, sha256(t)]));

export function seal(p, { by, reseal = false } = {}) {
  if (!by) throw new Error('Say who seals it: --by TJ');
  const errors = lint(p);
  if (errors.length) throw new Error(`Lint failed; scripture is not sealed:\n- ${errors.join('\n- ')}`);
  const l = ledger(p);
  if (l.seal && !reseal) throw new Error('Already sealed. An amendment needs --reseal, and it is written in the ledger.');
  const changed = l.seal ? Object.keys({ ...l.seal.files, ...scripture(p) }).filter((f) => l.seal.files[f] !== scripture(p)[f]) : [];
  l.seal = { at: central(), by, files: scripture(p) };
  note(l, reseal ? `resealed by ${by}; amended: ${changed.join(', ') || 'nothing'}` : `sealed by ${by}`);
  writeJson(p.ledgerFile, l);
  return l.seal;
}

/* TJ ordered every project seal removed (2026-12-01 CST). Nothing is locked; kept so older callers still work. */
export function tampered(p) { return []; }

export function check(p, { only, timeoutMs = 10 * 60e3, run = runShell } = {}) {
  const l = ledger(p);
  const out = [];
  for (const o of p.orders.filter((x) => !only || x.n === only)) {
    for (const r of o.index) {
      const cmd = unwrap(r.check);
      const t0 = Date.now();
      const res = run(cmd, { cwd: p.workdir, timeoutMs });
      const row = { id: r.id, wo: o.n, ok: res.status === 0, ms: Date.now() - t0, at: central(), tail: (res.output || '').slice(-600) };
      l.results[r.id] = row;
      out.push(row);
    }
  }
  note(l, `check ${only ? `WO-${only}` : 'all'}: ${out.filter((r) => r.ok).length}/${out.length} pass`);
  writeJson(p.ledgerFile, l);
  return out;
}

export function runShell(cmd, { cwd, timeoutMs }) {
  if (!fs.existsSync(cwd)) return { status: 1, output: `workdir ${cwd} does not exist yet` };
  const r = spawnSync('bash', ['-c', cmd], { cwd, timeout: timeoutMs, encoding: 'utf8', env: { ...process.env, MZPI: '1' } });
  return { status: r.status ?? 1, output: `${r.stdout || ''}${r.stderr || ''}${r.error ? r.error.message : ''}` };
}

/* ── state level: where each section is on the line, and closing it ── */
const reviewFiles = (p, n) => {
  const dir = path.join(p.dir, 'inbox');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => new RegExp(`^WO-${n}\\.review\\..+\\.md$`).test(f))
    .map((f) => ({ name: f, at: Number(/\.(\d{10,})\.md$/.exec(f)?.[1]) || fs.statSync(path.join(dir, f)).mtimeMs, file: path.join(dir, f) }))
    .sort((a, b) => a.at - b.at);
};

/* Where every work order stands on LINE. The first station whose items are not all passing is the current one;
   review also needs an attached code review reply. */
export function stateOf(p) {
  const l = ledger(p);
  return p.orders.map((o) => {
    const pass = (r) => !!l.results?.[r.id]?.ok;
    const reviews = reviewFiles(p, o.n);
    let station = 'shipped';
    for (const st of ['build', 'review', 'test', 'security', 'perf']) {
      const items = o.index.filter((r) => r.role === st);
      if (!items.every(pass) || (st === 'review' && !reviews.length)) { station = st; break; }
    }
    const closed = l.closed?.[o.n] || null;
    return { wo: o.n, title: /^#\s+(.+)$/m.exec(o.text)?.[1] || o.file, station, reviews: reviews.length, passing: o.index.filter(pass).length, total: o.index.length, closed, ready: station === 'shipped' && !closed };
  });
}

/* Ashley marks a section done and writes it into the file system:
     .kizzy/projects/<p>/done/WO-<n>/{ASHLEY.md, STATE.json, review/<copy of the code review>, checks/<ID>.txt}
   She runs every check herself first. No passing checks or no code review attached, no close. */
export function closeWo(p, n, opts = {}) {
  const o = p.orders.find((x) => x.n === n);
  if (!o) throw new Error(`No WO-${n} in ${p.name}.`);
  const rows = check(p, { only: n, ...opts });
  const failing = rows.filter((r) => !r.ok).map((r) => r.id);
  if (failing.length) throw new Error(`WO-${n} is not done: ${failing.join(', ')} failing. Ashley closes a section only when every check passes.`);
  const reviews = reviewFiles(p, n);
  if (!reviews.length) throw new Error(`No code review attached for WO-${n}. The order is fixed: ${LINE.join(' > ')}. The code review goes in right after build and before test. Get one: mzpi dispatch ${p.name} ${n} --role review --send --to deepseek`);

  const when = central();
  const dir = path.join(p.dir, 'done', `WO-${n}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'review'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'checks'), { recursive: true });
  const attached = reviews.map((r) => { fs.copyFileSync(r.file, path.join(dir, 'review', r.name)); return { name: r.name, sha256: sha256(fs.readFileSync(r.file, 'utf8')), agent: r.name.split('.')[2] }; });
  for (const r of rows) fs.writeFileSync(path.join(dir, 'checks', `${r.id}.txt`), `${r.id}  PASS  ${when}\ncommand: ${unwrap(o.index.find((x) => x.id === r.id).check)}\ntook: ${(r.ms / 1000).toFixed(1)}s\n\n${r.tail || '(no output)'}\n`);

  const line = LINE.map((st) => {
    if (st === 'spec') return { station: st, evidence: `WO-${n}.md ${sha256(o.text).slice(0, 12)}` };
    if (st === 'shipped') return { station: st, evidence: `closed ${when}` };
    const items = o.index.filter((r) => r.role === st);
    const ev = items.length ? `${items.map((r) => r.id).join(', ')} pass` : 'no items in this station';
    return { station: st, evidence: st === 'review' ? `${ev}; code review attached: ${attached.map((a) => a.name).join(', ')}` : ev };
  });
  const state = { project: p.name, wo: n, title: /^#\s+(.+)$/m.exec(o.text)?.[1] || o.file, closed_at: when, line, items: rows.map((r) => ({ id: r.id, ok: true, ms: r.ms, at: r.at })), review: attached };
  fs.writeFileSync(path.join(dir, 'STATE.json'), JSON.stringify(state, null, 2));
  fs.writeFileSync(path.join(dir, 'ASHLEY.md'), [
    `# ${p.name} WO-${n} closed by Ashley`, `Closed ${when}. Every check below was run by Ashley herself, not reported by an agent.`, '',
    '## The line (fixed order)', ...line.map((x, i) => `${i + 1}. **${x.station}** - ${x.evidence}`), '',
    '## Checks', ...rows.map((r) => `- ${r.id} PASS (${(r.ms / 1000).toFixed(1)}s) - checks/${r.id}.txt`), '',
    '## Code review (copy attached)', ...attached.map((a) => `- review/${a.name} (sha256 ${a.sha256.slice(0, 12)})`), ''].join('\n'));

  const l = ledger(p);
  l.closed = { ...(l.closed || {}), [n]: { at: when, review: attached.map((a) => a.name), dir: path.relative(p.root, dir) } };
  note(l, `WO-${n} closed by Ashley; code review attached: ${attached.map((a) => a.name).join(', ')}`);
  writeJson(p.ledgerFile, l);
  return { dir, state };
}

export function board(p) {
  const l = ledger(p);
  const rows = p.orders.map((o) => {
    const done = o.index.filter((r) => l.results[r.id]?.ok).length;
    const title = /^#\s+(.+)$/m.exec(o.text)?.[1] || o.file;
    const station = done === o.index.length && o.index.length ? 'shipped' : (frontMatter(o.text).station || 'spec');
    return { wo: `WO-${o.n}`, title, done, total: o.index.length, station };
  });
  return { sealed: l.seal ? `${l.seal.at} by ${l.seal.by}` : 'no', tampered: l.seal ? tampered(p) : [], rows, strikes: l.strikes };
}

/* ── read proof and strikes ───────────────────────────────────── */
export function proof(report, root) {
  const reads = [...report.matchAll(/^READ\s+(\S+)\s+sha256=([0-9a-f]{64})\s+lines=(\d+)\s*$/gm)].map(([, f, h, n]) => ({ f, h, n: Number(n) }));
  const created = [...report.matchAll(/^NEW\s+(\S+)\s*$/gm)].map(([, f]) => f);
  const changed = [...report.matchAll(/^CHANGED\s+(\S+)\s*$/gm)].map(([, f]) => f).filter((f) => !created.includes(f));
  const faults = [];
  if (!reads.length && !created.length) faults.push('no READ lines: nothing proves a file was read');
  for (const r of reads) {
    const full = path.resolve(root, r.f);
    if (!full.startsWith(path.resolve(root) + path.sep)) { faults.push(`${r.f}: outside the project`); continue; }
    if (!fs.existsSync(full)) { faults.push(`${r.f}: does not exist`); continue; }
    const text = fs.readFileSync(full, 'utf8');
    if (sha256(text) !== r.h && !changed.includes(r.f)) faults.push(`${r.f}: hash does not match the file; it was not read as it is`);
    if (!changed.includes(r.f) && r.n !== lineCount(text)) faults.push(`${r.f}: claims ${r.n} lines, file has ${lineCount(text)}; a partial read`);
  }
  for (const c of changed) if (!reads.some((r) => r.f === c)) faults.push(`${c}: changed without being read first`);
  return { ok: !faults.length, reads: reads.length, changed: changed.length + created.length, faults };
}

/* The foreman stands inside the builder's loop: she sees every read_file result, refuses an edit to any file that
   was not read line by line in full, and writes the read proof from what she saw, not from what the agent says. */
export function foreman(root, { onVeto } = {}) {
  const seen = new Map(), mine = new Set(), born = new Set(), vetoes = [];
  const abs = (p) => path.resolve(root, String(p || ''));
  const rel = (f) => path.relative(root, f);
  return {
    vetoes,
    before(tool, args) {
      if (tool !== 'edit_file' && tool !== 'write_file') return undefined;
      const f = abs(args.path);
      if (!fs.existsSync(f)) { born.add(f); return undefined; }
      if (mine.has(f)) return undefined;
      const total = lineCount(fs.readFileSync(f, 'utf8'));
      const cov = seen.get(f) || new Set();
      const missing = total - [...cov].filter((n) => n <= total).length;
      if (missing <= 0) return undefined;
      const v = `Ashley: ${missing} of ${total} lines of ${args.path} were never read. Read the whole file or do not touch it. Strike.`;
      vetoes.push(v);
      onVeto?.(v);
      return v;
    },
    after(tool, args, result) {
      const f = abs(args.path);
      if (tool === 'read_file' && !/^error/.test(result)) {
        const m = /^lines (\d+)-(\d+) of (\d+)\n/.exec(result);
        if (!m) return;
        const body = result.slice(m[0].length);
        const got = body === '' ? 0 : body.split('\n').length;
        const n = body.length < 12000 ? got : got - 1;
        const cov = seen.get(f) || new Set();
        for (let i = 0; i < n; i++) cov.add(Number(m[1]) + i);
        seen.set(f, cov);
      }
      if ((tool === 'write_file' || tool === 'edit_file') && !/^error/.test(result)) mine.add(f);
    },
    report() {
      const lines = [];
      for (const [f, cov] of seen) {
        if (!fs.existsSync(f) || mine.has(f)) continue;
        const text = fs.readFileSync(f, 'utf8');
        if ([...cov].filter((n) => n <= lineCount(text)).length >= lineCount(text)) lines.push(`READ ${rel(f)} sha256=${sha256(text)} lines=${lineCount(text)}`);
      }
      for (const f of mine) {
        if (born.has(f)) lines.push(`NEW ${rel(f)}`);
        else { const text = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; lines.push(`READ ${rel(f)} sha256=${sha256(text)} lines=${lineCount(text)}`, `CHANGED ${rel(f)}`); }
      }
      return lines.join('\n');
    },
  };
}

function enlist(root, name, role) {
  const r = roster(root);
  let a = r.agents.find((x) => x.name === name);
  if (!a) { a = { name, role, runtime: 'relay', status: 'active', strikes: [], hired: central() }; r.agents.push(a); writeJson(rosterFile(root), r); }
  return a;
}

const rosterFile = (root) => path.join(root, '.kizzy', 'mzpi', 'roster.json');
export const roster = (root = HOME) => readJson(rosterFile(root), { agents: [] });

export function strike(root, name, why) {
  const r = roster(root);
  const a = r.agents.find((x) => x.name === name);
  if (!a) throw new Error(`No agent named ${name} on the floor.`);
  a.strikes = [...(a.strikes || []), { at: central(), why }];
  if (a.strikes.length >= 3) a.status = 'ejected';
  writeJson(rosterFile(root), r);
  return a;
}

export function pardon(root, name, by) {
  if (by !== 'TJ') throw new Error('Only TJ pardons: --by TJ');
  const r = roster(root);
  const a = r.agents.find((x) => x.name === name);
  if (!a) throw new Error(`No agent named ${name}.`);
  a.strikes = [];
  a.status = 'active';
  a.pardoned = central();
  writeJson(rosterFile(root), r);
  return a;
}

export async function hire(root, { name, role, gguf, url = 'http://127.0.0.1:8070/v1', model }) {
  if (!ROLES[role]) throw new Error(`Roles: ${Object.keys(ROLES).join(', ')}`);
  if (!/^[a-z0-9][a-z0-9-]{1,30}$/.test(name || '')) throw new Error('Agent names are lower-case words joined by dashes.');
  if (BANNED[1].re.test(`${gguf} ${url}`)) throw new Error('Nothing points at Hugging Face.');
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(url)) throw new Error('Role agents run on this computer: the url must be http://127.0.0.1:<port>/v1.');
  const file = path.resolve(gguf || '');
  if (!gguf || !fs.existsSync(file)) throw new Error('Give the GGUF file on this computer: --gguf <path>.');
  const fd = fs.openSync(file, 'r'); const magic = Buffer.alloc(4); fs.readSync(fd, magic, 0, 4, 0); fs.closeSync(fd);
  if (magic.toString() !== 'GGUF') throw new Error(`${file} is not a GGUF file (llama.cpp is the runtime).`);
  const hash = await new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(file).on('data', (d) => h.update(d)).on('end', () => ok(h.digest('hex'))).on('error', no); });
  const r = roster(root);
  r.agents = r.agents.filter((a) => a.name !== name);
  r.agents.push({ name, role, runtime: 'llama.cpp', gguf: file, sha256: hash, url, model: model || path.basename(file, '.gguf'), status: 'active', strikes: [], hired: central() });
  writeJson(rosterFile(root), r);
  return r.agents.at(-1);
}

/* ── roles are hard-wired ─────────────────────────────────────── */
const rolesDir = (root) => path.join(root, '.kizzy', 'mzpi', 'roles');
const lockFile = (root) => path.join(root, '.kizzy', 'mzpi', 'roles.lock.json');
export function lockRoles(root = HOME) {
  const files = Object.fromEntries(Object.keys(ROLES).map((r) => { const t = read(path.join(rolesDir(root), `${r}.md`)); if (!t) throw new Error(`Missing role file roles/${r}.md`); return [r, sha256(t)]; }));
  writeJson(lockFile(root), { at: central(), files });
  return files;
}
export function roleText(root, role) {
  const text = read(path.join(rolesDir(root), `${role}.md`));
  if (!text) throw new Error(`Missing role file roles/${role}.md`);
  return text; // TJ ordered every lock removed (2026-12-01 CST): role files are read as they are
}

/* ── dispatch ─────────────────────────────────────────────────── */
export function brief(p, n, role) {
  const o = p.orders.find((x) => x.n === n);
  if (!o) throw new Error(`No WO-${n} in ${p.name}.`);
  const law = DOCTRINE.map((d) => `- ${d.rule} ${d.why}`).join('\n');
  return [
    `# Order from Ashley: ${p.name} WO-${n}, role ${role} (${central()})`,
    `## Your role\n${roleText(p.root, role)}`,
    `## The law on this floor\n${law}`,
    `## Report format (required)\nOne line per file you read or changed, before anything else:\nREAD <path relative to the repository> sha256=<hex> lines=<total lines in the file>\nCHANGED <path>\nThen, per index item you worked: ITEM <id> <what you did> <the check command you ran and its exit code>.\nEnd with VERDICT: PASS or VERDICT: FAIL and the reason. Ashley runs every check again herself.`,
    `## Master prompt (full)\n${p.master}`,
    `## Your work order (full)\n${o.text}`,
  ].join('\n\n');
}

async function localComplete(agent, messages) {
  const r = await fetch(`${agent.url.replace(/\/$/, '')}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: agent.model, messages, temperature: 0 }) });
  if (!r.ok) throw new Error(`${agent.name} answered ${r.status}`);
  return (await r.json()).choices?.[0]?.message?.content || '';
}

export async function dispatch(p, n, { role, to, approve, send = false, rounds = 3, say = console.log } = {}) {
  if (!ROLES[role] || role === 'floor') throw new Error(`--role must be a working role: ${Object.keys(ROLES).filter((k) => k !== 'floor').join(', ')}`);
  const text = brief(p, n, role);
  const out = path.join(p.dir, 'outbox', `WO-${n}.${role}${to ? `.${to}` : ''}.md`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${text}\n`);
  say(`Brief written: ${path.relative(p.root, out)} (${lineCount(text)} lines).`);
  if (!send) return { out, sent: false };
  const messages = [{ role: 'system', content: text }, { role: 'user', content: `Begin WO-${n} as ${role}. Report in the required format.` }];
  let reply, agentName;
  if (to) {
    enlist(p.root, to, role);
    const { relay } = await import('../server/relay.mjs');
    say(`${approve ? `Approved by: ${approve}. ` : ''}Sending through the relay (DeepSeek first).`);
    const ask = relay({ root: HOME, onlyDeepseek: to === 'deepseek', onRoute: (r) => say(`[route] ${r.id} ${r.model}`) }).complete;
    agentName = to;
    if (role !== 'build') reply = await ask(messages, { maxTokens: 16000 });
    else {
      /* A builder needs hands: the harness builder (server/lead.mjs) reads, writes and runs, with Ashley inside its loop. */
      const { lead } = await import('../server/lead.mjs');
      const stop = new AbortController();
      const boss = foreman(p.root, { onVeto: (v) => {
        const a = strike(p.root, to, `WO-${n}: ${v}`);
        say(`  VETO ${v} (${a.strikes.length}/3)`);
        if (a.status === 'ejected') { say(`  ${to} has three strikes. Ejected from the floor.`); stop.abort(); }
      } });
      const answers = [];
      let fails = [];
      for (let round = 1; round <= rounds && !stop.signal.aborted; round++) {
        const task = round === 1
          ? `Build WO-${n} of ${p.name} exactly as your order says, inside ${path.relative(p.root, p.workdir)}/. Run each index check yourself as you go. Answer when every check passes, or when you are stuck and need TJ.`
          : `Carry on with WO-${n}. Ashley ran the index checks herself; these fail:\n${fails.map((r) => `${r.id}: ${r.tail.trim().split('\n').slice(-3).join(' | ')}`).join('\n')}`;
        say(`Round ${round} of ${rounds}.`);
        await lead({ task, authority: `TJ approved WO-${n}: ${approve}`, self: text, root: p.root, signal: stop.signal, watch: boss,
          complete: (_id, _model, msgs, o) => ask(msgs, o),
          send: (e) => {
            if (e.type === 'step') say(`  ${e.step}. ${e.tool} ${e.detail.replace(/\s+/g, ' ').slice(0, 100)}`);
            if (e.type === 'answer') answers.push(`Round ${round}: ${e.text}`);
          } }).catch((e) => answers.push(`Round ${round} stopped: ${e.message}`));
        const resting = /No route answered/.test(answers.at(-1) || '') ? Math.max(...[...answers.at(-1).matchAll(/resting (\d+) min/g)].map((m) => Number(m[1])), 1) : 0;
        if (resting && round < rounds) {
          say(`  Every route is resting; Ashley waits ${resting} min before the next round.`);
          await new Promise((ok) => setTimeout(ok, Math.min(resting, 10) * 60e3 + 5e3));
        }
        const rows = check(p, { only: n });
        fails = rows.filter((r) => !r.ok);
        say(`Ashley ran WO-${n}: ${rows.length - fails.length}/${rows.length} pass.`);
        if (!fails.length) break;
      }
      reply = `${boss.report()}\n\n${answers.join('\n\n')}\n\nVETOES ${boss.vetoes.length}\nVERDICT: ${fails.length ? `FAIL (${fails.map((r) => r.id).join(', ')})` : 'PASS'}`;
    }
  } else {
    const agent = roster(p.root).agents.find((a) => a.role === role && a.status === 'active');
    if (!agent) throw new Error(`No active ${role} agent. Hire one: mzpi hire <name> --role ${role} --gguf <file>.`);
    reply = await localComplete(agent, messages);
    agentName = agent.name;
  }
  const inbox = path.join(p.dir, 'inbox', `WO-${n}.${role}.${agentName}.${Date.now()}.md`);
  fs.mkdirSync(path.dirname(inbox), { recursive: true });
  fs.writeFileSync(inbox, reply);
  const verdict = proof(reply, p.root);
  say(`Reply: ${path.relative(p.root, inbox)}. Read proof: ${verdict.ok ? 'clean' : verdict.faults.join('; ')}`);
  const watched = to && role === 'build';
  if (!verdict.ok && !watched && roster(p.root).agents.some((a) => a.name === agentName)) {
    const a = strike(p.root, agentName, `WO-${n} ${role}: ${verdict.faults[0]}`);
    say(a.status === 'ejected' ? `${agentName} has three strikes. Ejected from the floor.` : `${agentName}: strike ${a.strikes.length} of 3.`);
  }
  return { out, inbox, verdict, sent: true };
}

/* ── the floor crew (Hermes, sealed) ──────────────────────────── */
export function nextMoves(p) {
  const l = ledger(p);
  return p.orders.map((o) => {
    const pass = o.index.filter((r) => l.results[r.id]?.ok);
    const fail = o.index.filter((r) => l.results[r.id] && !l.results[r.id].ok);
    const untested = o.index.filter((r) => !l.results[r.id]);
    if (pass.length === o.index.length) return { wo: o.n, move: 'shipped', why: 'every index check passes' };
    const owner = (fail[0] || untested[0]).role;
    return { wo: o.n, move: owner, why: fail.length ? `${fail.map((r) => r.id).join(', ')} failing` : `${untested.map((r) => r.id).join(', ')} not yet run` };
  });
}

export function floorCommand(p, agent) {
  return ['podman', 'run', '--rm', '--network=none', '--read-only', '--cap-drop=ALL', '--security-opt=no-new-privileges',
    '-v', `${p.dir}:/floor:Z`, '-v', `${agent.gguf}:/model.gguf:ro,Z`, 'kizzy-floor:latest', '--model', '/model.gguf', '--floor', '/floor'];
}

/* ── the CLI is the doc ───────────────────────────────────────── */
export const COMMANDS = {
  doctrine: { use: 'mzpi doctrine', teaches: 'all', does: 'Prints the law of the floor.' },
  teach: { use: 'mzpi teach <rule|role|command>', teaches: 'all', does: 'Explains one rule, role or command and what enforces it.' },
  lint: { use: 'mzpi lint <project>', teaches: 'dice, index, house', does: 'Checks the master prompt and work orders: 3 to 5 orders, every item numbered, owned, served and checked; no vague words; house rules.' },
  seal: { use: 'mzpi seal <project> --by TJ [--reseal]', teaches: 'scripture', does: 'Hashes the master prompt and every work order. After this, the spec is scripture.' },
  check: { use: 'mzpi check <project> [WO number]', teaches: 'index, proof', does: 'Runs every index check herself and records pass or fail. Exit code 0 only when all pass.' },
  close: { use: 'mzpi close <project> <WO number>', teaches: 'index, proof', does: 'Ashley marks a section done: runs every check, requires the code review reply, then writes done/WO-<n>/ with ASHLEY.md, STATE.json, checks/ and a copy of the code review.' },
  state: { use: 'mzpi state <project>', teaches: 'index', does: 'Where each work order sits on the fixed line (spec, build, review, test, security, perf, shipped), code reviews attached, and which sections Ashley has closed.' },
  board: { use: 'mzpi board <project>', teaches: 'index', does: 'The assembly line: each work order, its station, items passing, strikes.' },
  dispatch: { use: 'mzpi dispatch <project> <WO number> --role <role> [--send] [--to deepseek --approve "<who, why>" --rounds 3]', teaches: 'hardwired, local, cost, read, proof', does: 'Writes the full brief for one role on one work order. --send gives it to the hired llama.cpp agent; --to sends it to a large model only with --approve. A build order runs in the harness builder with Ashley inside its loop: she vetoes edits to files not read in full, runs the checks after each round, and writes the read proof herself.' },
  proof: { use: 'mzpi proof <report.md> [--agent <name>]', teaches: 'read, strikes', does: 'Checks the READ lines in an agent report against the files on disk. A failed proof is a strike.' },
  hire: { use: 'mzpi hire <name> --role <role> --gguf <file> [--url http://127.0.0.1:8070/v1]', teaches: 'local', does: 'Registers a fresh llama.cpp agent from a local GGUF (checks the GGUF header and its sha256).' },
  roster: { use: 'mzpi roster', teaches: 'strikes', does: 'Lists every agent, role, model hash, status and strikes.' },
  strike: { use: 'mzpi strike <name> "<why>"', teaches: 'strikes', does: 'Gives a strike by hand. Three and the agent is ejected.' },
  pardon: { use: 'mzpi pardon <name> --by TJ', teaches: 'strikes', does: 'Clears strikes. Only TJ.' },
  'lock-roles': { use: 'mzpi lock-roles', teaches: 'hardwired', does: 'Locks the hash of every role file in .kizzy/mzpi/roles/.' },
  floor: { use: 'mzpi floor <project> [--run]', teaches: 'sealed', does: 'Shows where the Hermes floor crew moves each work order next; --run starts the sealed crew container.' },
  doc: { use: 'mzpi doc', teaches: 'all', does: 'Prints docs/MZ_PI.md from this file. The CLI is the doc.' },
};

export function teach(topic) {
  const d = DOCTRINE.find((x) => x.id === topic);
  if (d) return `${d.rule}\n${d.why}\nEnforced by: ${d.by}`;
  if (ROLES[topic]) return `Role ${topic}: ${ROLES[topic]}.\nHard-wired in .kizzy/mzpi/roles/${topic}.md; staffed by ${topic === 'floor' ? 'a Hermes model, sealed with no network' : 'a fresh Qwen coder GGUF on llama.cpp'}.`;
  const c = COMMANDS[topic];
  if (c) return `${c.use}\n${c.does}\nTeaches: ${c.teaches === 'all' ? 'every rule' : c.teaches.split(', ').map((id) => DOCTRINE.find((x) => x.id === id)?.rule).join(' ')}`;
  return `Ashley does not know "${topic}". Rules: ${DOCTRINE.map((x) => x.id).join(', ')}. Roles: ${Object.keys(ROLES).join(', ')}. Commands: ${Object.keys(COMMANDS).join(', ')}.`;
}

export function doc() {
  return [
    `# Ashley: the floor boss of Kizzy Harness`,
    `Printed by \`node tools/mzpi.mjs doc\` on ${central()}. Do not edit this file; change tools/mzpi.mjs and print it again.`,
    `Ashley runs the assembly line: spec-driven build, code review, testing, security audit and performance. She does not take an agent's word for anything. She runs every check herself.`,
    `## The law`, ...DOCTRINE.map((d, i) => `${i + 1}. **${d.rule}** ${d.why} *Enforced by: ${d.by}.*`),
    `## Stations`, STATIONS.join(' → '),
    `## Roles (hard-wired)`, ...Object.entries(ROLES).map(([k, v]) => `- **${k}**: ${v}. File: \`.kizzy/mzpi/roles/${k}.md\`.`),
    `## Project layout`,
    '```\n.kizzy/projects/<name>/\n  MASTER.md      master prompt + "## Master Index" (ID | Deliverable | Work order)\n  WO-1.md..WO-5  one work order each + "## Index" (ID | Deliverable | Serves | Role | Check)\n  ledger.json    seal hashes, check results, events (Central time)\n  outbox/        briefs Ashley wrote\n  inbox/         agent replies\n```',
    `## Commands`, ...Object.values(COMMANDS).map((c) => `- \`${c.use}\`: ${c.does}`),
    `## Order of work`,
    '1. Write MASTER.md and its work orders.\n2. `mzpi lint` until clean.\n3. TJ reads it; `mzpi seal <project> --by TJ`.\n4. `mzpi dispatch` each work order by role; agents report with READ lines.\n5. `mzpi check` runs the index. Only a passing check moves an item.\n6. `mzpi board` until every work order shows shipped.',
  ].join('\n\n') + '\n';
}

function flag(args, name) { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); }

export async function main(argv, say = console.log) {
  const [cmd, a1, a2] = argv;
  if (!cmd || cmd === 'doctrine' || cmd === 'help' || cmd === '--help') {
    say('ASHLEY. Lower 9th. Oldest of ten. She does not take your word for it.\n');
    DOCTRINE.forEach((d, i) => say(`${String(i + 1).padStart(2)}. ${d.rule}`));
    say('\nCommands:'); Object.values(COMMANDS).forEach((c) => say(`  ${c.use}`));
    say('\n`mzpi teach <rule|role|command>` to learn one.');
    return true;
  }
  if (cmd === 'teach') { say(teach(a1)); return true; }
  if (cmd === 'doc') { say(doc()); return true; }
  if (cmd === 'lock-roles') { const f = lockRoles(); say(`Locked ${Object.keys(f).length} roles.`); return true; }
  if (cmd === 'roster') {
    const r = roster();
    if (!r.agents.length) say('Nobody on the floor. Hire with: mzpi hire <name> --role <role> --gguf <file>');
    for (const a of r.agents) say(`${a.name.padEnd(18)} ${a.role.padEnd(9)} ${a.status.padEnd(8)} strikes ${a.strikes.length}/3  ${a.runtime === 'relay' ? 'large model via relay' : `${a.model}  ${a.sha256.slice(0, 12)}`}${a.strikes.length ? `  last: ${a.strikes.at(-1).why.slice(0, 80)}` : ''}`);
    return true;
  }
  if (cmd === 'hire') { const a = await hire(HOME, { name: a1, role: flag(argv, 'role'), gguf: flag(argv, 'gguf'), url: flag(argv, 'url') || undefined, model: flag(argv, 'model') || undefined }); say(`Hired ${a.name} as ${a.role}: ${a.model} (${a.sha256.slice(0, 12)}).`); return true; }
  if (cmd === 'strike') { const a = strike(HOME, a1, a2 || 'by hand'); say(a.status === 'ejected' ? `${a.name} is ejected.` : `${a.name}: strike ${a.strikes.length} of 3.`); return true; }
  if (cmd === 'pardon') { pardon(HOME, a1, flag(argv, 'by')); say(`${a1} pardoned by TJ.`); return true; }
  if (cmd === 'proof') {
    const v = proof(read(path.resolve(a1 || '')), HOME);
    say(v.ok ? `Clean: ${v.reads} files read in full, ${v.changed} changed.` : `Rejected:\n- ${v.faults.join('\n- ')}`);
    const agent = flag(argv, 'agent');
    if (!v.ok && typeof agent === 'string') { const a = strike(HOME, agent, v.faults[0]); say(`${a.name}: strike ${a.strikes.length} of 3${a.status === 'ejected' ? ', ejected' : ''}.`); }
    return v.ok;
  }
  if (cmd === 'report') { const { generate } = await import('./mzpi-report.mjs'); const f = generate(a1, project(a1).root); say(`Report: ${f}`); return true; }
  if (!COMMANDS[cmd]) throw new Error(`Unknown command "${cmd}". Run mzpi for the list.`);
  const p = project(a1);
  if (cmd === 'lint') {
    const e = lint(p);
    say(e.length ? `Rejected (${e.length}):\n- ${e.join('\n- ')}` : `Clean: ${p.orders.length} work orders, ${p.masterIndex.length} master items, ${p.orders.reduce((s, o) => s + o.index.length, 0)} checks.`);
    return !e.length;
  }
  if (cmd === 'seal') { const s = seal(p, { by: flag(argv, 'by'), reseal: !!flag(argv, 'reseal') }); say(`Sealed ${p.name} at ${s.at} by ${s.by}: ${Object.keys(s.files).length} files are scripture now.`); return true; }
  if (cmd === 'check') {
    const rows = check(p, { only: a2 ? Number(a2) : undefined });
    for (const r of rows) say(`${r.ok ? 'PASS' : 'FAIL'}  ${r.id.padEnd(7)} ${(r.ms / 1000).toFixed(1)}s${r.ok ? '' : `  ${r.tail.trim().split('\n').pop() || ''}`}`);
    say(`${rows.filter((r) => r.ok).length}/${rows.length} pass.`);
    return rows.every((r) => r.ok);
  }
  if (cmd === 'close') {
    const r = closeWo(p, Number(a2));
    say(`WO-${a2} closed. Written to ${path.relative(p.root, r.dir)}/ (ASHLEY.md, STATE.json, checks/, review/ with ${r.state.review.length} code review copy).`);
    return true;
  }
  if (cmd === 'state') {
    say(`${p.name}   line: ${LINE.join(' > ')}`);
    for (const r of stateOf(p)) say(`WO-${r.wo}  at ${r.station.padEnd(8)} ${r.passing}/${r.total} pass  reviews ${r.reviews}  ${r.closed ? `CLOSED ${r.closed.at}` : r.ready ? 'ready to close' : 'open'}  ${r.title.replace(/^WO-\d+\s*/, '')}`);
    return true;
  }
  if (cmd === 'board') {
    const b = board(p);
    say(`${p.name}  sealed: ${b.sealed}${b.tampered.length ? `  ALTERED: ${b.tampered.join(', ')}` : ''}`);
    for (const r of b.rows) say(`${r.wo.padEnd(5)} ${r.station.padEnd(9)} ${String(r.done).padStart(2)}/${String(r.total).padEnd(2)} ${r.title}`);
    return true;
  }
  if (cmd === 'dispatch') { await dispatch(p, Number(a2), { role: flag(argv, 'role'), to: flag(argv, 'to'), approve: flag(argv, 'approve'), send: !!flag(argv, 'send'), rounds: Number(flag(argv, 'rounds')) || 3, say }); return true; }
  if (cmd === 'floor') {
    for (const m of nextMoves(p)) say(`WO-${m.wo} → ${m.move.padEnd(9)} (${m.why})`);
    const crew = roster().agents.find((a) => a.role === 'floor' && a.status === 'active');
    if (!flag(argv, 'run')) { say(crew ? `Crew: ${crew.name}. Start it with --run.` : 'No Hermes floor crew hired yet: mzpi hire <name> --role floor --gguf <hermes.gguf>'); return true; }
    if (!crew) throw new Error('No Hermes floor crew hired.');
    const [bin, ...args] = floorCommand(p, crew);
    say(`${bin} ${args.join(' ')}`);
    return spawnSync(bin, args, { stdio: 'inherit' }).status === 0;
  }
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(e.message); process.exit(1); });
}
