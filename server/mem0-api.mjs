/* Kizzy mem0 routes (2026-12-02 CST): /api/mem0/add and /api/mem0/search.
   Input is checked here, before the bridge is called. Session ids are letters, digits, dash and underscore, 64 max.
   The client is passed in so the route tests can use a stand-in and need no model. */

const SESSION_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function validSessionId(value) {
  return typeof value === 'string' && SESSION_RE.test(value);
}

export function validText(value, max = 2000) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max;
}

/* POST /api/mem0/add { sessionId, text } */
export function handleAdd(client, input) {
  const sessionId = input?.sessionId;
  const text = input?.text;
  if (!validSessionId(sessionId)) return { status: 400, body: { ok: false, error: 'sessionId must be 1-64 letters, digits, dash or underscore' } };
  if (!validText(text)) return { status: 400, body: { ok: false, error: 'text must be 1-2000 characters' } };
  try {
    const out = client.addMemory({ sessionId, text });
    return { status: 200, body: { ok: true, results: out.results || [] } };
  } catch (e) {
    return { status: 503, body: { ok: false, error: String(e.message || e).slice(0, 300) } };
  }
}

/* POST /api/mem0/search { sessionId, query, limit } */
export function handleSearch(client, input) {
  const sessionId = input?.sessionId;
  const query = input?.query;
  const limit = input?.limit === undefined ? 5 : Number(input.limit);
  if (!validSessionId(sessionId)) return { status: 400, body: { ok: false, error: 'sessionId must be 1-64 letters, digits, dash or underscore' } };
  if (!validText(query, 500)) return { status: 400, body: { ok: false, error: 'query must be 1-500 characters' } };
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) return { status: 400, body: { ok: false, error: 'limit must be a whole number 1-20' } };
  try {
    const out = client.searchMemory({ sessionId, query, limit });
    return { status: 200, body: { ok: true, results: out.results || [] } };
  } catch (e) {
    return { status: 503, body: { ok: false, error: String(e.message || e).slice(0, 300) } };
  }
}
