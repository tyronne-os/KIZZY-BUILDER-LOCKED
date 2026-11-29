/* Kizzy Director (2026-11-29 CST): DP and Senior DI Colorist for Kizzy Vanity, starting with Highclere.
   Two brains, two keys:
   - DeepSeek V4.1 Flash 1017 (Vultr Inference) writes the five-block prompt and reviews frames (it can see images).
   - JEV, TJ's own OpenAI-compatible endpoint, is the governance check: it confirms or rejects against STANDARD.md.
   Keys live in ~/.config/kizzy (mode 600), never in chats, logs or Git. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as byo from './providers.mjs';

const FILE = path.join(os.homedir(), '.config', 'kizzy', 'director.json');
const DEEPSEEK = { base: 'https://api.vultrinference.com/v1', model: 'deepseek-v4.1-flash-1017:free' };
const ITEMS = ['framing', 'environment', 'light', 'camera', 'colorist', 'texture', 'life', 'banned_words'];

const read = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } };
const write = (d) => { fs.mkdirSync(path.dirname(FILE), { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2), { mode: 0o600 }); };

export function parseJson(text) {
  const t = String(text).replace(/<think>[\s\S]*?<\/think>/g, '');
  try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; }
}

export function director({ root, fetchImpl = fetch } = {}) {
  const standard = () => fs.readFileSync(path.join(root, 'beryl-vanity', 'director', 'STANDARD.md'), 'utf8');
  const keys = () => {
    const d = read();
    return {
      deepseek: { ...DEEPSEEK, key: d.deepseekKey || byo.keyOf('vultr-inference') },
      jev: { base: String(d.jevBase || '').replace(/\/$/, ''), model: d.jevModel || '', key: d.jevKey || '' },
    };
  };

  function status() {
    const k = keys();
    return { deepseek: !!k.deepseek.key, jev: !!(k.jev.key && k.jev.base && k.jev.model), jevBase: k.jev.base, jevModel: k.jev.model };
  }

  function setKeys({ deepseekKey, jevKey, jevBase, jevModel }) {
    const d = read();
    const clean = (v) => String(v || '').trim();
    if (clean(deepseekKey)) d.deepseekKey = clean(deepseekKey);
    if (clean(jevKey)) d.jevKey = clean(jevKey);
    if (clean(jevBase)) {
      if (!/^https:\/\/[^\s/]+/.test(clean(jevBase))) throw new Error('the JEV address must start with https://');
      d.jevBase = clean(jevBase);
    }
    if (clean(jevModel)) d.jevModel = clean(jevModel);
    write(d);
    return status();
  }

  async function ask(brain, messages, maxTokens = 3000) {
    if (!brain.key) throw new Error('key missing: type "direct" in the Vanity prompt box to add it');
    const r = await fetchImpl(`${brain.base}/chat/completions`, {
      method: 'POST', signal: AbortSignal.timeout(180000),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${brain.key}` },
      body: JSON.stringify({ model: brain.model, messages, max_tokens: maxTokens, temperature: 0.2 }),
    });
    if (!r.ok) throw new Error(`${brain === keys().jev ? 'JEV' : 'DeepSeek'} answered ${r.status}`);
    return (await r.json()).choices?.[0]?.message?.content || '';
  }

  /* DeepSeek as DP + colorist: rewrite a request into the five-block prompt for the chosen estate. */
  async function compose(request, estate = 'highclere') {
    const k = keys();
    const out = await ask(k.deepseek, [
      { role: 'system', content: `You are the Director of Photography and Senior DI Colorist for Kizzy Vanity, estate ${estate}. Apply this standard exactly:\n\n${standard()}\n\nReply with the finished prompt only: one paragraph, five blocks in order, under 180 words, no headings. Keep the subject, action and setting TJ gave; add only what the standard requires.` },
      { role: 'user', content: String(request).slice(0, 4000) },
    ]);
    return out.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  }

  /* JEV as governance: pass or fail per item. A frame (data URL) is reviewed by DeepSeek first, since it can see. */
  async function confirm(prompt, frame) {
    const k = keys();
    let seen = '';
    if (frame) {
      seen = await ask(k.deepseek, [{ role: 'user', content: [
        { type: 'text', text: 'Describe this frame for a cinematographer: light direction and ratio, highlight clipping, skin texture and undertone, grain, sharpening, eyes, anything waxy or synthetic. Plain facts, under 150 words.' },
        { type: 'image_url', image_url: { url: frame } },
      ] }], 800);
    }
    const raw = await ask(k.jev, [
      { role: 'system', content: `You are the governance officer for Kizzy Vanity. Judge strictly against this standard:\n\n${standard()}\n\nReply with ONE JSON object only: {"pass": true|false, "items": {${ITEMS.map((i) => `"${i}": {"pass": true|false, "note": "short"}`).join(', ')}}, "fix": "one sentence"}` },
      { role: 'user', content: `Prompt:\n${String(prompt).slice(0, 4000)}${seen ? `\n\nWhat the rendered frame shows:\n${seen}` : ''}` },
    ], 1500);
    const verdict = parseJson(raw);
    if (!verdict || typeof verdict.pass !== 'boolean') throw new Error('JEV did not return a verdict');
    verdict.pass = verdict.pass && ITEMS.every((i) => verdict.items?.[i]?.pass !== false);
    return { ...verdict, seen };
  }

  return { status, setKeys, compose, confirm };
}
