/* WO3.4: mem0 config and store path hold no outside hub address; the store lives outside the repo. */
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const src = fs.readFileSync(path.join(repo, 'server/mem0-client.mjs'), 'utf8');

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

/* Outside hub addresses: the public model hubs and their download hosts. */
const HUB_PATTERNS = [/huggingface\.co/i, /hf\.co\//i, /cdn-lfs/i, /openai\.com/i, /anthropic\.com/i, /api\.mem0\.ai/i, /mem0\.ai/i];

check('client source holds no outside hub address', () => {
  for (const re of HUB_PATTERNS) assert.ok(!re.test(src), `found ${re}`);
});
check('client source holds no two-letter word', () => {
  assert.ok(!/\bAI\b/.test(src));
});
check('embedder and model point at the local endpoint', () => {
  assert.ok(/127\.0\.0\.1:11434/.test(src));
  assert.ok(/nomic-embed-text/.test(src));
});
check('telemetry is off', () => assert.ok(/MEM0_TELEMETRY: 'False'/.test(src)));
check('input goes in on stdin, not through shell quotes', () => {
  assert.ok(/input,/.test(src));
  assert.ok(!/execSync|exec\(/.test(src));
});

const { STORE_PATH } = await import('../../server/mem0-client.mjs');
check('store path is outside the repository', () => {
  const rel = path.relative(repo, STORE_PATH);
  assert.ok(rel.startsWith('..') || path.isAbsolute(rel) === false && rel.startsWith('..'), `store ${STORE_PATH} is inside ${repo}`);
  assert.ok(!STORE_PATH.startsWith(repo + path.sep), `store ${STORE_PATH} is inside ${repo}`);
});
check('store path is under the home folder', () => assert.ok(STORE_PATH.startsWith(process.env.HOME || '/home')));

console.log(failed === 0 ? 'mem0 config: all pass' : `mem0 config: ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
