#!/usr/bin/env node
/* KIZZY PROTOCOL & STANDARD: checks that a web property has what docs/KIZZY_PROTOCOL_AND_STANDARD.md asks for.
   Engineering only. It reports; it never changes or blocks anything.   kizzy-standard [folder] */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, FILE_RE, KEY_RE } from './kizzy-version.mjs';

export function standard(root) {
  const has = (...names) => names.some((n) => fs.existsSync(path.join(root, n)));
  const read = (n) => { try { return fs.readFileSync(path.join(root, n), 'utf8'); } catch { return ''; } };
  const tracked = (() => { try { return git(root, 'ls-files').split('\n'); } catch { return null; } })();
  const manual = read('docs/KIZZY_OWNERS_MANUAL.md') || read('docs/OWNERS_MANUAL.md') || read('README.md');
  const handoff = read('beryl-vanity/HANDOFF.md') || read('docs/HANDOFF.md') || read('HANDOFF.md');
  const keyed = tracked && (() => { try { return git(root, 'grep', '-lIE', KEY_RE.source.replace(/\\b/g, '')).split('\n').filter((f) => !f.includes('test')); } catch { return []; } })();
  return [
    ['under Git', !!tracked],
    ["owner's manual with an index", /^#{1,3} .*(index|contents)/im.test(manual)],
    ['handoff with lessons', /lessons/i.test(handoff)],
    ['VERSION and change log', has('VERSION') && has('docs/CHANGELOG.md', 'CHANGELOG.md')],
    ['tests', has('tools/tests', 'tests', 'test')],
    ['no key or private file tracked', !!tracked && !tracked.some((f) => FILE_RE.test(f) && !/example|sanitized/.test(f)) && !keyed.length],
  ];
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const root = path.resolve(process.argv[2] || '.');
  const rows = standard(root);
  for (const [name, ok] of rows) console.log(`${ok ? 'meets  ' : 'MISSING'}  ${name}`);
  process.exit(rows.every(([, ok]) => ok) ? 0 : 1);
}
