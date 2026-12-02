/* tether.mjs — DeepSeek and the project board are tethered (2026-12-01 22:30 CST)
   TJ's DeepSeek runs through Kizzy Lead (server/lead.mjs): DeepSeek on the Vultr inference account first, the other
   routes only as fall-backs. This module starts a Lead run from the Kizzy composer and turns every step it takes into one
   live record: which brain answered, project, work order, check item, the page or file it has open, what it is doing,
   and its last steps. The On-Site board reads that record (GET /api/tether/live, SSE /api/tether/stream).
   Only a one-line description of each step is kept. Tool results are never stored. */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_LOG = 40;
const PATH_TOOLS = new Set(['list_files', 'read_file', 'search', 'edit_file', 'write_file']);
const LOOK_PAGES = { app: '/', studio: '/studio.html' };

export function createTether({ root, dataDir, central = () => new Date().toISOString(), run } = {}) {
  const stateFile = path.join(dataDir, 'tether.json');
  const logFile = path.join(dataDir, 'tether.jsonl');
  const subscribers = new Set();
  let rec = null;
  let stopper = null;

  const snapshot = () => (rec ? { ...rec, log: rec.log.slice(-12) } : null);
  const save = () => { try { fs.writeFileSync(stateFile, JSON.stringify({ rec }, null, 1)); } catch { /* read-only data dir in tests */ } };

  function emit(kind, text) {
    if (!rec) return;
    rec.updated = central();
    const entry = { at: rec.updated, kind, text: String(text).replace(/\s+/g, ' ').slice(0, 220), project: rec.project, wo: rec.wo, item: rec.item, page: rec.page };
    rec.log.push(entry);
    if (rec.log.length > MAX_LOG) rec.log.shift();
    try { fs.appendFileSync(logFile, JSON.stringify(entry) + '\n'); } catch { /* best effort */ }
    save();
    const frame = `data: ${JSON.stringify({ rec: snapshot(), entry })}\n\n`;
    for (const res of subscribers) { try { res.write(frame); } catch { subscribers.delete(res); } }
  }

  /* Pull project / work order / item out of any text a step touched. */
  function aim(text) {
    const s = String(text || '');
    const known = (n) => fs.existsSync(path.join(root, '.kizzy', 'projects', n, 'MASTER.md'));
    const proj = /\.kizzy\/projects\/([a-z0-9-]+)\/(?:MASTER|WO-(\d+))/.exec(s);
    if (proj && known(proj[1])) { rec.project = proj[1]; if (proj[2]) { rec.wo = Number(proj[2]); rec.item = null; } }
    const check = /mzpi(?:\.mjs)?\s+(?:check|board)\s+([a-z0-9-]+)(?:\s+(\d+))?/.exec(s);
    if (check && known(check[1])) { rec.project = check[1]; if (check[2]) { rec.wo = Number(check[2]); rec.item = null; } }
    const id = /\bWO(\d+)\.(\d+)\b/.exec(s);
    if (id) { rec.item = id[0]; rec.wo = Number(id[1]); }
    if (/designcheck|webperf|loadtest|firstwall|seccheck|mem0/.test(s) && !rec.project) rec.project = 'harness-catchup';
  }

  const rel = (p) => {
    const abs = path.resolve(root, String(p));
    return abs === root || abs.startsWith(root + path.sep) ? path.relative(root, abs) || '.' : null;
  };

  /* One event from Kizzy Lead's `send`. */
  function onEvent(e) {
    if (!rec || !e) return;
    switch (e.type) {
      case 'brain':
        rec.brain = e.model; emit('brain', `Brain: ${e.model}`); break;
      case 'step': {
        const detail = String(e.detail || '');
        aim(`${detail} ${e.thought || ''}`);
        rec.steps += 1; rec.step = e.step; rec.thought = String(e.thought || '').slice(0, 160);
        if (PATH_TOOLS.has(e.tool) && detail) {
          const f = rel(detail);
          if (f) { rec.page = f; rec.url = f.startsWith('web/') ? '/' + f.slice(4) : null; }
        } else if (e.tool === 'run') {
          /* shell steps that write or run a file make that file his page */
          const m = /(?:cat\s*>>?|tee\s+(?:-a\s+)?|sed\s+-i\S*(?:\s+'[^']*'|\s+"[^"]*")+\s+|node\s+|python3?\s+(?:-I\s+)?|bash\s+)(?!-)(~?[\w./-]+\.(?:mjs|js|py|html|css|md|json|sh))/.exec(detail);
          const f = m && rel(m[1].replace(/^~\//, os.homedir() + '/'));
          if (f && !f.startsWith('..')) { rec.page = f; rec.url = f.startsWith('web/') ? '/' + f.slice(4) : null; }
        } else if (e.tool === 'look') {
          const page = detail.split(/\s/)[0] || 'app';
          rec.page = `screen: ${page}`; rec.url = LOOK_PAGES[page] || null;
        }
        rec.doing = `${e.tool}: ${detail.replace(/\s+/g, ' ').slice(0, 110)}`;
        emit(e.tool, rec.doing); break;
      }
      case 'result':
        emit(e.ok ? 'ok' : 'fail', `${e.ok ? 'done' : 'failed'}: ${e.tool}`); break;
      case 'answer':
        rec.status = e.ok === false ? 'error' : 'idle';
        rec.doing = 'finished, waiting for TJ';
        rec.answer = String(e.text || '').slice(0, 600);
        rec.changed = e.changed || [];
        emit('status', `Finished: ${rec.answer.slice(0, 150)}`); break;
      case 'error':
        rec.status = 'error'; rec.doing = 'stopped on an error'; emit('fail', String(e.text || 'error')); break;
      default: break;
    }
  }

  function compose({ text, agent }) {
    return [
      'TJ sent this from the Kizzy composer, to work on the Kizzy Harness project.',
      `TASK: ${text}`,
      'First run `node tools/deepseek-brief.mjs`, then read docs/DEEPSEEK_BRIEFING.md with read_file. It lists every work order, what Ashley has passed and what remains.',
      'If the task does not name a work order, take the "Start here" item.',
      agent ? `Act as the crew agent in .claude/agents/${agent}.md (read it first).` : '',
      'A check is done only when Ashley passes it (`node tools/mzpi.mjs check <project> <n>`). Never start an item while the one before it fails. Do not push.',
      'You do not report progress anywhere: the On-Site board watches your steps live.',
    ].filter(Boolean).join('\n');
  }

  async function assign({ text, agent, _keep } = {}) {
    const task = String(text || '').trim();
    if (!task) throw new Error('say what DeepSeek should do');
    if (rec?.status === 'working') throw new Error('DeepSeek is already working. Stop it or wait.');
    const ctl = new AbortController();
    const carried = _keep ? { task: _keep.task, since: _keep.since, steps: _keep.steps, rounds: _keep.rounds, log: _keep.log, project: _keep.project, wo: _keep.wo, item: _keep.item, page: _keep.page, url: _keep.url, brain: _keep.brain } : null;
    rec = { id: 'deepseek', status: 'working', task: (carried?.task || task).slice(0, 300), agent: agent || null, brain: null, project: null, wo: null, item: null, page: null, url: null, doing: 'getting started', thought: '', answer: null, changed: [], since: carried?.since || central(), updated: central(), steps: 0, step: 0, log: [] };
    if (carried) { Object.assign(rec, carried, { status: 'working', doing: 'carrying on', updated: central() }); }
    stopper = ctl;
    emit('status', `Task given to DeepSeek: ${task.slice(0, 140)}`);
    /* Runs in the background; the board follows it. */
    Promise.resolve()
      .then(() => run({ task: compose({ text: task, agent }), send: onEvent, signal: ctl.signal }))
      .catch((e) => onEvent({ type: 'error', text: String(e.message || e) }))
      .finally(() => {
        /* Kizzy Lead stops after 60 steps and says so; keep going until TJ stops it (20 rounds at most). */
        if (!ctl.signal.aborted && rec && /^I used all \d+ steps/.test(rec.answer || '') && (rec.rounds || 1) < 20) {
          const rounds = (rec.rounds || 1) + 1; const keep = rec;
          stopper = null; keep.status = 'idle';
          setTimeout(() => { keep.rounds = rounds; rec = keep; assign({ text: `Carry on with the same task. (round ${rounds}) Re-read docs/DEEPSEEK_BRIEFING.md first (run node tools/deepseek-brief.mjs): it changes while you work.`, agent: keep.agent, _keep: keep }).catch(() => {}); }, 500);
          return;
        }
        if (rec?.status === 'working') { rec.status = ctl.signal.aborted ? 'stopped' : 'idle'; rec.doing = ctl.signal.aborted ? 'stopped by TJ' : 'finished, waiting for TJ'; emit('status', rec.doing); }
        stopper = null;
      });
    return snapshot();
  }

  function stop() {
    if (!stopper) throw new Error('nothing is running');
    stopper.abort();
    return snapshot();
  }

  function subscribe(res) {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify({ rec: snapshot() })}\n\n`);
    subscribers.add(res);
    res.on('close', () => subscribers.delete(res));
  }

  /* After a restart the last record is shown, never as "working". */
  try {
    const saved = JSON.parse(fs.readFileSync(stateFile, 'utf8')).rec;
    if (saved) rec = { ...saved, status: saved.status === 'working' ? 'stopped' : saved.status, log: saved.log || [] };
  } catch { /* first run */ }

  return { assign, stop, subscribe, onEvent, live: () => ({ rec: snapshot() }) };
}
