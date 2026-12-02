/* WO3.1: mem0 round trip on a test session: add, search, get_all, delete_all.
   Runs against the local ollama embedder; store in /tmp so the repo stays clean. */
import assert from 'node:assert';
import os from 'node:os';
import path from 'node:path';

process.env.MEM0_STORE_PATH = path.join(os.tmpdir(), 'mem0-test-roundtrip');
const { addMemory, searchMemory, getAllMemories, clearSession } = await import('../../server/mem0-client.mjs');

const sessionId = `test-roundtrip-${Date.now()}`;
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

try {
  const added = addMemory({ sessionId, text: 'TJ likes short reports with the date and Central time.' });
  check('add returns ok', () => assert.equal(added.ok, true));
  check('add returns one memory', () => assert.equal(added.results.length, 1));

  const found = searchMemory({ sessionId, query: 'how does TJ like reports', limit: 3 });
  check('search returns ok', () => assert.equal(found.ok, true));
  check('search finds the memory', () => assert.ok(found.results.some((r) => String(r.memory).includes('short reports'))));

  const all = getAllMemories({ sessionId });
  check('get_all returns ok', () => assert.equal(all.ok, true));
  check('get_all has the memory', () => assert.ok(all.results.some((r) => String(r.memory).includes('short reports'))));

  const other = searchMemory({ sessionId: `${sessionId}-other`, query: 'how does TJ like reports', limit: 3 });
  check('search is scoped to the session', () => assert.equal(other.results.length, 0));
} finally {
  const cleared = clearSession({ sessionId });
  check('delete_all returns ok', () => assert.equal(cleared.ok, true));
  const after = getAllMemories({ sessionId });
  check('session is empty after delete', () => assert.equal(after.results.length, 0));
}

console.log(failed === 0 ? 'mem0 roundtrip: all pass' : `mem0 roundtrip: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
