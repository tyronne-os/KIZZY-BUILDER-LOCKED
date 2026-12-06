#!/usr/bin/env node
/* Kizzy voice loop for an OpenCode session (2026-11-29 21:5x CST, TJ: "I am tired of typing in this composer").
   Talk with the microphone; what you say arrives as a message in the OpenCode session this was started from, and the
   answer is read back in Kizzy's own voice.

   The voice and the ears are Kizzy's, already running on this machine (docs/KIZZY_VOICE_SPEC.md: "Her voice is only
   Kokoro ... Browser speech is never used"):
     - ears  : server/stt.py   on 127.0.0.1:8097  (faster-whisper base.en, CPU, audio never leaves the machine)
     - voice : server/voice.py on 127.0.0.1:8096  (Kokoro, af_heart blended with af_bella, max_realism mastering)

   Why not OpenCode's own realtime voice: GET /api/experimental/voice/models lists ten models and every one is
   available:false here (no OpenAI, xAI or Google voice credential stored). That endpoint is the documented path and will
   light up the day a key is added: POST /api/experimental/voice/session {model, session, transport:webrtc}.

   Run:  node tools/voice/serve.mjs            -> http://127.0.0.1:8095
         node tools/voice/serve.mjs --session ses_... --port 8095 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const argv = process.argv.slice(2);
const opt = (n, d = '') => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const PORT = Number(opt("port", 8095));
const OC = opt('bin', process.env.VOICE_OC_BIN || 'opencode');
const SID = opt('session', process.env.OPENCODE_SESSION_ID || '');
const TTS = opt('tts', process.env.KIZZY_TTS || 'http://127.0.0.1:8096');
const STT = opt('stt', process.env.KIZZY_STT || 'http://127.0.0.1:8097');
const VOICE = opt('voice', process.env.KIZZY_VOICE || '');
const MAX_BODY = 24 * 1024 * 1024;

/* One call to the OpenCode server through its own CLI, so the auth token stays where OpenCode keeps it. */
function oc(method, route, { body = null, params = [] } = {}) {
  return new Promise((resolve, reject) => {
    const args = ['api', method, route, ...params.flatMap((p) => ['--param', p])];
    if (body != null) args.push('-d', JSON.stringify(body));
    execFile(OC, args, { timeout: 45000, maxBuffer: 16 * 1024 * 1024 }, (err, out, errOut) => {
      if (err) return reject(new Error(String(errOut || err.message || 'opencode api failed').trim().slice(0, 400)));
      try { resolve(JSON.parse(out)); } catch { reject(new Error(`opencode api returned no JSON: ${String(out).slice(0, 200)}`)); }
    });
  });
}

const run = (cmd, args, input = null) => new Promise((resolve, reject) => {
  const p = execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024, timeout: 120000 }, (err, out) => (err ? reject(err) : resolve(out)));
  if (input) { p.stdin.on('error', () => {}); p.stdin.end(input); } else p.stdin.end();
});

const json = (res, code, o) => { const s = JSON.stringify(o); res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(s) }); res.end(s); };
const bytes = (req, limit = MAX_BODY) => new Promise((resolve, reject) => {
  let n = 0; const chunks = [];
  req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});
const jsonBody = async (req) => { const b = await bytes(req, 64 * 1024); try { return b.length ? JSON.parse(b.toString('utf8')) : {}; } catch { throw new Error('not JSON'); } };

/* Assistant text newer than `since`, oldest first, and whether the session is still working. Tool calls are not read
   aloud; only what I actually say. */
async function feed(since) {
  const r = await oc('GET', `/api/session/${SID}/message`, { params: ['limit=8', 'order=desc'] });
  const data = Array.isArray(r?.data) ? r.data : [];
  const out = [];
  let busy = null;
  for (const m of data) {
    if (m.type !== 'assistant') continue;
    if (busy === null) busy = !m.time?.completed;
    const at = Number(m.time?.created || 0);
    if (at < since) continue;
    const text = (m.content || []).filter((c) => c.type === 'text' && typeof c.text === 'string').map((c) => c.text).join('\n\n');
    if (text.trim()) out.push({ id: m.id, at, text, done: !!m.time?.completed });
  }
  out.sort((a, b) => a.at - b.at);
  return { messages: out, busy: busy === true };
}

const assets = { 'index.html': 'text/html; charset=utf-8', 'voice.js': 'text/javascript; charset=utf-8', 'voice.css': 'text/css; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const p = url.pathname;
  if (p !== '/api/feed') console.log(`${new Date().toTimeString().slice(0, 8)} ${req.method} ${p}${p === '/api/hear' ? ` ${req.headers['content-length'] || '?'} bytes` : ''}`);
  try {
    if (req.method === 'GET' && (p === '/' || p === '/index.html')) { const b = fs.readFileSync(path.join(HERE, 'index.html')); res.writeHead(200, { 'content-type': assets['index.html'], 'cache-control': 'no-store' }); return res.end(b); }
    if (req.method === 'GET' && assets[p.slice(1)]) { const b = fs.readFileSync(path.join(HERE, p.slice(1))); res.writeHead(200, { 'content-type': assets[p.slice(1)], 'cache-control': 'no-store' }); return res.end(b); }
    if (req.method === 'GET' && p === '/api/who') return json(res, 200, { ok: true, session: SID, oc: OC, tts: TTS, stt: STT, host: os.hostname(), voice: VOICE || 'kokoro default' });

    /* Ears: whatever the page recorded (webm/ogg/wav) becomes a 16 kHz mono WAV in /tmp, then Kizzy's whisper reads it. */
    if (req.method === 'POST' && p === '/api/hear') {
      const audio = await bytes(req);
      if (!audio.length) return json(res, 400, { ok: false, error: 'no audio' });
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kizzy-ear-'));
      const raw = path.join(dir, 'in'); const wav = path.join(dir, 'out.wav');
      fs.writeFileSync(raw, audio);
      try {
        await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-ac', '1', '-ar', '16000', '-f', 'wav', wav]);
        const buf = fs.readFileSync(wav);
        const r = await fetch(`${STT}/stt`, { method: 'POST', headers: { 'content-type': 'audio/wav' }, body: buf, signal: AbortSignal.timeout(90000) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || `ears answered ${r.status}`);
        return json(res, 200, { ok: true, text: String(d.text || '').trim(), ms: d.ms ?? null });
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    }

    /* Voice: Kokoro, through the service Kizzy already runs. Returns audio/wav for the page to play. */
    /* The voices Kizzy can speak in, and the studio settings her real voice is built from. The page auditions them and
       TJ can promote one to Kizzy's own voice deliberately, never as a side effect of listening. */
    if (req.method === 'GET' && p === '/api/voices') {
      const r = await fetch(`${TTS}/voices`, { signal: AbortSignal.timeout(15000) });
      const d = await r.json();
      const s = await (await fetch(`${TTS}/studio`, { signal: AbortSignal.timeout(15000) })).json().catch(() => ({}));
      return json(res, 200, { ok: true, voices: d.voices || [], studio: s });
    }
    if (req.method === 'POST' && p === '/api/studio') {
      const b = await jsonBody(req);
      const keep = {};
      for (const k of ['baseVoice', 'blendVoice', 'blendRatio', 'mastering', 'speed', 'engine']) if (k in b) keep[k] = b[k];
      const r = await fetch(`${TTS}/studio`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(keep), signal: AbortSignal.timeout(20000) });
      return json(res, r.ok ? 200 : 502, { ok: r.ok, studio: await r.json().catch(() => ({})) });
    }

    if (req.method === 'POST' && p === '/api/speak') {
      const b = await jsonBody(req);
      const text = String(b.text || '').trim().slice(0, 4000);
      if (!text) return json(res, 400, { ok: false, error: 'nothing to say' });
      /* A voice picked in the page overrides the default for that sentence only; every studio dial (blend, ratio,
         speed, mastering) travels with it so an audition sounds exactly like the voice that would be saved. */
      const pick = {};
      if (b.voice || VOICE) pick.voice = b.voice || VOICE;
      if (typeof b.blend === 'string') pick.blend = b.blend;
      if (typeof b.ratio === 'number') pick.ratio = b.ratio;
      if (typeof b.speed === 'number') pick.speed = b.speed;
      if (typeof b.mastering === 'string') pick.mastering = b.mastering;
      const r = await fetch(`${TTS}/tts`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, ...pick }), signal: AbortSignal.timeout(120000) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); return json(res, 502, { ok: false, error: d.error || `voice answered ${r.status}` }); }
      const buf = Buffer.from(await r.arrayBuffer());
      res.writeHead(200, { 'content-type': 'audio/wav', 'cache-control': 'no-store', 'content-length': buf.length });
      return res.end(buf);
    }

    if (req.method === 'POST' && p === '/api/say') {
      const b = await jsonBody(req);
      const text = String(b.text || '').trim().slice(0, 12000);
      if (!text) return json(res, 400, { ok: false, error: 'nothing to say' });
      if (!SID) return json(res, 400, { ok: false, error: 'no session id: start this from a session or pass --session' });
      const r = await oc('POST', `/api/session/${SID}/prompt`, { body: { text } });
      return json(res, 200, { ok: true, sent: text.length, id: r?.data?.id || null });
    }
    if (req.method === 'GET' && p === '/api/feed') {
      const since = Number(url.searchParams.get('since') || 0) || 0;
      return json(res, 200, { ok: true, ...(await feed(since)) });
    }
    return json(res, 404, { ok: false, error: 'not found' });
  } catch (e) { return json(res, 500, { ok: false, error: String(e.message || e).slice(0, 400) }); }
});

server.listen(PORT, '127.0.0.1', async () => {
  console.log(`voice loop on http://127.0.0.1:${PORT}`);
  console.log(`session ${SID || '(none: pass --session)'}`);
  for (const [what, u] of [['voice', `${TTS}/health`], ['ears', `${STT}/health`]]) {
    try { const d = await (await fetch(u, { signal: AbortSignal.timeout(4000) })).json(); console.log(`${what}: ${d.ok ? 'ok' : 'not ok'} ${d.engine || d.model || ''}`); }
    catch { console.log(`${what}: not answering at ${u} (start Kizzy with bash tools/kizzy-go.sh)`); }
  }
  console.log('open that address in Chrome, allow the microphone, and talk.');
});
