// The Relay button's timing, with stand-ins: nothing is started.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { relaySwap, nextTime } from '../../server/relayswap.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
let t = new Date(2026, 10, 29, 14, 0).getTime();
const did = [];
const doing = { swap: async () => (did.push('swap'), 'took over'), back: () => did.push('back'), task: (x) => did.push(`task ${x}`), running: async () => false, note: (a) => did.push(`note ${a}`), dropTimer: async () => {}, tail: () => '' };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swap-'));
const r = relaySwap({ dataDir: dir, root: dir, now: () => t, doing });
const at = (h, m) => { t = new Date(2026, 10, 29, h, m).getTime(); return r.tick(); };

check('reads times as Claude shows them', new Date(nextTime('4:30 pm', t)).getHours() === 16 && new Date(nextTime('9pm', t)).getHours() === 21 && nextTime('soon', t) === null && nextTime('13 pm', t) === null);
await r.act({ action: 'arm', swapAt: '3:00 pm', resetAt: '4:30 pm' });
check('waits for the swap time', !did.includes('swap'));
await at(15, 0);
check('swaps at the swap time', did.includes('swap') && (await r.status()).phase === 'relay');
await at(16, 24); check('quiet before the last 5 minutes', !(await r.status()).ask);
await at(16, 25); check('asks 5 minutes before the reset', (await r.status()).ask && did.some((d) => /5 minutes/.test(d)));
await at(16, 30); check('no answer: Claude is tagged in at the reset', did.includes('back') && (await r.status()).phase === 'off');
did.length = 0; t = new Date(2026, 10, 29, 14, 0).getTime();
await r.act({ action: 'arm', resetAt: '4:30 pm' });
check('an empty swap time swaps now', did.includes('swap'));
await r.act({ action: 'keep' }); await at(17, 0);
check('keep DeepSeek stays past the reset', !did.includes('back') && (await r.status()).phase === 'relay');
await r.act({ action: 'task', text: 'next job' });
check('a next task goes to DeepSeek', did.includes('task next job'));
let no = ''; try { await r.act({ action: 'task', text: '--reset' }); } catch (e) { no = e.message; }
check('a task cannot be a command flag', /Type the task/.test(no));
await r.act({ action: 'tag' }); check('Tag in Claude switches back', did.includes('back'));
