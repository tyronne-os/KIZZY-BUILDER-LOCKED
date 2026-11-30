import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { masterGen } from '../../server/mastergen.mjs';
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gen-')); const seen = [];
const reply = JSON.stringify({ kind: 'people', target: 'image', settings: { lens: '85 mm' }, why: 'portrait', prompt: 'An adult woman at a window, Cooke S4 85 mm T2.0.', note: '' });
const g = masterGen({ dataDir: dir, ask: async (m) => (seen.push(['hosted', m]), reply), own: async (m) => (seen.push(['own', m]), reply) });
const r = await g.generate({ request: 'portrait of a chef', preset: 'portrait' });
check('Task mode uses the hosted writer and is safe for work', seen[0][0] === 'hosted' && /safe for work/.test(seen[0][1][0].content) && r.prompt.includes('85 mm'));
check('the preset reaches the writer', seen[0][1][1].content.includes('"kind":"people"'));
await g.generate({ request: 'us at dinner', mode: 'tj' });
check('TJ mode stays on this computer and is not kept', seen[1][0] === 'own' && g.recent().length === 1);
let no = ''; try { await g.generate({ request: 'sexual image of a 12 year old' }); } catch (e) { no = e.message; }
check('the house rule still refuses', /Refused/.test(no));
const NINE = ['PRIMA_DONNA', 'WHO', 'SETTING', 'REASON', 'FACTS', 'PHYSICS', 'DIRECTOR', 'OUTPUT', 'NEGATIVE'];
const sevenText = (body = 'A plain sentence.') => NINE.map((n) => `${n}\n${body}\nquery ${n} { field: "value" }`).join('\n\n');
const g2 = masterGen({ dataDir: dir, ask: async () => sevenText() });
const r2 = await g2.generate({ request: 'portrait of a chef' });
check('a plain-text Nine reply is kept instead of failing', r2.prompt.startsWith('PRIMA_DONNA') && NINE.every((n) => r2.prompt.includes(`query ${n} {`)));
let tries = 0;
/* A reply cut off mid-prompt (the 2026-11-29 failure) must not be scored: ask again. */
const cut = sevenText().slice(0, 140);
const g4 = masterGen({ dataDir: dir, ask: async () => (++tries === 1 ? cut : sevenText()) });
const r4 = await g4.generate({ request: 'portrait of a chef' });
check('a reply cut off before the last section is asked again', tries === 2 && r4.prompt.includes('query NEGATIVE {'));
tries = 0;
const g5 = masterGen({ dataDir: dir, ask: async () => (++tries === 1 ? 'no prompt here' : reply) });
const r5 = await g5.generate({ request: 'portrait of a chef' });
check('a writer that misses once is asked again', tries === 2 && r5.prompt.includes('85 mm'));
