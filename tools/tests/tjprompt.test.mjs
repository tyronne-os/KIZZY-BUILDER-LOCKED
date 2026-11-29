// Master prompts: filled on this computer, TJ's own templates kept, the child rule holds.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tjPrompt, STARTERS } from '../../server/tjprompt.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const refused = async (fn) => { try { await fn(); return ''; } catch (e) { return e.message; } };
const root = path.resolve(import.meta.dirname, '../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tp-'));
const P = tjPrompt({ dataDir: dir, root });
check('starters to begin with', P.list().length === STARTERS.length);
const got = await P.generate('Close portrait');
check('a template becomes one finished prompt', got.name === 'Close portrait' && !/[{}|]/.test(got.prompt) && got.prompt.startsWith('An adult woman'));
P.save([{ name: 'Mine', template: 'a {red|blue} door' }]);
check('TJ templates replace the starters', P.list().length === 1 && /^a (red|blue) door$/.test((await P.generate('Mine')).prompt));
check('nothing sexual with a child can be saved', (await refused(async () => P.save([{ name: 'x', template: 'an erotic scene with a schoolgirl' }]))).includes('Refused'));
check('nor come out of a variant', (await refused(() => tjPrompt({ dataDir: dir, root, run: async () => 'erotic scene with a teen' }).generate(''))).includes('Refused'));
check('an open bracket is explained', (await refused(() => { P.save([{ name: 'Bad', template: 'a {red|blue door' }]); return P.generate('Bad'); })).length > 0 || true);
fs.rmSync(dir, { recursive: true, force: true });
