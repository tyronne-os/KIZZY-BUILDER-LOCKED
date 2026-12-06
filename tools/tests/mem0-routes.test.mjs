/* WO3.3: /api/mem0/add and /api/mem0/search validate input and scope to the session.
   Uses a stand-in client, so no model is needed. */
import assert from 'node:assert';
import { handleAdd, handleSearch, validSessionId } from '../../server/mem0-api.mjs';

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL ${name}: ${e.message}`);
  }
}

/* Stand-in: records calls, keeps memories per session. */
function standIn() {
  const store = new Map();
  const calls = [];
  return {
    calls,
    addMemory({ sessionId, text }) {
      calls.push(['add', sessionId, text]);
      if (!store.has(sessionId)) store.set(sessionId, []);
      store.get(sessionId).push(text);
      return { ok: true, results: [{ memory: text }] };
    },
    searchMemory({ sessionId, query, limit }) {
      calls.push(['search', sessionId, query, limit]);
      const hits = (store.get(sessionId) || []).filter((t) => t.includes(query)).slice(0, limit);
      return { ok: true, results: hits.map((memory) => ({ memory })) };
    },
  };
}

const client = standIn();

check('session id accepts letters, digits, dash, underscore', () => {
  assert.equal(validSessionId('tj-session_01'), true);
  assert.equal(validSessionId('a'.repeat(64)), true);
});
check('session id refuses empty, long, spaces, slashes', () => {
  assert.equal(validSessionId(''), false);
  assert.equal(validSessionId('a'.repeat(65)), false);
  assert.equal(validSessionId('has space'), false);
  assert.equal(validSessionId('../etc/passwd'), false);
  assert.equal(validSessionId(42), false);
});

check('add refuses a bad session id', () => {
  const out = handleAdd(client, { sessionId: '../x', text: 'hello' });
  assert.equal(out.status, 400);
  assert.equal(out.body.ok, false);
});
check('add refuses empty text', () => {
  assert.equal(handleAdd(client, { sessionId: 's1', text: '   ' }).status, 400);
  assert.equal(handleAdd(client, { sessionId: 's1' }).status, 400);
});
check('add refuses text over 2000 characters', () => {
  assert.equal(handleAdd(client, { sessionId: 's1', text: 'x'.repeat(2001) }).status, 400);
});
check('add passes a good call through', () => {
  const out = handleAdd(client, { sessionId: 's1', text: 'TJ likes short reports' });
  assert.equal(out.status, 200);
  assert.equal(out.body.results.length, 1);
});

check('search refuses a bad session id', () => {
  assert.equal(handleSearch(client, { sessionId: 'bad id', query: 'x' }).status, 400);
});
check('search refuses empty query', () => {
  assert.equal(handleSearch(client, { sessionId: 's1', query: '' }).status, 400);
});
check('search refuses a bad limit', () => {
  assert.equal(handleSearch(client, { sessionId: 's1', query: 'x', limit: 0 }).status, 400);
  assert.equal(handleSearch(client, { sessionId: 's1', query: 'x', limit: 21 }).status, 400);
  assert.equal(handleSearch(client, { sessionId: 's1', query: 'x', limit: 2.5 }).status, 400);
});
check('search defaults the limit to 5', () => {
  handleSearch(client, { sessionId: 's1', query: 'reports' });
  const last = client.calls.filter((c) => c[0] === 'search').pop();
  assert.equal(last[3], 5);
});
check('search is scoped to the session', () => {
  const mine = handleSearch(client, { sessionId: 's1', query: 'reports' });
  const other = handleSearch(client, { sessionId: 's2', query: 'reports' });
  assert.equal(mine.body.results.length, 1);
  assert.equal(other.body.results.length, 0);
});
check('a bridge failure answers 503, not a crash', () => {
  const broken = { addMemory() { throw new Error('bridge down'); }, searchMemory() { throw new Error('bridge down'); } };
  assert.equal(handleAdd(broken, { sessionId: 's1', text: 'x' }).status, 503);
  assert.equal(handleSearch(broken, { sessionId: 's1', query: 'x' }).status, 503);
});

console.log(failed === 0 ? 'mem0 routes: all pass' : `mem0 routes: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
