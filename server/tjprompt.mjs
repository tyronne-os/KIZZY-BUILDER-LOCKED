/* TJ's master prompt generator (2026-11-28 CST): TJ's own templates with swappable parts, filled by dynamicprompts on
   this computer. Nothing leaves the machine. Templates stay in data/tj-prompt (never committed). */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { allowed } from './hollavoice.mjs';

/* Starters show the shape only (subject, action, camera, light, sound). TJ pastes his own over them. */
export const STARTERS = [
  { name: 'Close portrait', template: 'An adult woman {in her thirties|in her forties}, {holding the same pose|turning slowly toward the camera}, {a small knowing smile|a steady look}. {Slow push-in|Locked close-up}, {warm lamplight|soft window light}. Audio: {a quiet room, her breathing|distant jazz, a clock}.' },
  { name: 'Room entrance', template: 'An adult woman walks {into a wood-panelled parlour|down a mahogany staircase}, wearing {a silk gown|a tailored suit}. {Camera follows at shoulder height|Wide shot that closes in}, {evening gold light|candlelight}. Audio: {heels on wood|soft piano}.' },
  { name: 'Talking to camera', template: 'An adult woman, seated, looks into the lens and says "{I have been waiting for you.|Sit down, tell me about your day.}" {Medium close-up|Slow handheld}, {low warm light|morning light}. Audio: her voice, {room tone|rain on the window}.' },
];

export function tjPrompt({ dataDir, root, run = fill }) {
  const file = path.join(dataDir, 'tj-prompt', 'templates.json');
  const list = () => { try { const t = JSON.parse(fs.readFileSync(file, 'utf8')); if (t.length) return t; } catch {} return STARTERS; };

  function save(templates) {
    if (!Array.isArray(templates) || !templates.length || templates.length > 200) throw new Error('keep 1 to 200 templates');
    const clean = templates.map((t) => {
      const name = String(t.name || '').trim().slice(0, 80), template = String(t.template || '').trim().slice(0, 6000);
      if (!name || !template) throw new Error('every template needs a name and its words');
      const no = allowed({ text: `${name}\n${template}` });
      if (no) throw new Error(`"${name}": ${no}`);
      return { name, template };
    });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(clean, null, 2), { mode: 0o600 });
    return clean;
  }

  async function generate(name) {
    const all = list(), t = all.find((x) => x.name === name) || all[Math.floor(Math.random() * all.length)];
    const prompt = await run(t.template, root);
    const no = allowed({ text: prompt });
    if (no) throw new Error(no);
    return { name: t.name, prompt };
  }
  return { list, save, generate };
}

function fill(template, root) {
  return new Promise((resolve, reject) => {
    const c = spawn('/usr/bin/python3', ['-I', path.join(root, 'tools', 'tj-prompt.py'), path.join(root, 'pylibs-prompts')], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    const timer = setTimeout(() => c.kill(), 20000);
    c.stdout.on('data', (d) => { out += d; });
    c.on('error', reject);
    c.on('close', () => {
      clearTimeout(timer);
      try { const r = JSON.parse(out.trim().split('\n').pop()); r.ok ? resolve(r.prompt) : reject(new Error(r.error)); }
      catch { reject(new Error('the prompt generator is not installed: pip install --target pylibs-prompts dynamicprompts')); }
    });
    c.stdin.end(template);
  });
}
