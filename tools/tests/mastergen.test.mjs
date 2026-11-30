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
