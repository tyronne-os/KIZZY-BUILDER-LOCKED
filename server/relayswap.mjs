/* Rate relay from Kizzy's own page (TJ, 2026-11-29). TJ enters when to swap and when Claude's limit ends.
   At the swap time Kizzy's relay takes over; 5 minutes before the limit ends she asks: tag in Claude, or keep
   DeepSeek. No answer means Claude is tagged in at the reset time. State survives a restart. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';

const WARN_MS = 5 * 60000;
const BIN = path.join(os.homedir(), '.local', 'bin');
const OUT = path.join(os.homedir(), '.local', 'state', 'kizzy-relay');

/* A time as Claude shows it ("4:30 pm", "9pm", "21:30"): the next time the clock reads that. */
export function nextTime(text, now = Date.now()) {
  const m = /^\s*(\d{1,2})(?::(\d\d))?\s*(?:([ap])\.?\s?m\.?)?\s*$/i.exec(String(text || ''));
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  if (min > 59 || (m[3] ? h < 1 || h > 12 : h > 23)) return null;
  if (m[3]) h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0);
  const d = new Date(now);
  d.setHours(h, min, 0, 0);
  if (d.getTime() <= now) d.setDate(d.getDate() + 1);
  return d.getTime();
}

const run = (cmd, args, opts = {}) => new Promise((ok) => execFile(cmd, args, { timeout: 60000, ...opts }, (e, out, err) => ok({ failed: !!e, out: String(out || err || '').trim() })));
const env = () => ({ ...process.env, PATH: `${BIN}:${process.env.PATH}` });

const real = (root) => ({
  swap: async () => (await run('python3', [path.join(os.homedir(), '.claude', 'hooks', 'kizzy-swap.py'), '--now', root])).out,
  /* The relay is stopped and the work saved; kizzy-back tells TJ to return to Claude. */
  back: () => spawn('bash', [path.join(root, 'tools', 'kizzy-back.sh'), '--now'], { detached: true, stdio: 'ignore', env: env() }).unref(),
  task: (text) => {
    fs.mkdirSync(OUT, { recursive: true, mode: 0o700 });
    const log = fs.openSync(path.join(OUT, 'resume.log'), 'a', 0o600);
    spawn(path.join(BIN, 'kizzy-relay'), [text], { cwd: root, detached: true, stdio: ['ignore', log, log], env: env() }).unref();
    fs.closeSync(log);
  },
  running: async () => !(await run('pgrep', ['-f', 'tools/relay.mjs|bin/kizzy-relay'])).failed,
  note: (title, text) => run('notify-send', ['-u', 'critical', title, text]),
  dropTimer: () => run('systemctl', ['--user', 'stop', 'kizzy-back.timer']),
  tail: () => { try { return fs.readFileSync(path.join(OUT, 'resume.log'), 'utf8').slice(-900); } catch { return ''; } },
});

export function relaySwap({ dataDir, root, now = () => Date.now(), doing = real(root) }) {
  const file = path.join(dataDir, 'relay-swap.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { phase: 'off' }; } };
  const write = (s) => { fs.writeFileSync(file, JSON.stringify(s), { mode: 0o600 }); return s; };
  let busy = false;

  async function tick() {
    if (busy) return;
    busy = true;
    try {
      let s = read();
      if (s.phase === 'armed' && now() >= s.swapAt) {
        write({ ...s, phase: 'swapping' });
        const said = await doing.swap();
        s = write({ ...s, phase: 'relay', said });
        doing.note('Kizzy swapped to the relay', said || 'DeepSeek has the work.');
      }
      if (s.phase === 'relay' && s.choice !== 'keep' && !s.warned && now() >= s.resetAt - WARN_MS) {
        s = write({ ...s, warned: true });
        doing.note('5 minutes: Claude is almost back', 'Open Kizzy: tag in Claude, or keep DeepSeek?');
      }
      if (s.phase === 'relay' && s.choice !== 'keep' && now() >= s.resetAt) { write({ phase: 'off', said: 'Claude is tagged in.' }); doing.back(); }
    } finally { busy = false; }
  }

  async function act({ action, swapAt, resetAt, text } = {}) {
    const s = read();
    if (action === 'arm') {
      const reset = nextTime(resetAt, now());
      if (!reset) throw new Error('Type the reset time as Claude shows it, for example 4:30 pm.');
      let swap = now();
      if (String(swapAt || '').trim()) {
        swap = nextTime(swapAt, now());
        if (!swap) throw new Error('I could not read the swap time.');
        if (swap >= reset) throw new Error('The swap time must come before the reset time.');
      }
      await doing.dropTimer();
      write({ phase: 'armed', swapAt: swap, resetAt: reset });
      await tick();
    } else if (action === 'cancel') write({ phase: 'off' });
    else if (action === 'tag') { write({ phase: 'off', said: 'Claude is tagged in.' }); doing.back(); }
    else if (action === 'keep') write({ ...s, phase: 'relay', choice: 'keep' });
    else if (action === 'task') {
      const t = String(text || '').trim().slice(0, 4000);
      if (!t || t.startsWith('-')) throw new Error('Type the task first.');
      if (s.phase !== 'relay') throw new Error('The relay does not have the work yet.');
      if (await doing.running()) throw new Error('DeepSeek is still on the last one. Wait for it to finish.');
      doing.task(t);
    } else throw new Error('unknown action');
    return status();
  }

  async function status() {
    const s = read();
    return { ok: true, ...s, now: now(), ask: s.phase === 'relay' && !!s.warned && s.choice !== 'keep', running: await doing.running(), log: s.phase === 'relay' ? doing.tail() : '' };
  }

  return { tick, act, status };
}
