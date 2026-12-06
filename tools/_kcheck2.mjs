import * as m from '../server/providers.mjs';
const k = m.keyOf('vultr-inference');
for (const model of ['deepseek-v4.1-flash-1017:free','mimo-v2.6-flash','glm-5.3-flash']) {
  const r = await fetch('https://api.vultrinference.com/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + k, 'content-type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'user', content: 'Say OK' }], max_tokens: 10 }), signal: AbortSignal.timeout(30000) });
  console.log(model, r.status, (await r.text()).slice(0, 120));
}
