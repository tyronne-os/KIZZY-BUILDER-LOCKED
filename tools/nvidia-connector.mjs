#!/usr/bin/env node
/* Kizzy NVIDIA connector: a local MCP server (stdio, no packages) for TJ's NVIDIA API key and the
   public NGC catalog. The key stays in Kizzy's providers file and is sent only to NVIDIA. */
import readline from 'node:readline';
import * as byo from '../server/providers.mjs';

const ACCOUNTS = ['nvidia-enterprise', 'nvidia-nim'];
const account = (wanted) => {
  const id = wanted || ACCOUNTS.find((a) => byo.keyOf(a));
  if (!ACCOUNTS.includes(id) || !byo.keyOf(id)) throw new Error('No NVIDIA key is connected in Kizzy (Providers page).');
  return id;
};
const clean = (t) => String(t).replace(/nvapi-[\w-]+/g, '[hidden]');
const str = (description) => ({ type: 'string', description });

const TOOLS = {
  nvidia_models: {
    description: 'List models currently hosted on the NVIDIA API (build.nvidia.com), optionally filtered by name.',
    properties: { filter: str('Part of a model name') },
    run: async ({ filter = '' }) => {
      const r = await fetch(byo.PROVIDERS['nvidia-enterprise'].models, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`NVIDIA answered ${r.status}`);
      const ids = (await r.json()).data.map((m) => m.id).filter((id) => id.toLowerCase().includes(filter.toLowerCase())).sort();
      return ids.length ? `${ids.length} models\n${ids.join('\n')}` : `No hosted model matches "${filter}".`;
    },
  },
  nvidia_chat: {
    description: 'Send one prompt to a model on the NVIDIA API using the connected key. Uses the account\'s credits or rate limit.',
    properties: { model: str('Model id from nvidia_models'), prompt: str('The request'), account: str('nvidia-enterprise or nvidia-nim') },
    required: ['model', 'prompt'],
    run: async ({ model, prompt, account: wanted }) => byo.complete(account(wanted), model, [{ role: 'user', content: prompt }], { signal: AbortSignal.timeout(180000) }),
  },
  nvidia_status: {
    description: 'Check whether the connected key can reach one model right now (a tiny request).',
    properties: { model: str('Model id'), account: str('nvidia-enterprise or nvidia-nim') },
    required: ['model'],
    run: async ({ model, account: wanted }) => {
      const id = account(wanted);
      const from = Date.now();
      try {
        await byo.complete(id, model, [{ role: 'user', content: 'Reply: ok' }], { maxTokens: 64, signal: AbortSignal.timeout(60000) });
        return `${model} answers on ${id} (${Date.now() - from} ms).`;
      } catch (e) { return `${model} does not answer on ${id}: ${e.message}`; }
    },
  },
  ngc_search: {
    description: 'Search the public NGC catalog for containers, models, Helm charts or resources.',
    properties: { query: str('Search words'), type: str('container (default), model, helm-chart or resource') },
    required: ['query'],
    run: async ({ query, type = 'container' }) => {
      const kind = { container: 'CONTAINER', model: 'MODEL', 'helm-chart': 'HELM_CHART', resource: 'RESOURCE' }[type];
      if (!kind) throw new Error('type must be container, model, helm-chart or resource');
      const url = `https://api.ngc.nvidia.com/v2/search/catalog/resources/${kind}?q=${encodeURIComponent(JSON.stringify({ query, page: 0, pageSize: 15 }))}`;
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error(`NGC answered ${r.status}`);
      const found = ((await r.json()).results || []).flatMap((g) => g.resources || []);
      return found.length ? found.map((x) => `${x.resourceId} - ${x.displayName || x.name}: ${(x.description || '').slice(0, 140)}`).join('\n') : 'Nothing found.';
    },
  },
};

const reply = (id, body) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, ...body })}\n`);

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params = {} } = msg;
  if (id === undefined) return;
  if (method === 'initialize') return reply(id, { result: { protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'kizzy-nvidia', version: '1.0.0' } } });
  if (method === 'ping') return reply(id, { result: {} });
  if (method === 'tools/list') return reply(id, { result: { tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: { type: 'object', properties: t.properties, required: t.required || [] } })) } });
  if (method !== 'tools/call') return reply(id, { error: { code: -32601, message: 'Unknown method' } });
  try {
    const tool = TOOLS[params.name];
    if (!tool) throw new Error('Unknown tool');
    reply(id, { result: { content: [{ type: 'text', text: clean(await tool.run(params.arguments || {})) }] } });
  } catch (e) {
    reply(id, { result: { content: [{ type: 'text', text: clean(e.message) }], isError: true } });
  }
});
