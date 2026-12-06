/* TJ's live call on our own machines: mic -> pause detection -> local speech to text -> her model -> local voice.
   Same messages as the hosted call (voice-space/app.py), so the Kizzy Live panel plays both the same way.
   Every address is 127.0.0.1: ears :8097, voice :8096, her model on this computer or through our own tunnel.
   Nothing said here is logged. */
import fs from 'node:fs';
import path from 'node:path';
import { persona } from './local-memory.mjs';

const SR = 16000;
const EARS = 'http://127.0.0.1:8097';
const VOICE = 'http://127.0.0.1:8096';
const OWN_MODEL = /^http:\/\/127\.0\.0\.1:(11434|18434)\/v1$/;
const END_SILENCE_MS = 700;
const MIN_SPEECH_MS = 300;
const MAX_SPEECH_MS = 20000;
const NOISE_WORDS = /^(thank you|thanks for watching|you)\.?$/i;

/* This laptop reads about 50 tokens a second, so a call carries only the heart of her (about 800 tokens), and it
   never changes during the call so the model can reuse what it has already read. */
export function callSystem(neocortexFile, skillsDir) {
  let who = {};
  try { who = JSON.parse(fs.readFileSync(neocortexFile, 'utf8')).sections?.whoAmI || {}; } catch {}
  let voice = '';
  try { voice = fs.readFileSync(path.join(skillsDir, 'persona', 'voice.md'), 'utf8').trim(); } catch {}
  return [
    'You are Kizzy. Speak as her, in first person.',
    String(who.selfImage || '').slice(0, 800),
    persona(skillsDir, 'tj', { stable: true }).slice(0, 2000),
    voice.slice(0, 1200),
    'This is a live voice call. Everything you write is spoken aloud. Answer in one or two short sentences.',
  ].filter(Boolean).join('\n\n');
}

/* Keep the start of the history still for as long as possible: drop old turns in one block, not one per turn. */
export function trimHistory(history, keep = 12) {
  if (history.length > keep) history.splice(0, history.length - Math.ceil(keep / 3));
  while (history.length && history[0].role !== 'user') history.shift();
  return history;
}

/* Split off a speakable piece: a sentence, or an early comma on the first one so she starts sooner. */
export function nextPiece(buf, first) {
  let m = buf.match(/[.!?…]+["')\]]*\s/);
  if (m) return [buf.slice(0, m.index + m[0].length), buf.slice(m.index + m[0].length)];
  const from = first ? 24 : 120;
  m = buf.slice(from).match(/[,;:]\s/);
  if (!m) return ['', buf];
  const end = from + m.index + m[0].length;
  return [buf.slice(0, end), buf.slice(end)];
}

const spoken = (t) => String(t).replace(/\*[^*]*\*|\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[#_`>|*"]/g, '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s+/g, ' ').trim();

export function wavOf(chunks) {
  const data = Buffer.concat(chunks);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

function seconds(wav) {
  const rate = wav.length > 44 ? wav.readUInt32LE(28) : 0;
  return rate ? (wav.length - 44) / rate : 0;
}

/* Pause detection by loudness. While she is talking it takes a clearly louder, longer sound to cut in, so her own
   voice from the speakers does not interrupt her. */
export function listener({ onStart, onEnd, playing }) {
  let floor = 0.008, talking = false, loudMs = 0, silentMs = 0, speechMs = 0, speech = [], pre = [];
  return (frame) => {
    const n = frame.length >> 1;
    if (!n) return;
    let sum = 0;
    for (let i = 0; i < n; i++) { const v = frame.readInt16LE(i * 2) / 32768; sum += v * v; }
    const rms = Math.sqrt(sum / n), ms = (n / SR) * 1000;
    const busy = playing();
    const need = busy ? Math.max(0.045, floor * 6) : Math.max(0.012, floor * 3);
    if (!talking) {
      if (!busy) floor = floor * 0.97 + Math.min(rms, 0.05) * 0.03;
      pre.push(frame);
      if (pre.length > 8) pre.shift();
      loudMs = rms > need ? loudMs + ms : 0;
      if (loudMs >= (busy ? 250 : 120)) { talking = true; speech = pre; pre = []; speechMs = loudMs; silentMs = 0; loudMs = 0; onStart(); }
      return;
    }
    speech.push(frame);
    if (rms > Math.max(0.012, floor * 3)) { speechMs += ms + silentMs; silentMs = 0; } else silentMs += ms;
    if (silentMs >= END_SILENCE_MS || speechMs >= MAX_SPEECH_MS) {
      talking = false;
      const heard = speech; speech = [];
      onEnd(speechMs >= MIN_SPEECH_MS ? wavOf(heard) : null);
    }
  };
}

/* TJ's break words (2026-11-29). The name is matched loosely: the ears spell it several ways. */
const BREAK = /^(?:(?:hey|ok|okay) )?(?:k\w+ )?(?:take|tap) a break$/;
const BACK = /\bwelcome back sweet/;

/* brain(): { baseUrl, model, system, maxTokens, keep }. allowed(): the house refusal rule (server/hollavoice.mjs). */
export function tjCall(client, { hostedOk = false, brain, allowed, heard = () => {}, touch = () => {}, wake = {}, speak = null, ears = EARS, voice = VOICE, fetchImpl = fetch, waitMs = 90000 }) {
  let mind = null, history = [], reply = null, listen = null, utterance = 0, starting = false;
  let playUntil = 0, sent = [];
  const closed = new AbortController();
  const send = (o, audio) => {
    if (client.readyState !== 1) return;
    client.send(JSON.stringify(o));
    if (audio) client.send(audio, { binary: true });
  };
  const playing = () => !!reply || Date.now() < playUntil;
  const signal = (ms, other) => AbortSignal.any([closed.signal, AbortSignal.timeout(ms), ...(other ? [other] : [])]);

  /* Keep only what had started to play when he cut in. */
  function settle() {
    if (!sent.length) return;
    const text = sent.filter((p) => p.at <= Date.now()).map((p) => p.text).join(' ');
    if (text) history.push({ role: 'assistant', content: text });
    sent = [];
  }
  function interrupt() {
    if (!playing()) return;
    reply?.abort();
    reply = null;
    settle();
    playUntil = 0;
    send({ type: 'interrupt' });
  }

  async function healthy(url, name, start) {
    const until = Date.now() + waitMs;
    let woke = false;
    for (;;) {
      let up = false; // answering but still loading: wait, do not start a second one
      try {
        const h = await (await fetchImpl(`${url}/health`, { signal: signal(3000) })).json();
        up = true;
        if (h.ok !== false) return;
        if (h.error) throw Object.assign(new Error(`${name}: ${h.error}`), { final: true });
      } catch (e) { if (e.final) throw e; }
      if (closed.signal.aborted || Date.now() > until || !start) throw new Error(`${name} is not running`);
      if (!woke && !up) { woke = true; start(); send({ type: 'status', message: `Starting ${name}…` }); }
      await new Promise((ok) => setTimeout(ok, 1000));
    }
  }

  const chat = (messages, extra, abort) => fetchImpl(`${mind.baseUrl}/chat/completions`, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(mind.headers || {}) }, signal: abort,
    body: JSON.stringify({ model: mind.model, messages, temperature: 0.8, ...(mind.headers ? {} : { reasoning_effort: 'none', frequency_penalty: 0.7, presence_penalty: 0.4, repeat_penalty: 1.18 }), ...extra }),
  });

  let expert = '', resting = false;

  async function voiceOf(words, abort) {
    /* Task mode may speak with its own voice; if that fails, or in any other mode, the laptop voice speaks. */
    const own = speak ? await speak(words, expert).catch((e) => { console.warn(`[call voice] ${e.message}`); return null; }) : null;
    if (own) return own;
    const r = await fetchImpl(`${voice}/tts`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: words }), signal: abort });
    if (!r.ok) throw new Error(`her voice answered ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  }
  /* A fixed line, without her model. */
  async function announce(words) {
    const audio = await voiceOf(words, signal(60000));
    playUntil = Math.max(Date.now(), playUntil) + seconds(audio) * 1000;
    send({ type: 'audio', text: words }, audio);
    send({ type: 'turn_end', text: '' });
  }
  async function begin(msg) {
    expert = String(msg.expert || '');
    await healthy(ears, 'her ears', wake.ears);
    await healthy(voice, 'her voice', wake.voice);
    mind = brain();
    /* Only a call that is not TJ mode may use a hosted model, and only NVIDIA's. TJ's route never sets hostedOk. */
    const nvidia = hostedOk && mind.baseUrl === 'https://integrate.api.nvidia.com/v1';
    if (!nvidia && !OWN_MODEL.test(mind.baseUrl || '')) throw new Error('TJ mode runs only on our own machines');
    history = trimHistory((Array.isArray(msg.history) ? msg.history : [])
      .filter((m) => ['user', 'assistant'].includes(m?.role) && m.content)
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 400) })), mind.keep);
    send({ type: 'status', message: 'Waking her mind…' });
    /* Read her once now, so the first spoken turn is not the one that waits. */
    const r = await chat([{ role: 'system', content: mind.system }, ...history, { role: 'user', content: '.' }], { max_tokens: 1, stream: false }, signal(280000));
    if (!r.ok) throw new Error(`her model answered ${r.status}`);
    await r.arrayBuffer();
    listen = listener({
      playing,
      onStart: () => { utterance += 1; touch(); interrupt(); send({ type: 'listening' }); },
      onEnd: (wav) => { hear(wav, utterance).catch((e) => send({ type: 'error', message: String(e.message || e) })); },
    });
    send({ type: 'ready' });
  }

  async function hear(wav, mine) {
    const ended = Date.now();
    if (!wav) return send({ type: 'status', message: 'Listening…' });
    const r = await fetchImpl(`${ears}/stt`, { method: 'POST', body: wav, signal: signal(60000) });
    const d = await r.json();
    if (!r.ok) throw new Error(`her ears: ${d.error || r.status}`);
    const text = String(d.text || '').trim();
    if (mine !== utterance || closed.signal.aborted) return;
    if (!text || /^\W*$/.test(text) || NOISE_WORDS.test(text)) return send({ type: 'status', message: 'Listening…' });
    const plain = text.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (resting) {
      if (!BACK.test(plain)) return send({ type: 'status', message: 'Resting. Say “welcome back sweetie”.' });
      resting = false;
      send({ type: 'user', text });
      return announce("Back to get shit done mode. What's first?");
    }
    send({ type: 'user', text });
    if (BREAK.test(plain)) {
      resting = true;
      reply?.abort();
      reply = null;
      await announce('Okay. Taking a break.');
      return send({ type: 'status', message: 'Resting. Say “welcome back sweetie”.' });
    }
    const refusal = allowed({ text, kind: 'preset' });
    if (refusal) return send({ type: 'error', message: refusal });
    heard(text);
    await respond(text, ended);
  }

  async function respond(text, ended) {
    reply?.abort();
    settle();
    const mine = new AbortController();
    reply = mine;
    trimHistory(history, mind.keep).push({ role: 'user', content: text });
    let buf = '', first = true, pieces = 0, lines = '', speaking = Promise.resolve();
    const say = (piece) => {
      const words = spoken(piece);
      if (!/[\p{L}\p{N}]/u.test(words)) return;
      speaking = speaking.then(async () => {
        if (mine.signal.aborted) return;
        const refusal = allowed({ text: `${text}\n${words}`, kind: 'preset' });
        if (refusal) { mine.abort(); return send({ type: 'error', message: refusal }); }
        const audio = await voiceOf(words, signal(60000, mine.signal));
        if (mine.signal.aborted) return;
        const at = Math.max(Date.now(), playUntil);
        playUntil = at + seconds(audio) * 1000;
        sent.push({ text: words, at });
        send({ type: 'audio', text: words, first_after: first ? Number(((Date.now() - ended) / 1000).toFixed(2)) : null }, audio);
        first = false;
      });
      speaking.catch(() => {});
    };
    try {
      const r = await chat([{ role: 'system', content: mind.system }, ...history], { max_tokens: mind.maxTokens || 120, stream: true }, signal(280000, mine.signal));
      if (!r.ok || !r.body) throw new Error(`her model answered ${r.status}`);
      const dec = new TextDecoder();
      for await (const chunk of r.body) {
        lines += dec.decode(chunk, { stream: true });
        const parts = lines.split('\n');
        lines = parts.pop() || '';
        for (const line of parts) {
          if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
          try { buf += JSON.parse(line.slice(5)).choices?.[0]?.delta?.content || ''; } catch { continue; }
          for (let piece; ([piece, buf] = nextPiece(buf, !pieces), piece); pieces += 1) say(piece);
        }
      }
      say(buf);
      await speaking;
      if (mine.signal.aborted) return;
      send({ type: 'turn_end', text: sent.map((p) => p.text).join(' ') });
      reply = null;
      touch();
    } catch (e) {
      if (mine.signal.aborted || closed.signal.aborted) return;
      reply = null;
      send({ type: 'error', message: String(e.message || e) });
    }
  }

  client.on('message', (data, isBinary) => {
    if (isBinary) return listen?.(Buffer.from(data));
    let msg;
    try { msg = JSON.parse(data.toString()); } catch { return; }
    if (msg.type !== 'start' || starting) return;
    starting = true;
    begin(msg).catch((e) => { send({ type: 'error', message: String(e.message || e) }); client.close(); });
  });
  client.on('close', () => { closed.abort(); reply?.abort(); });
  client.on('error', () => {});
}
