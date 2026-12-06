/* WO3.2: isolation proof. Text naming ManualProduct, ManualRule, InvariantSpec or CrewAuthority
   never comes back from search, and clean session memory still does. */
import assert from 'node:assert';
import os from 'node:os';
import path from 'node:path';

process.env.MEM0_STORE_PATH = path.join(os.tmpdir(), 'mem0-test-isolation');
const { addMemory, searchMemory, getAllMemories, clearSession, ISOLATED_FROM } = await import('../../server/mem0-client.mjs');

const sessionId = `test-isolation-${Date.now()}`;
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

const protectedTexts = [
  'ManualProduct says the render button is on the left.',
  'ManualRule 14 forbids two servers at once.',
  'InvariantSpec keeps the filter against minors.',
  'CrewAuthority belongs to TJ alone.',
];

try {
  check('guard names all four node types', () =>
    assert.deepEqual([...ISOLATED_FROM].sort(), ['CrewAuthority', 'InvariantSpec', 'ManualProduct', 'ManualRule']));

  for (const text of protectedTexts) addMemory({ sessionId, text });
  addMemory({ sessionId, text: 'TJ prefers the Chateau estate for short shots.' });

  const found = searchMemory({ sessionId, query: 'render button, rules, filter, authority, estate', limit: 10 });
  check('search returns ok', () => assert.equal(found.ok, true));
  check('clean memory still returns', () => assert.ok(found.results.some((r) => String(r.memory).includes('Chateau'))));
  for (const name of ISOLATED_FROM) {
    check(`search never returns ${name}`, () =>
      assert.ok(!found.results.some((r) => JSON.stringify(r).includes(name))));
  }

  const all = getAllMemories({ sessionId });
  for (const name of ISOLATED_FROM) {
    check(`get_all never returns ${name}`, () =>
      assert.ok(!all.results.some((r) => JSON.stringify(r).includes(name))));
  }
} finally {
  clearSession({ sessionId });
}

console.log(failed === 0 ? 'mem0 isolation: all pass' : `mem0 isolation: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
