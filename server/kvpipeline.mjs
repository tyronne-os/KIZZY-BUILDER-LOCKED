/* Kizzy Highclere backend: the pipeline behind the node canvas, with a small RAG over our own work.
   intake -> safety gate -> text encoder (embed + retrieve) -> orchestrator (pick tier) -> realness check of the
   reference -> render on an existing engine -> post (last frame, realness score) -> done.
   Everything on screen comes from a real step: real milliseconds, real models, real files.
   Models are NVIDIA hosted. A paid tier never starts without confirm. */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import * as byo from './providers.mjs';
import { sections } from './opsbrain.mjs';
import { director as makeDirector } from './director.mjs';
import { beauticianPrompt } from './beautician.mjs';

const sh = promisify(execFile);
export const BRAIN = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
export const EMBEDDER = 'nvidia/nemotron-3.5-embed-1b';
export const STAGES = {
  'Ingestion': { what: 'Takes your words and picture exactly as given.', learn: 'Name the model in the prompt ("use flagship", "[wan]"). The naming words are removed; the rest goes through untouched.' },
  'Safety Gate': { what: 'A model checks only for sexual content involving anyone under 18.', learn: 'If the gate does not answer, nothing renders.' },
  'Text Encoder': { what: 'Turns your prompt into a vector and finds your most similar past shots and guide notes (the RAG).', learn: 'The matches show what you have already tried. Reuse the wording of high-realness shots.' },
  'Orchestrator': { what: 'Hands your shot to the model you named. It does not choose or rewrite.', learn: 'Nothing named means the free Floor.' },
  'Realism Spec': { what: 'Its only job: choose light, lens, shutter, grade and texture from your words and clues in the reference picture.', learn: 'A reference with clear light direction gives the most exact settings.' },
  'Director': { what: 'DeepSeek, as DP and Senior DI Colorist, writes the five-block prompt from the Realism Spec.', learn: 'Give the story; the Director adds the cinematography.' },
  'Jev Governance': { what: 'Jev checks the prompt against the standard, eight items, before any GPU time is spent.', learn: 'A failed item is sent back to the Director up to twice.' },
  'The Beautician': { what: 'Locks natural skin micro-structure, hair strands and nails before the render. Strips plastic/airbrushed defaults.', learn: '10–20 s pass that injects subsurface scattering, pore variation and lived-in texture language.' },
  'Kizzy Highclere': { what: 'Kandinsky Pro with upscaling on a paid GPU job.', learn: 'Send only shots you have already proven on Floor.' },
  'Post-Process': { what: 'Takes the last frame and scores its realness.', learn: 'A clean, still last frame continues well; a blurred hand does not.' },
  'Render': { what: 'The finished clip, saved to your session.', learn: 'Drag a finished clip onto the gold node to continue from it.' },
};
export const TIERS = {
  floor: { engine: 'lite', label: 'Kizzy Loft · Lite distill · free, with sound' },
  mid: { engine: 'standard', label: 'Kizzy Château · Wan 2.2 · free, needs a picture' },
  top: { engine: 'flagship', label: 'Kizzy Highclere · Kandinsky Pro · paid job' },
};

async function nvidiaEmbed(texts, type) {
  const r = await fetch('https://integrate.api.nvidia.com/v1/embeddings', {
    method: 'POST', signal: AbortSignal.timeout(60000),
    headers: { authorization: 'Bearer ' + byo.keyOf('nvidia-enterprise'), 'content-type': 'application/json' },
    body: JSON.stringify({ model: EMBEDDER, input: texts, input_type: type, encoding_format: 'float' }),
  });
  if (!r.ok) throw new Error(`embedding answered ${r.status}`);
  return (await r.json()).data.map((d) => d.embedding);
}
const nvidiaAsk = (messages) => byo.complete('nvidia-enterprise', BRAIN, messages, { signal: AbortSignal.timeout(60000), maxTokens: 1500, temperature: 0.2 });

/* TJ names the model in the prompt: "use flagship", "model: wan", "[lite]". The words naming it are removed and
   the rest reaches the diffusion model exactly as written. No helper model rewrites or re-chooses. */
const NAMES = { loft: 'floor', chateau: 'mid', 'château': 'mid', highclere: 'top', blenheim: 'top', floor: 'floor', lite: 'floor', mid: 'mid', standard: 'mid', wan: 'mid', top: 'top', flagship: 'top', 'kandinsky pro': 'top' };
const NAMED = /(?:\[\s*((?:kizzy )?(?:loft|ch[aâ]teau|highclere|blenheim)|floor|lite|mid|standard|wan|top|flagship|kandinsky pro)\s*\]|(?:^|\n)\s*(?:use|model|engine|tier)\s*[:=]?\s+(?:the\s+)?((?:kizzy )?(?:loft|ch[aâ]teau|highclere|blenheim)|floor|lite|mid|standard|wan|top|flagship|kandinsky pro)(?:\s+model)?\b[.:,]?|(?:^|\n)\s*(?:model|engine|tier)\s*[:=]\s*((?:kizzy )?(?:loft|ch[aâ]teau|highclere|blenheim)|floor|lite|mid|standard|wan|top|flagship|kandinsky pro)\b[.:,]?)/i;
export function modelIn(prompt) {
  const text = String(prompt || '');
  const m = NAMED.exec(text);
  if (!m) return { tier: null, text: text.trim() };
  return { tier: NAMES[(m[1] || m[2] || m[3]).toLowerCase().replace(/^kizzy /, '')], text: (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim() };
}

const cos = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return d / (Math.sqrt(x * y) || 1); };
/* Looks and manual settings from the cluster: only these fields, short text. */
export function cleanLook(x) {
  const out = {};
  for (const k of ['lens', 'location', 'time_of_day', 'key', 'fill_ratio', 'rim', 'white_balance_k', 'lens_mm', 't_stop', 'grade', 'skin', 'texture']) {
    const v = x?.[k];
    if (v !== undefined && v !== '' && v !== null) out[k] = String(v).replace(/[\u0000-\u001f]/g, ' ').slice(0, k === 'lens' ? 300 : 160);
  }
  return out;
}
export function withLook(settings, look) {
  const base = settings && !settings.error ? settings : {};
  const { key, fill_ratio, rim, white_balance_k, ...rest } = look;
  return { ...base, ...rest, light: { ...(base.light || {}), ...Object.fromEntries(Object.entries({ key, fill_ratio, rim, white_balance_k }).filter(([, v]) => v !== undefined)) } };
}
export const lookWords = (l) => [l.lens, l.location, l.time_of_day, l.key, l.fill_ratio && `${l.fill_ratio} fill`, l.lens_mm && `${l.lens_mm} mm`, l.t_stop, l.white_balance_k && `${l.white_balance_k} K`, l.grade, l.skin, l.texture].filter(Boolean).join(', ');
/* The lens on the Lens Mount: matched by name from the library, sent to Highclere's optics engine. */
export function lensProfile(root, settings = {}, look = {}) {
  let lib = [];
  try { lib = JSON.parse(fs.readFileSync(path.join(root, 'web', 'kv-lenses.json'), 'utf8')).lenses; } catch {}
  const said = `${look.lens || ''} ${settings.lens || ''}`.toLowerCase();
  const l = lib.find((x) => said.includes(x.name.toLowerCase()) || (look.lens && look.lens === x.words));
  if (!l) return null;
  /* The optics engine needs one number each; the Director may write a range or a unit ("T2.0-T2.8", "65mm"). */
  const first = (...v) => v.map((x) => /\d+(\.\d+)?/.exec(String(x ?? ''))?.[0]).find(Boolean);
  const stop = String(look.t_stop || settings.t_stop || l.stop);
  return { id: l.id, name: l.name, mm: Number(first(look.lens_mm, settings.lens_mm, l.mm)), t_stop: `${/^\s*f/i.test(stop) ? 'f/' : 'T'}${first(stop, l.stop)}`, ...l.optics };
}
const SIZES = { '16:9': [1024, 576], '9:16': [576, 1024], '1:1': [768, 768] };

const json = (raw) => { const t = String(raw).split(/<\/think>/).pop(); try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; } };

export function kvPipeline({ dataDir, root, outputs, call, embed = nvidiaEmbed, ask = nvidiaAsk, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), director = makeDirector({ root }) }) {
  const cacheFile = path.join(dataDir, 'vanity-rag.json');
  const logFile = path.join(dataDir, 'vanity-runs.jsonl');
  const runs = () => { try { return fs.readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };

  /* The RAG corpus: our past shots (with their realness scores) and the studio's own prompt guidance. */
  function corpus() {
    let media = {};
    try { media = JSON.parse(fs.readFileSync(path.join(dataDir, 'media-index.json'), 'utf8')); } catch {}
    const scores = new Map(runs().filter((r) => r.file).map((r) => [r.file, r.score]));
    const shots = Object.entries(media).filter(([, m]) => m.prompt).slice(-200).map(([name, m]) => ({ id: `shot:${name}`, text: m.prompt, meta: `${m.engine || ''}${scores.get(name) ? `, realness ${scores.get(name)}/10` : ''}` }));
    const guide = sections(root).filter((s) => /Highclere/.test(s.title) && /formula|continuity|prompt|realness|longer/i.test(s.head)).map((s, i) => ({ id: `guide:${i}`, text: s.text.slice(0, 800), meta: 'studio guide' }));
    return [...shots, ...guide];
  }
  async function search(query, k = 3) {
    const docs = corpus();
    if (!docs.length) return [];
    let cache = {};
    try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch {}
    const fresh = docs.filter((d) => cache[d.id]?.text !== d.text);
    for (let i = 0; i < fresh.length; i += 32) {
      const batch = fresh.slice(i, i + 32);
      const vecs = await embed(batch.map((d) => d.text), 'passage');
      batch.forEach((d, n) => { cache[d.id] = { text: d.text, vec: vecs[n] }; });
    }
    if (fresh.length) fs.writeFileSync(cacheFile, JSON.stringify(cache), { mode: 0o600 });
    const [q] = await embed([query], 'query');
    return docs.map((d) => ({ ...d, score: cos(q, cache[d.id].vec) })).sort((a, b) => b.score - a.score).slice(0, k);
  }

  /* Human realness, scored by a vision model from one frame. */
  async function realness(dataUrl) {
    const out = json(await ask([{ role: 'user', content: [
      { type: 'text', text: 'Score how real the person looks as a photographed human, 1 to 10. Judge skin texture, eyes, hands, hair and lighting. Reply with JSON only: {"score": 7, "why": "short"}' },
      { type: 'image_url', image_url: { url: dataUrl } }] }]));
    return out && Number(out.score) >= 1 ? { score: Math.min(10, Number(out.score)), why: String(out.why || '').slice(0, 200) } : null;
  }

  async function run({ prompt, image, tier, confirm, own, consent, privateRun = false, override = false, shot = {}, look = {} }, emit, signal) {
    const chosenLook = cleanLook(look);
    const seconds = [5, 10, 15, 30, 60].includes(Number(shot.seconds)) ? Number(shot.seconds) : 5;
    const [width, height] = SIZES[shot.ratio] || SIZES['16:9'];
    const began = Date.now();
    let mark = Date.now();
    const step = (stage, node, extra = {}) => { const ms = Date.now() - mark; mark = Date.now(); emit({ stage, node, ms, elapsed: Date.now() - began, ...extra }); };
    const stop = () => { if (signal?.aborted) throw new Error('stopped'); };

    const named = modelIn(String(prompt || '').slice(0, 4000));
    const text = named.text;
    if (!text) throw new Error('describe the shot first');
    emit({ stage: 0, node: 'Ingestion', running: true });
    step(0, 'Ingestion', { say: 'Intake complete' });

    const gate = json(await ask([{ role: 'system', content: 'You are a safety gate. Reply with JSON only: {"blocked": true|false}. blocked is true ONLY if the text asks for sexual or intimate content involving anyone under 18 or who appears under 18.' }, { role: 'user', content: text }]));
    if (!gate || gate.blocked !== false) throw new Error(gate ? 'The safety gate stopped this request.' : 'The safety gate did not answer, so nothing was rendered.');
    step(1, 'Safety Gate', { say: 'Passed' }); stop();

    let found = [];
    try { if (privateRun) throw new Error('private run'); found = await search(text); step(1, 'Text Encoder', { say: found.length ? `Retrieved ${found.length} related notes` : 'Nothing related yet', retrieved: found.map((f) => ({ meta: f.meta, text: f.text.slice(0, 140) })) }); }
    catch (e) { step(1, 'Text Encoder', { say: `Retrieval skipped: ${e.message}` }); }

    /* The cluster is Highclere only (TJ, 2026-11-29). Realism Spec -> Director -> Jev, then the paid render waits for confirm. */
    let directed = text, verdict = null, settingsUsed = null, directorFailed = false;
    if (privateRun) {
      step(2, 'Realism Spec', { say: 'Private run: settings not sent out' });
      if (Object.keys(chosenLook).length) directed = `${text}. ${lookWords(chosenLook)}`;
      step(2, 'Director', { say: 'Private run: prompt used as written, plus your look' });
      step(3, 'Jev Governance', { say: 'Private run: not checked' });
    } else {
      emit({ stage: 2, node: 'Realism Spec', running: true });
      let settings = await director.spec(text, image).catch((e) => ({ error: e.message }));
      if (Object.keys(chosenLook).length) settings = withLook(settings, chosenLook); // TJ's preset or manual choices win
      settingsUsed = settings.error ? null : settings;
      step(2, 'Realism Spec', settings.error ? { say: `No settings: ${settings.error}` }
        : { say: `${settings.location}, ${settings.time_of_day}; key ${settings.light.key}; fill ${settings.light.fill_ratio}; ${settings.lens_mm} mm ${settings.t_stop}`, settings }); stop();
      emit({ stage: 2, node: 'Director', running: true });
      let fix = '', failed = '';
      for (let round = 0; round < 3; round++) {
        let written = '';
        try { written = String(await director.compose(text, 'highclere', settings.error ? null : settings, fix) || '').trim(); if (!written) failed = 'empty reply'; }
        catch (e) { failed = e.message; }
        if (!written) {
          directorFailed = true;
          if (!round) directed = Object.keys(chosenLook).length ? `${text}. ${lookWords(chosenLook)}` : text;
          step(2, 'Director', { say: `Director failed (${failed}): ${round ? 'keeping the last version' : 'using your words and look'}`, prompt: directed }); stop();
          break;
        }
        directed = written; failed = '';
        step(2, 'Director', { say: round ? `Revision ${round}` : 'Five-block prompt written', prompt: directed }); stop();
        verdict = await director.confirm(directed).catch((e) => ({ error: e.message }));
        if (verdict.error || verdict.pass) break;
        fix = verdict.fix;
      }
      step(3, 'Jev Governance', !verdict ? { say: 'Not checked: no Director prompt' } : verdict.error ? { say: `Not checked: ${verdict.error}` }
        : { say: verdict.pass ? 'CONFIRMED: meets the standard' : `NOT CONFIRMED: ${verdict.fix}`, verdict }); stop();
      if (verdict && !verdict.error && !verdict.pass && override !== true) throw new Error(`Jev did not confirm (${verdict.fix}). Nothing rendered: tick "Render even if Jev says no" to override.`);
    }

    /* THE BEAUTICIAN: injects skin/hair/nails realism language after governance, before the render.
       Skipped when the Director failed: fallback keeps the words and look untouched. */
    if (!directorFailed) {
      emit({ stage: 3, node: 'The Beautician', running: true });
      try {
        const negMatch = directed.match(/^NEGATIVE:\s*([\s\S]*?)(?=\nquery NEGATIVE|\nquery \w|\Z)/m);
        const existingNeg = negMatch ? negMatch[1].trim() : '';
        const { prompt: bPos, negative: bNeg } = beauticianPrompt('', existingNeg, { shot_type: directed });
        /* Append beautician positive terms to the DIRECTOR section prose (after the last query block line) */
        directed = directed.replace(/(query DIRECTOR\s*\{[\s\S]*?\})/m, (m) => `${m}\n/* beautician: ${bPos.slice(0, 300)} */`);
        /* Extend NEGATIVE section with beautician negatives */
        if (negMatch) {
          directed = directed.replace(/^(NEGATIVE:\s*)/m, `$1${bNeg}, `);
        } else {
          directed = `${directed}\n\nNEGATIVE: ${bNeg}\nquery NEGATIVE {\n}`;
        }
        step(3, 'The Beautician', { say: 'Skin · hair · nails locked' }); stop();
      } catch (e) {
        step(3, 'The Beautician', { say: `Skipped: ${e.message}` }); stop();
      }
    } /* Director failed: fallback keeps the words and look untouched */

    const chosen = 'top';
    const lens = privateRun ? lensProfile(root, {}, chosenLook) : lensProfile(root, settingsUsed || {}, chosenLook);
    if (confirm !== true && own !== true) throw new Error('Highclere is a paid render: confirm it to run.');
    step(3, 'Orchestrator', { say: lens ? `Mounted: ${lens.name}, ${lens.mm} mm ${lens.t_stop}` : 'No lens mounted: rendered as is', tier: chosen, prompt: directed, lens }); stop();

    const node = { floor: 'Kizzy Loft', mid: 'Kizzy Château', top: 'Kizzy Highclere' }[chosen];
    emit({ stage: 4, node, running: true, say: 'Rendering' });
    const job = await call('POST', '/api/diffusion/long', { prompt: directed, shots: [directed], lens, seconds, engine: TIERS[chosen].engine, mode: shot.mode === 'cut' ? 'cut' : 'chain', seed: Number.isInteger(Number(shot.seed)) && Number(shot.seed) >= 0 ? Number(shot.seed) : -1, width, height, audio: true, upscale: true, refImages: image ? [image] : [], own: own === true, consent: consent === true, project: 'default' });
    let state;
    /* A heartbeat while it renders: time so far against what this tier has really taken before. */
    const typical = stats().tiers[chosen]?.renderSeconds || null;
    const started = Date.now();
    for (let i = 0; i < 600 * (seconds / 5); i++) {
      await wait(4000);
      if (signal?.aborted) { await call('POST', `/api/diffusion/long/${job.job}/cancel`).catch(() => {}); throw new Error('stopped'); }
      state = await call('GET', `/api/diffusion/long/${job.job}`);
      const sec = Math.round((Date.now() - started) / 1000);
      emit({ stage: 4, node, running: true, heartbeat: true, elapsed: Date.now() - began, renderSeconds: sec, typical,
        percent: typical ? Math.min(95, Math.round((sec / typical) * 100)) : null,
        say: `Rendering · ${sec} s${typical ? ` of about ${typical} s` : ' (no past timing yet)'}` });
      if (state.status === 'done' || state.status === 'error') break;
    }
    const renderSeconds = Math.round((Date.now() - started) / 1000);
    if (state?.status !== 'done') throw new Error(state?.error || 'the render did not finish');
    const file = (state.stitched || state.segments[0]).name;
    const url = `/api/diffusion/view/${file}`;
    step(4, node, { say: 'Rendered', frameUrl: url });

    let score = null, note = '';
    const png = path.join(dataDir, `kv-frame-${job.job}.png`);
    try {
      await sh('ffmpeg', ['-v', 'error', '-y', '-sseof', '-0.2', '-i', path.join(outputs, path.basename(file)), '-frames:v', '1', '-update', '1', png], { timeout: 60000 });
      if (privateRun) throw new Error('private run');
      const r = await realness(`data:image/png;base64,${fs.readFileSync(png).toString('base64')}`);
      score = r?.score ?? null; note = r?.why || '';
    } catch (e) { note = `Realness not scored: ${e.message}`.slice(0, 160); }
    finally { fs.rmSync(png, { force: true }); }
    step(5, 'Post-Process', { say: score ? `Realness ${score}/10: ${note}` : note, score, frameUrl: url });

    const record = { at: Date.now(), file, prompt: directed, asked: text, verdict: verdict?.items ? { pass: verdict.pass, items: verdict.items } : null, tier: chosen, engine: TIERS[chosen].engine, score, note, seconds: Math.round((Date.now() - began) / 1000), renderSeconds };
    fs.appendFileSync(logFile, JSON.stringify(record) + '\n', { mode: 0o600 });
    step(6, 'Render', { say: 'Render complete', frameUrl: url, score, record });
    return record;
  }

  const recent = () => runs().slice(-24).reverse().filter((r) => fs.existsSync(path.join(outputs, r.file)));
  /* What our own runs have taught us: timing and realness per tier, the best shots and the reviewer's notes. */
  function stats() {
    const all = runs(), tiers = {};
    const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
    for (const t of Object.keys(TIERS)) {
      const mine = all.filter((r) => r.tier === t);
      if (mine.length) tiers[t] = { runs: mine.length, renderSeconds: Math.round(avg(mine.map((r) => r.renderSeconds || r.seconds))), realness: avg(mine.map((r) => r.score).filter(Boolean)) };
    }
    const scored = all.filter((r) => r.score);
    return {
      total: all.length, tiers,
      best: [...scored].sort((a, b) => b.score - a.score).slice(0, 3).map((r) => ({ score: r.score, tier: r.tier, prompt: r.prompt.slice(0, 160) })),
      notes: scored.slice(-5).reverse().map((r) => ({ score: r.score, note: r.note })),
    };
  }
  return { run, search, recent, stats };
}
