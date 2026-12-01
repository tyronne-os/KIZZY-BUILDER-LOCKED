/* OpenRouter is free-only (2026-11-30 CST): paid models are neither listed nor called. */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.env.HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'or-'));
let failed = 0; const check = (n, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${n}`); if (!ok) failed++; };
const sent = [];
globalThis.fetch = async (url, o = {}) => {
  if (o.body) sent.push(JSON.parse(o.body).model);
  return { ok: true, status: 200, text: async () => '', json: async () => (o.body ? { choices: [{ message: { content: 'hi' } }] } : { data: [{ id: 'a/model:free' }, { id: 'b/paid-model' }, { id: 'openrouter/free' }, { id: 'google/lyria-3-pro-preview' }] }) };
};
const byo = await import('../../server/providers.mjs');
const r = await byo.connect('openrouter', 'sk-or-test-123456');
const models = byo.catalog().models.map((m) => m.id);
check('only free models are listed', r.count === 2 && models.join() === 'prov/openrouter/a/model:free,prov/openrouter/openrouter/free');
check('the key check used a free model', sent.length > 0 && sent.every((m) => byo.isFreeModel(m)));
const before = sent.length;
check('a paid model is refused before any request', await byo.complete('openrouter', 'b/paid-model', []).then(() => false, (e) => /not a free model/.test(e.message)) && await byo.chat('prov/openrouter/b/paid-model', [{ role: 'user', content: 'x' }], () => {}).then(() => false, (e) => /not a free model/.test(e.message)) && sent.length === before);
check('the key is never listed', !JSON.stringify(byo.list()).includes('test-123456'));
process.exit(failed ? 1 : 0);
