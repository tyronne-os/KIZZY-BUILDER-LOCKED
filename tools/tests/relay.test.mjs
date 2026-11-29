import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { relay, restFor } from '../../server/relay.mjs';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${name}`); if (!ok) failed++; };

const stateFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'relay-')), 'state.json');
const routes = [{ id: 'a', model: 'deep', deepseek: true }, { id: 'b', model: 'stand-in' }];
let clock = 1000, calls = [];
const call = async (r) => { calls.push(r.id); if (r.id === 'a') throw new Error('A answered 429: slow down'); return 'ok'; };
const make = (extra) => relay({ root: '.', routes, stateFile, now: () => clock, call, ...extra });

check('a rate limited route hands over to the next', await make().complete([]) === 'ok' && calls.join() === 'a,b');
calls = [];
await make().complete([]);
check('the limited route rests, even for a new process', calls.join() === 'b');
calls = []; clock += 16 * 60e3;
await make().complete([]);
check('it is tried again after the rest', calls.join() === 'a,b');
const only = await make({ onlyDeepseek: true }).complete([]).then(() => '', (e) => e.message);
check('only-deepseek never uses a stand-in', /No route answered/.test(only) && !/stand-in/.test(only));
check('retired models rest a day, missing keys do not rest', restFor('X answered 410: gone') === 86400e3 && restFor('HF is not connected') === 0);
process.exit(failed ? 1 : 0);
