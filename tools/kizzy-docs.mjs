#!/usr/bin/env node
/* kizzy-docs: runs after an update. Refreshes the code graph, writes instructional change notes into the handoff
   and the owner's manual for every commit not yet written up, and syncs the Framework node into Neocortex.
   The writer is one of TJ's relay routes and gets text only: it cannot run commands or edit files itself.
   If no route answers, the plain commit list is written, so nothing is lost. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { git, stamp, KEY_RE, FILE_RE } from './kizzy-version.mjs';
import { relay } from '../server/relay.mjs';
import { redact } from '../server/lead.mjs';
import { syncFramework } from './kizzy-neocortex.mjs';

const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPLIT = '=== MANUAL ===';
const ASK = `You write the records of a software project in verbose, plain, instructional language. From the commits and diff given, write two parts.
Part 1, for the handoff: what changed and why, how to continue, and a briefing "Error loops, debugging and lessons" using only problems visible in what you were given (symptom, cause, fix, how to avoid). If none are visible, say so.
Then a line containing only ${SPLIT}
Part 2, for the owner's manual: for each new or changed feature, what it is, exact steps to use it, expected result and cost if stated. If nothing a user can use changed, say so.
Use ### headings. Do not invent features, results or prices. Do not add policies, warnings or checklists. Never use the word "AI".`;

export function pending(root, last) {
  const known = last && (() => { try { git(root, 'cat-file', '-e', `${last}^{commit}`); return true; } catch { return false; } })();
  const range = known ? `${last}..HEAD` : 'HEAD~1..HEAD';
  const commits = git(root, 'log', '--format=%h %s', range);
  if (!commits) return null;
  const skip = [':(exclude)docs/CHANGELOG.md', ':(exclude)VERSION', ':(exclude)beryl-vanity/HANDOFF.md', ':(exclude)docs/KIZZY_OWNERS_MANUAL.md', ':(exclude)data'];
  const files = git(root, 'diff', '--name-only', range, '--', '.', ...skip).split('\n').filter((f) => f && !FILE_RE.test(f));
  if (!files.length) return null;
  const diff = redact(git(root, 'diff', '-U2', range, '--', ...files)).split('\n').filter((l) => !KEY_RE.test(l)).join('\n');
  return { commits, files, diff };
}

export async function docs(root, { complete, graph = true, say = console.log } = {}) {
  const gitDir = path.resolve(root, git(root, 'rev-parse', '--git-dir'));
  const mark = path.join(gitDir, 'kizzy-docs-last');
  const head = git(root, 'rev-parse', 'HEAD');
  const last = fs.existsSync(mark) ? fs.readFileSync(mark, 'utf8').trim() : '';
  if (graph) { try { execFileSync('graphify', ['update', '.'], { cwd: root, stdio: 'ignore', timeout: 600000 }); say('Code graph refreshed.'); } catch { say('Code graph not refreshed.'); } }
  const work = last === head ? null : pending(root, last);
  if (work) {
    let text = '';
    try {
      const ask = complete || relay({ root: HOME, onRoute: (r) => say(`[route] ${r.id}  ${r.model}`) }).complete;
      text = await ask([{ role: 'system', content: ASK }, { role: 'user', content: `Commits:\n${work.commits}\n\nFiles:\n${work.files.join('\n')}\n\nDiff (may be cut):\n${work.diff.slice(0, 60000)}` }], { maxTokens: 6000 });
    } catch (e) { say(`No route wrote the notes: ${e.message.split('\n')[0]}`); }
    const plain = `### Commits\n${work.commits.split('\n').map((c) => `- ${c}`).join('\n')}`;
    const [handoff, manual] = text.replace(/<think>[\s\S]*?<\/think>/g, '').split(SPLIT).map((t) => t.trim());
    const add = (rel, body) => {
      const file = path.join(root, rel);
      if (!body || !fs.existsSync(file)) return;
      fs.appendFileSync(file, `\n## ${stamp()}: change notes up to ${head.slice(0, 7)}\n\n${redact(body)}\n`);
      say(`Updated ${rel}`);
    };
    add('beryl-vanity/HANDOFF.md', handoff || plain);
    add('docs/KIZZY_OWNERS_MANUAL.md', manual || (handoff ? '' : plain));
  } else say('Nothing new to write up.');
  fs.writeFileSync(mark, `${head}\n`);
  try { say(syncFramework(root)); } catch (e) { say(`Neocortex not synced: ${e.message}`); }
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  console.log(`--- ${stamp()}`);
  docs(git(process.cwd(), 'rev-parse', '--show-toplevel')).catch((e) => { console.error(e.message); process.exit(1); });
}
