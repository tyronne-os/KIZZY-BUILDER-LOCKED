#!/usr/bin/env node
/* kizzy-relay: keep building on TJ's other models when Claude is rate limited.
     kizzy-relay "task"              work on the project in this folder
     kizzy-relay --spec file.md      work from a written spec
     kizzy-relay --resume            take over the request Claude was on when it hit its limit
     kizzy-relay --status            which routes are resting
     kizzy-relay --reset             try every route again
     kizzy-relay --auto on|off       start by itself when Claude hits its limit (on unless turned off)
   --only-deepseek never uses a stand-in model. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { relay, STATE } from '../server/relay.mjs';
import * as byo from '../server/providers.mjs';
import { lead } from '../server/lead.mjs';

const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HANDOFF = path.join(os.homedir(), '.local', 'state', 'kizzy-relay', 'handoff.json');
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); if (i < 0) return false; args.splice(i, 1); return true; };

const onlyDeepseek = flag('--only-deepseek');
let root = process.cwd();

if (flag('--reset')) { fs.rmSync(STATE, { force: true }); console.log('Every route will be tried again.'); process.exit(0); }
if (args[0] === '--set-reset') {
  const when = args.slice(1).join(' ').trim();
  if (!when) { console.error('Use: kizzy-relay --set-reset "4:30 PM"'); process.exit(2); }
  const r = spawnSync('node', [path.join(HOME, 'tools', 'wait-reset.mjs'), when], { stdio: 'inherit' });
  process.exit(r.status || 0);
}
if (flag('--status')) {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
  const router = relay({ root: HOME, onlyDeepseek });
  for (const r of router.routes) {
    const e = s[`${r.id} ${r.model}`];
    const missing = r.id !== 'own' && r.id !== 'opencode-go' && !byo.keyOf(r.id);
    const state = e?.until > Date.now() ? `resting ${Math.ceil((e.until - Date.now()) / 60000)} min (${e.why})` : missing ? 'not connected' : 'untried or working';
    console.log(`${state}  ${r.id}  ${r.model}`);
  }
  process.exit(0);
}

const toggle = (name, file, onMeansFile, say) => {
  const i = args.indexOf(name);
  if (i < 0) return;
  const value = args[i + 1];
  if (value !== 'on' && value !== 'off') { console.error(`Use: kizzy-relay ${name} on|off`); process.exit(2); }
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  if ((value === 'on') === onMeansFile) fs.writeFileSync(file, `${new Date().toISOString()}\n`, { mode: 0o600 });
  else fs.rmSync(file, { force: true });
  console.log(`${say}: ${value}`);
  process.exit(0);
};
toggle('--auto', path.join(os.homedir(), '.config', 'kizzy', 'relay-auto-off'), false, 'Automatic takeover');

let task;
const resumed = flag('--resume');
if (resumed) {
  const h = JSON.parse(fs.readFileSync(HANDOFF, 'utf8'));
  root = h.cwd;
  task = `Claude was working on this and stopped at its limit. Check git status first, then continue.\n\n${h.task}`;
  console.log(`Resuming in ${root}:\n${h.task.slice(0, 600)}\n`);
} else if (args[0] === '--spec') {
  task = `Build from this spec. Check each requirement with a run before saying it is done.\n\n${fs.readFileSync(args[1], 'utf8')}`;
} else task = args.join(' ').trim();
if (!task) { console.error('Say what to do: kizzy-relay "task"  (or --spec, --resume, --status, --reset)'); process.exit(2); }

/* the app's saved settings live with Kizzy, whichever project is being worked on */
const router = relay({ root: HOME, onlyDeepseek, onRoute: (r) => console.log(`[route] ${r.id}  ${r.model}`) });
let failed = false;
await lead({
  task, root,
  complete: (_id, _model, messages, options) => router.complete(messages, options),
  send: (e) => {
    if (e.type === 'answer') { failed = e.ok === false; console.log(`\n${e.text}\n\nChanged: ${e.changed.join(', ') || 'nothing'}`); }
    else if (e.type !== 'brain') console.log(`[${e.type}] ${String(e.text || e.thought || e.tool || '').slice(0, 200)}`);
  },
}).catch((err) => { failed = true; console.error(err.message); });
if (resumed) spawnSync('notify-send', ['Kizzy relay', failed ? 'Stopped with a problem. Check the log.' : 'Finished the request. Review the changes.']);
process.exit(failed ? 1 : 0);
