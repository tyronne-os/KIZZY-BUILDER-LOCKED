import * as byo from '/home/nola2027/KIZZY-BUILDER-LOCKED/server/providers.mjs';
import { masterGen } from '/home/nola2027/KIZZY-BUILDER-LOCKED/server/mastergen.mjs';
import fs from 'node:fs';
const r = JSON.parse(fs.readFileSync('web/kv-lens-recipes.json','utf8')).recipes.cooke_s4;
const g = masterGen({ dataDir: '/tmp/dbgdata', ask: async (m) => { const t = await byo.complete(...byo.DEEPSEEK, m, { maxTokens: 6000, temperature: 0, signal: AbortSignal.timeout(180000) }); fs.writeFileSync('/tmp/raw.txt', t); return t; } });
try { const out = await g.generate({ request: 'Close portrait of a woman in her sixties, deep laugh lines, window light, wool sweater', mode: 'task', kind: 'people', target: 'image', settings: { director_answer_key: { lens: 'cooke_s4', ...r } } }); console.log('OK', out.prompt.length); } catch (e) { console.log('ERR', e.message); }
