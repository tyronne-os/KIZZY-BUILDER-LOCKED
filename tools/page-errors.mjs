// Load a page in a hidden Chrome and print console errors plus visible text.
// Written 2026-12-01 00:35 CST. node tools/page-errors.mjs [url]
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';

const APP = process.argv[2] || 'http://127.0.0.1:8099';
const DEBUG = 9334, W = 1280, H = 800;
const SHOTS = path.join(os.homedir(), 'vault', 'shots');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

fs.mkdirSync(SHOTS, { recursive: true, mode: 0o700 });
const profile = await fsp.mkdtemp(path.join(SHOTS, 'profile-'));
const chrome = spawn('flatpak', ['run', `--filesystem=${SHOTS}`, 'com.google.Chrome', '--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio',
  `--remote-debugging-port=${DEBUG}`, `--user-data-dir=${profile}`, `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore', detached: true });
const close = async () => { try { process.kill(-chrome.pid, 'SIGKILL'); } catch {} await fsp.rm(profile, { recursive: true, force: true }).catch(() => {}); };

let ws;
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await wait(500);
    target = await fetch(`http://127.0.0.1:${DEBUG}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
  }
  if (!target) throw new Error('no hidden browser page');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.once('open', ok); ws.once('error', no); });
  let id = 0; const pending = new Map();
  ws.on('message', (raw) => {
    const m = JSON.parse(raw.toString());
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.consoleAPICalled') {
      const t = (m.params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
      console.log('console.' + m.params.type + ': ' + t);
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      console.log('exception: ' + (d.exception && d.exception.description || d.text) + ' ' + (d.url || '') + ':' + ((d.lineNumber || 0) + 1));
    }
    if (m.method === 'Log.entryAdded') console.log('log.' + m.params.entry.level + ': ' + m.params.entry.text);
  });
  const send = (method, params = {}) => new Promise((ok) => { const myId = ++id; pending.set(myId, ok); ws.send(JSON.stringify({ id: myId, method, params })); });
  await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
  await send('Page.navigate', { url: APP });
  await wait(7000);
  const r = await send('Runtime.evaluate', { expression: "JSON.stringify({msg:(document.getElementById('messages')||{}).innerText&&document.getElementById('messages').innerText.slice(0,300), kids:(document.getElementById('messages')||{}).children&&document.getElementById('messages').children.length})", returnByValue: true });
  console.log('messages pane: ' + (r.result && r.result.result && r.result.result.value));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  if (shot.result && shot.result.data) fs.writeFileSync(path.join(SHOTS, 'page-errors.png'), Buffer.from(shot.result.data, 'base64'));
  console.log('shot: ' + path.join(SHOTS, 'page-errors.png'));
} finally {
  try { ws && ws.close(); } catch {}
  await close();
}
