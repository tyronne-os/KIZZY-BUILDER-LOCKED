/* Kizzy Relay: when one route is rate limited, out of credit or retired, take the next one and
   remember to leave the failed one alone for a while. It uses only the keys TJ connected in Kizzy;
   it never reads or forwards the Claude sign-in. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as byo from './providers.mjs';
import { brainCall } from './lead.mjs';

const DIR = path.join(os.homedir(), '.config', 'kizzy');
export const STATE = path.join(DIR, 'relay.json');
export const OWN = path.join(DIR, 'relay-routes.json');

/* DeepSeek first (TJ's pick). The rest are stand-ins so work does not stop. */
export const ROUTES = [
  { id: byo.DEEPSEEK[0], model: byo.DEEPSEEK[1], deepseek: true },
  { id: 'vultr-inference', model: 'deepseek-v4.1-flash-1017', deepseek: true }, // $0.15 in, $0.60 out per million, 2026-11-29
  { id: 'opencode-go', model: 'deepseek-v4.1-flash', deepseek: true },
  { id: 'opencode-zen', model: 'deepseek-v4.1-flash', deepseek: true },
  { id: 'nvidia-enterprise', model: 'nvidia/nemotron-3-ultra-550b-a55b' },
  { id: 'nvidia-enterprise', model: 'minimaxai/minimax-m3.1-flash' },
];

/* TJ's own servers go first: [{"url":"http://127.0.0.1:8000/v1","model":"...","deepseek":true}] */
export function ownRoutes(file = OWN) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).map((r) => ({ ...r, id: 'own' })).filter((r) => r.url && r.model); }
  catch { return []; }
}

export function restFor(message) {
  const status = Number(/answered (\d{3})/.exec(message)?.[1]);
  if (status === 429) return 15 * 60e3;
  if (status === 404 || status === 410) return 24 * 3600e3;
  if (status === 401 || status === 402 || status === 403) return 3600e3;
  if (/is not (connected|set up)/.test(message)) return 0;
  return 2 * 60e3;
}

async function ownCall(route, messages, { signal, maxTokens }) {
  const r = await fetch(`${route.url.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', ...(route.key ? { authorization: `Bearer ${route.key}` } : {}) },
    body: JSON.stringify({ model: route.model, messages, max_tokens: maxTokens, temperature: 0.2, stream: false }),
  });
  if (!r.ok) throw new Error(`own server answered ${r.status}`);
  return (await r.json()).choices?.[0]?.message?.content || '';
}

const read = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(data, null, 2), { mode: 0o600 });
}

export function relay({ root, routes = [...ownRoutes(), ...ROUTES], stateFile = STATE, now = Date.now, onlyDeepseek = false,
  call, onRoute = () => {}, timeoutMs = 120e3 } = {}) {
  const hosted = brainCall(root, { fallback: byo.complete });
  const send = call || ((route, messages, o) => (route.id === 'own' ? ownCall(route, messages, o) : hosted(route.id, route.model, messages, o)));
  const list = routes.filter((r) => !onlyDeepseek || r.deepseek);
  let last = '';

  async function complete(messages, { signal, maxTokens = 8000 } = {}) {
    const failures = [];
    for (const route of list) {
      const name = `${route.id} ${route.model}`;
      const until = read(stateFile)[name]?.until || 0;
      if (until > now()) { failures.push(`${name}: resting ${Math.ceil((until - now()) / 60e3)} min`); continue; }
      try {
        const each = AbortSignal.timeout(timeoutMs);
        const out = await send(route, messages, { signal: signal ? AbortSignal.any([signal, each]) : each, maxTokens });
        if (!out) throw new Error('empty reply');
        if (name !== last) { last = name; onRoute(route); }
        return out;
      } catch (e) {
        if (signal?.aborted) throw e;
        const why = String(e.message).split(':')[0].slice(0, 120);
        failures.push(`${name}: ${why}`);
        const rest = restFor(String(e.message));
        if (rest) write(stateFile, { ...read(stateFile), [name]: { until: now() + rest, why, at: new Date(now()).toISOString() } });
      }
    }
    throw new Error(`No route answered.\n${failures.join('\n')}`);
  }
  return { complete, routes: list };
}
