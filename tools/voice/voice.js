/* The page half of the voice loop (2026-11-29 CST). Kizzy's own ears and voice, no browser speech:
     mic -> MediaRecorder -> POST /api/hear (ffmpeg + faster-whisper) -> POST /api/say (OpenCode session)
     answers <- GET /api/feed <- POST /api/speak (Kokoro) -> <audio>
   Barge-in: talking over her stops the playback and starts a new turn. */
const $ = (id) => document.getElementById(id);
const mic = $('mic'), statusEl = $('status'), heard = $('heard'), turns = $('turns');

let stream = null, ctx = null, analyser = null, rec = null, chunks = [];
let on = false, speaking = false, recording = false, busy = false, muted = false;
let sil = 0, voiceFrames = 0, transcript = '';
let since = Date.now();
const said = new Map();
const queue = [];
let audio = null;

const setStatus = (t, working = false) => { statusEl.textContent = t; statusEl.classList.toggle('working', working); };

function addTurn(who, text) {
  const el = document.createElement('div');
  el.className = `turn ${who}`;
  const w = document.createElement('div'); w.className = 'who'; w.textContent = who === 'me' ? 'you' : 'kizzy';
  const b = document.createElement('div'); b.className = 'body'; b.textContent = text;
  el.append(w, b); turns.append(el); turns.scrollTop = turns.scrollHeight;
  return el;
}

/* ---------- ears ---------- */
async function openMic() {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  const src = ctx.createMediaStreamSource(stream);
  analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  src.connect(analyser);
  on = true;
  mic.setAttribute('aria-pressed', 'true'); mic.classList.add('live');
  setStatus('listening · start talking');
  tick();
}

function tick() {
  if (!on) return;
  const buf = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(buf);
  let sum = 0;
  for (const v of buf) { const x = (v - 128) / 128; sum += x * x; }
  const rms = Math.sqrt(sum / buf.length);
  const loud = rms > 0.028;
  if (loud) voiceFrames++;
  if (speaking && loud && voiceFrames > 6) stopSpeaking(); // barge in
  if (!speaking) {
    if (loud && !recording) begin();
    if (recording) {
      if (loud) { clearTimeout(sil); sil = setTimeout(end, 1100); }
    }
  }
  requestAnimationFrame(tick);
}

function begin() {
  chunks = []; recording = true; voiceFrames = 0;
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
  rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = async () => {
    recording = false;
    const blob = new Blob(chunks, { type: chunks[0]?.type || 'audio/webm' });
    if (blob.size < 4000) { setStatus(on ? 'listening · start talking' : 'Tap to speak'); return; }
    await hear(blob);
  };
  rec.start();
  setStatus('hearing you…');
  clearTimeout(sil); sil = setTimeout(end, 1400);
}

function end() { if (recording && rec && rec.state === 'recording') rec.stop(); }

async function hear(blob) {
  setStatus('transcribing…', true);
  try {
    const r = await fetch('/api/hear', { method: 'POST', headers: { 'content-type': blob.type || 'audio/webm' }, body: blob });
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || 'ears failed');
    const text = String(d.text || '').trim();
    heard.textContent = text ? `“${text}”` : '';
    if (text.split(/\s+/).filter(Boolean).length < 2) { setStatus(on ? 'listening · start talking' : 'Tap to speak'); return; }
    await say(text);
  } catch (e) { addTurn('her', `Ears: ${e.message}`); setStatus('ears failed', true); }
}

/* ---------- the session ---------- */
async function say(text) {
  addTurn('me', text);
  since = Date.now();
  setStatus('sent · thinking', true);
  try {
    const r = await fetch('/api/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
    const d = await r.json();
    if (!d.ok) throw new Error(d.error || 'send failed');
  } catch (e) { addTurn('her', `Could not send: ${e.message}`); setStatus('send failed', true); }
}

/* ---------- voice ---------- */
function speakable(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .split('\n')
    .filter((line) => !/^\s*(\$|>|cd |node |bash |git |curl )/.test(line))
    .filter((line) => !/^\s*[-*|]/.test(line) || line.length < 70)
    .join(' ')
    .replace(/`[^`]*`/g, (m) => m.slice(1, -1))
    .replace(/https?:\/\/\S+/g, 'link')
    .replace(/[*#_]{1,3}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function enqueue(text) {
  const clean = speakable(text);
  if (!clean) return;
  for (const s of clean.split(/(?<=[.!?])\s+/)) { const t = s.trim().slice(0, 300); if (t) queue.push(t); }
  pump();
}

async function playAudio(blob) {
  audio = new Audio(URL.createObjectURL(blob));
  await new Promise((resolve) => { audio.onended = resolve; audio.onerror = resolve; audio.play().catch(resolve); });
}

async function pump() {
  if (speaking || !queue.length) return;
  speaking = true;
  setStatus('speaking…');
  const line = queue.shift();
  try {
    const r = await fetch('/api/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: line }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || 'voice failed'); }
    await playAudio(await r.blob());
  } catch (e) {
    addTurn('her', `Voice: ${e.message}`);
  } finally {
    speaking = false; audio = null;
    if (queue.length) pump(); else setStatus(on ? 'listening · start talking' : 'Tap to speak');
  }
}

/* ---------- voice picker: audition Kizzy's voices, then keep the one that sounds like a person ---------- */
let studio = {};
const voiceSel = $('voice'), blendSel = $('blend'), ratioEl = $('ratio'), speedSel = $('speed');
const SAMPLE = 'Alright TJ. This is me in this voice. Tell me if it sounds like a person talking, or like a machine reading.';

function dials() {
  const d = { voice: voiceSel.value, speed: Number(speedSel.value) };
  if (blendSel.value) { d.blend = blendSel.value; d.ratio = Number(ratioEl.value) / 100; } else d.ratio = 0;
  return d;
}

function synced() {
  $('ratiowrap').hidden = !blendSel.value;
  $('ratioval').textContent = `${ratioEl.value}%`;
  const same = voiceSel.value === (studio.baseVoice || '')
    && (blendSel.value || '') === (studio.blendVoice || '')
    && Math.round((studio.blendRatio ?? 0) * 100) === Number(ratioEl.value)
    && Number(speedSel.value) === Number(studio.speed ?? 1.15);
  $('promote').disabled = same;
  $('promote').textContent = same ? 'KIZZY’S VOICE' : 'SET AS KIZZY';
}

async function loadVoices() {
  try {
    const d = await (await fetch('/api/voices')).json();
    if (!d.ok) throw new Error('voice list unavailable');
    studio = d.studio || {};
    const list = (d.voices || []).filter((v) => /^(af|bf)_/.test(v.id)); // English, female: what Kizzy speaks
    const fill = (sel, extra = '') => {
      sel.innerHTML = extra;
      for (const v of list) { const o = document.createElement('option'); o.value = v.id; o.textContent = v.label; sel.append(o); }
    };
    fill(voiceSel); fill(blendSel, '<option value="">none</option>');
    voiceSel.value = studio.baseVoice || 'af_heart';
    blendSel.value = studio.blendVoice || '';
    ratioEl.value = String(Math.round((studio.blendRatio ?? 0.5) * 100));
    speedSel.value = String(studio.speed ?? 1.15);
    synced();
  } catch (e) { $('hint').textContent = `voice list: ${e.message} (is Kizzy running? bash tools/kizzy-go.sh)`; }
}

async function audition() {
  if (speaking) stopSpeaking();
  const wasOn = on;
  setStatus('auditioning…', true);
  try {
    const r = await fetch('/api/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: SAMPLE, ...dials() }) });
    if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || 'voice failed'); }
    speaking = true; pauseTicks();
    await playAudio(await r.blob());
  } catch (e) {
    $('hint').textContent = `audition: ${e.message}`;
  } finally {
    speaking = false; audio = null;
    setStatus(wasOn ? 'listening · start talking' : 'Tap to speak');
  }
}

/* Pausing the recorder while a sample plays keeps a preview from being transcribed back into the chat. */
function pauseTicks() { if (recording) { recording = false; try { rec.stop(); } catch {} } chunks = []; }

async function promote() {
  setStatus('saving her voice…', true);
  try {
    const r = await fetch('/api/studio', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ baseVoice: voiceSel.value, blendVoice: blendSel.value || '', blendRatio: Number(ratioEl.value) / 100, speed: Number(speedSel.value) }),
    });
    const d = await r.json();
    if (!d.ok) throw new Error('voice service refused it');
    studio = d.studio || {};
    synced();
    $('hint').textContent = `Kizzy speaks as ${studio.baseVoice}${studio.blendVoice ? ` blended ${Math.round(studio.blendRatio * 100)}% with ${studio.blendVoice}` : ''} at ${studio.speed}×.`;
  } catch (e) { $('hint').textContent = `could not save: ${e.message}`; }
}

function stopSpeaking() {
  queue.length = 0;
  if (audio) { try { audio.pause(); } catch {} audio = null; }
  speaking = false;
  setStatus('listening · start talking');
}

/* ---------- answers ---------- */
async function poll() {
  try {
    const r = await fetch(`/api/feed?since=${since}`);
    const d = await r.json();
    if (!d.ok) { setTimeout(poll, 2000); return; }
    busy = d.busy === true;
    if (busy && !speaking && !recording) setStatus('working…', true);
    for (const m of d.messages || []) {
      const had = said.get(m.id) || '';
      if (m.text.length > had.length) {
        said.set(m.id, m.text);
        const mine = [...turns.querySelectorAll('.turn.her')].at(-1);
        if (had === '' || !mine) addTurn('her', m.text);
        else { mine.querySelector('.body').textContent = m.text; turns.scrollTop = turns.scrollHeight; }
        if (m.done) enqueue(m.text.slice(had.length) || m.text);
      }
      since = Math.max(since, m.at);
    }
    if (!busy && !speaking && on && !recording) setStatus('listening · start talking');
  } catch {}
  setTimeout(poll, busy ? 700 : 1200);
}

/* ---------- wiring ---------- */
mic.addEventListener('click', async () => {
  if (speaking) stopSpeaking();
  if (on) {
    on = false; recording = false;
    try { end(); } catch {}
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (ctx) { try { await ctx.close(); } catch {} }
    stream = null; ctx = null; analyser = null;
    mic.setAttribute('aria-pressed', 'false'); mic.classList.remove('live'); setStatus('Tap to speak');
    return;
  }
  try { await openMic(); } catch (e) { setStatus(/denied|dismiss/i.test(e.message) ? 'Microphone blocked: allow it in the address bar, then tap again.' : e.message, true); }
});
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Space') { e.preventDefault(); mic.click(); }
  if (e.code === 'Escape') stopSpeaking();
});
$('audition').addEventListener('click', audition);
$('promote').addEventListener('click', promote);
for (const el of [voiceSel, blendSel, speedSel]) el.addEventListener('change', synced);
ratioEl.addEventListener('input', synced);
loadVoices();
$('type').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('say'); const text = input.value.trim();
  if (!text) return;
  input.value = ''; await say(text);
});
fetch('/api/who').then((r) => r.json()).then((d) => { $('who').textContent = d.session ? `${d.session.slice(0, 12)}… · ${d.voice}` : 'no session'; }).catch(() => {});
poll();
