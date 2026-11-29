#!/usr/bin/env node
/* kizzy-spec: spec first, like Kiro, on TJ's own routes (server/relay.mjs). Files live in .kizzy/specs/<name>/.
     kizzy-spec new <name> "idea"    write requirements.md   (read and edit it)
     kizzy-spec design <name>        write design.md
     kizzy-spec tasks <name>         write tasks.md
     kizzy-spec run <name> [--all]   build the next open task; tick it only after a check passed
     kizzy-spec status
   .kizzy/steering.md, if present, is read every time (house style, stack, what not to touch). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { relay } from '../server/relay.mjs';
import { lead } from '../server/lead.mjs';

const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STEPS = {
  new: { file: 'requirements.md', needs: [], ask: 'Write requirements.md: a short goal, then numbered user stories, each with acceptance criteria in the form "WHEN <event> THE SYSTEM SHALL <response>". End with open questions. Do not invent features, policies or checks that were not asked for.' },
  design: { file: 'design.md', needs: ['requirements.md'], ask: 'Write design.md: parts, data, interfaces, error handling and how each requirement is tested. Smallest design that meets the requirements, nothing extra.' },
  tasks: { file: 'tasks.md', needs: ['requirements.md', 'design.md'], ask: 'Write tasks.md: a checklist of small build steps in order, each one line starting "- [ ] ", naming the files, the requirement numbers and the command that proves it works.' },
};

export const nextTask = (text) => /^- \[ \] (.+)$/m.exec(text)?.[1];
export const tick = (text, task) => text.replace(`- [ ] ${task}`, () => `- [x] ${task}`);

export async function spec(argv, { root = process.cwd(), complete, build = lead, say = console.log } = {}) {
  const [cmd, name, ...rest] = argv;
  const base = path.join(root, '.kizzy', 'specs');
  const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
  if (cmd === 'status') {
    for (const n of fs.existsSync(base) ? fs.readdirSync(base) : []) {
      const t = read(path.join(base, n, 'tasks.md'));
      say(`${n}: ${(t.match(/^- \[x\]/gm) || []).length} done, ${(t.match(/^- \[ \]/gm) || []).length} open${t ? '' : ' (no tasks yet)'}`);
    }
    return true;
  }
  if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(name || '') || !(cmd === 'run' || STEPS[cmd])) throw new Error('Use: kizzy-spec new|design|tasks|run <name>   or   kizzy-spec status   (name: lower-case words with dashes)');
  const dir = path.join(base, name);
  const ask = complete || relay({ root: HOME, onRoute: (r) => say(`[route] ${r.id}  ${r.model}`) }).complete;
  const steering = read(path.join(root, '.kizzy', 'steering.md'));

  if (cmd !== 'run') {
    const step = STEPS[cmd];
    const out = path.join(dir, step.file);
    if (fs.existsSync(out)) throw new Error(`${out} already exists: edit it, or move it away to write a new one`);
    const given = step.needs.map((f) => { const t = read(path.join(dir, f)); if (!t) throw new Error(`${f} comes first`); return `### ${f}\n${t}`; });
    const idea = cmd === 'new' ? rest.join(' ').trim() : '';
    if (cmd === 'new' && !idea) throw new Error('say the idea after the name');
    const text = await ask([
      { role: 'system', content: `You are a senior engineer writing a spec. ${step.ask} Reply with the Markdown file only.${steering ? `\n\nProject steering:\n${steering}` : ''}` },
      { role: 'user', content: [idea && `Idea: ${idea}`, ...given].filter(Boolean).join('\n\n') },
    ], { maxTokens: 8000 });
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(out, `${text.replace(/<think>[\s\S]*?<\/think>/g, '').trim()}\n`);
    say(`Wrote ${path.relative(root, out)}. Read it, change what is wrong, then go on.`);
    return true;
  }

  const file = path.join(dir, 'tasks.md');
  const all = rest.includes('--all');
  do {
    const task = nextTask(read(file));
    if (!task) { say(read(file) ? 'Every task is ticked.' : 'No tasks.md yet: run kizzy-spec tasks first.'); return !!read(file); }
    say(`Building: ${task}`);
    let done = false;
    await build({
      task: `Read .kizzy/specs/${name}/requirements.md and design.md${steering ? ' and .kizzy/steering.md' : ''}. Then do only this task and prove it with a run command:\n${task}`,
      root,
      complete: (_id, _model, messages, options) => ask(messages, options),
      send: (e) => { if (e.type === 'answer') { done = e.ok === true; say(`${e.text}\nChanged: ${e.changed.join(', ') || 'nothing'}`); } },
    });
    if (!done) { say('Not ticked: no passing check. Look at the answer, then run again.'); return false; }
    fs.writeFileSync(file, tick(read(file), task));
    say('Ticked.');
  } while (all);
  return true;
}

if (import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  spec(process.argv.slice(2)).then((ok) => process.exit(ok ? 0 : 1), (e) => { console.error(e.message); process.exit(1); });
}
