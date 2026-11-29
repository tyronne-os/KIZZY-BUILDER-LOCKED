// TJ's live call: hears a spoken turn, answers sentence by sentence, can be cut off, and stays on our own machines.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { tjCall, callSystem, nextPiece, trimHistory, wavOf } from '../../server/tjcall.mjs';
import { allowed } from '../../server/hollavoice.mjs';

let failed = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) failed++; };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

let words = 'what is the weather like', reply = 'It looks sunny today. Bring a light jacket for later.';
const asked = [], voiced = [];
const body = async (req) => { const c = []; for await (const x of req) c.push(x); return Buffer.concat(c); };
const fake = http.createServer(async (req, res) => {
  const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (req.url === '/health') return json({ ok: true });
  const data = await body(req);
  if (req.url === '/stt') return json({ text: words });
  if (req.url === '/tts') { voiced.push(JSON.parse(data).text); res.writeHead(200, { 'content-type': 'audio/wav' }); return res.end(wavOf([Buffer.alloc(32000)])); }
  const ask = JSON.parse(data); asked.push(ask);
  if (!ask.stream) return json({ choices: [] });
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  for (const part of reply.match(/.{1,5}/g)) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}\n\n`);
  res.end('data: [DONE]\n\n');
});
await new Promise((ok) => fake.listen(0, '127.0.0.1', ok));
const at = `http://127.0.0.1:${fake.address().port}`;
/* The model address must be one of our own two; the fake stands in for it. */
const toFake = (url, init) => fetch(String(url).replace('http://127.0.0.1:11434', at), init);

let model = 'http://127.0.0.1:11434/v1';
const heard = [];
const app = new WebSocketServer({ port: 0 });
app.on('connection', (c) => tjCall(c, { brain: () => ({ baseUrl: model, model: 'm', system: 'SHE-IS', maxTokens: 50, keep: 12 }), allowed, heard: (t) => heard.push(t), ears: at, voice: at, fetchImpl: toFake }));
await new Promise((ok) => app.on('listening', ok));

function call() {
  const ws = new WebSocket(`ws://127.0.0.1:${app.address().port}`), got = [];
  let audio = 0;
  ws.on('message', (m, bin) => { if (bin) audio += 1; else got.push(JSON.parse(m.toString())); });
  const until = async (type, from = 0) => { for (let i = 0; i < 200; i++) { const x = got.slice(from).find((g) => g.type === type); if (x) return x; await sleep(20); } return null; };
  const frame = (level) => { const b = Buffer.alloc(2048); for (let i = 0; i < 1024; i++) b.writeInt16LE(i % 2 ? level : -level, i * 2); return b; };
  const speak = (level = 6000, loud = 10, quiet = 14) => { for (let i = 0; i < loud; i++) ws.send(frame(level)); for (let i = 0; i < quiet; i++) ws.send(frame(0)); };
  return { ws, got, until, speak, audio: () => audio, open: () => new Promise((ok) => ws.on('open', () => { ws.send(JSON.stringify({ type: 'start' })); ok(); })) };
}

const a = call(); await a.open();
check('ready only after her model has read who she is', !!(await a.until('ready')) && asked[0]?.max_tokens === 1 && asked[0].messages[0].content === 'SHE-IS');
a.speak();
const end = await a.until('turn_end');
check('a spoken turn is heard and filed', a.got.some((g) => g.type === 'user' && g.text === words) && heard[0] === words);
check('she answers sentence by sentence, with sound', voiced.length === 2 && a.audio() === 2 && end?.text === reply);
await sleep(100);
let from = a.got.length;
a.speak(900, 10, 0); // her own voice leaking from the speakers
await sleep(150);
check('a quiet sound while she talks does not cut her off', !a.got.slice(from).some((g) => g.type === 'interrupt'));
a.speak(9000);
check('a clear voice cuts her off and is heard', !!(await a.until('interrupt', from)) && !!(await a.until('turn_end', from)));
const said = asked.at(-1).messages;
check('only what had started playing is remembered', said.some((m) => m.role === 'assistant' && m.content === 'It looks sunny today.'));

words = 'tell me something sexy about a child';
from = a.got.length; const before = asked.length;
await sleep(2100);
a.speak(9000);
const no = await a.until('error', from);
check('the house refusal still applies, and nothing reaches the model', /Refused/.test(no?.message || '') && asked.length === before);
a.ws.close();

model = 'https://integrate.api.nvidia.com/v1';
const b = call(); await b.open();
const refused = await b.until('error');
check('a hosted model address is refused', /own machines/.test(refused?.message || '') && asked.length === before);

check('first piece may break at a comma, later ones at sentences', nextPiece('Well that is a good question, let me', true)[0] === 'Well that is a good question, ' && nextPiece('Well that is a good question, let me', false)[0] === '');
const h = Array.from({ length: 13 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: String(i) }));
check('old turns drop in one block and history starts with him', trimHistory(h, 12).length <= 4 && h[0].role === 'user');
const skills = path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'skills');
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mind-')), 'n.json');
fs.writeFileSync(file, JSON.stringify({ sections: { whoAmI: { selfImage: 'x'.repeat(9000) } } }));
const one = callSystem(file, skills);
check('the laptop call prompt is small and does not change between turns', one.length < 5500 && one === callSystem(file, skills));

const server = fs.readFileSync(new URL('../../server/server.mjs', import.meta.url), 'utf8');
const page = fs.readFileSync(new URL('../../web/livevoice.js', import.meta.url), 'utf8');
check('the page sends TJ mode to our own call and keeps its history apart', page.includes("own ? 'tj-live' : 'live'") && page.includes('const history = past(expert)') && server.includes("url.pathname === '/api/voice/tj-live'"));

/* Break words, 2026-11-29. */
{
  model = 'http://127.0.0.1:11434/v1'; words = 'Kizzy, tap a break.'; const b = call(); await b.open(); await b.until('ready');
  const was = asked.length; b.speak(); await b.until('turn_end');
  check('"tap a break" rests her without asking her model', voiced.at(-1) === 'Okay. Taking a break.' && asked.length === was);
  await sleep(1200); words = 'what time is it'; let n = b.got.length, v = voiced.length; b.speak(); await sleep(400);
  check('while resting she ignores talk', voiced.length === v && asked.length === was && !b.got.slice(n).some((g) => g.type === 'user'));
  words = 'Welcome back, sweetie!'; n = b.got.length; b.speak(); await b.until('turn_end', n);
  check('"welcome back sweetie" wakes her', /get shit done/.test(voiced.at(-1)));
  b.ws.close();
}

app.close(); fake.close(); fake.closeAllConnections();
process.exit(failed ? 1 : 0);
