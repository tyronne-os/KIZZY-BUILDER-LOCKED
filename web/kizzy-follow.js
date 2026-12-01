/* Kizzy follows TJ to every page: one small panel with the same conversation as the main page, so a refresh or a page
   change loses nothing. She is told which page TJ is on, and in TJ mode can look at the picture or video on screen.
   TJ mode talks to her own server; Task mode talks to Kizzy Lead, and only the page's name goes with it. */
(() => {
  if (window !== window.top || document.getElementById('kzCpu') || window.kizzyFollow) return;
  window.kizzyFollow = true;
  /* Dr. Jekyll (TJ, 2026-11-30): she is TJ-mode Kizzy only here, looks like the landing page, and can use the computer. */
  const HERS = !!window.JEKYLL_MODE;
  /* The Relay button goes wherever she goes. */
  if (!window.kizzyGenOn) { const g = document.createElement('script'); g.src = '/kizzy-gen.js'; setTimeout(() => document.body.append(g), 0); }
  if (!window.kizzyRelayOn) { const s = document.createElement('script'); s.src = '/kizzy-relay.js'; setTimeout(() => document.body.append(s), 0); }
  const $ = (s) => box.querySelector(s);
  const json = { 'content-type': 'application/json' };
  const api = async (url, method = 'GET', data) => (await fetch(url, { method, headers: json, body: data ? JSON.stringify(data) : undefined })).json();
  const S = { mode: HERS ? 'tj' : 'task', chat: null, messages: [], server: null, busy: false, speak: localStorage.getItem('kzfSpeak') !== '0', autoRead: localStorage.getItem('kzfAutoRead') === '1', open: (localStorage.getItem(`kzfOpen:${location.pathname}`) ?? (document.body.dataset.kzFolded ? '0' : '1')) !== '0' };

  const css = document.createElement('style');
  css.textContent = `
#kzf{position:fixed;right:16px;bottom:16px;z-index:99999;font:13px/1.4 system-ui;color:#eee}
#kzf .toKv{display:block;margin-top:4px;font-size:11px;padding:1px 8px;border-radius:99px;border:1px solid #d9a94a;background:#2a1a02;color:#f6d77a;cursor:pointer}
#kzf .face{width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid #d9a94a;cursor:pointer;display:block;margin-left:auto;box-shadow:0 6px 20px #0008}
#kzf .panel{width:min(360px,calc(100vw - 32px));background:#17121f;border:1px solid #4a3a66;border-radius:14px;box-shadow:0 12px 40px #000a;margin-bottom:8px;display:flex;flex-direction:column;overflow:hidden}
#kzf .head{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #342a47}
#kzf .dot{width:11px;height:11px;border-radius:50%;background:#e0453a;box-shadow:0 0 8px currentColor;flex:none}
#kzf .state{flex:1;font-size:11px;opacity:.9}
#kzf button{background:#2a2138;color:#eee;border:1px solid #4a3a66;border-radius:8px;padding:5px 9px;cursor:pointer;font-size:12px}
#kzf .log{height:260px;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:8px}
#kzf .m{padding:7px 10px;border-radius:10px;white-space:pre-wrap;word-wrap:break-word;max-width:90%}
#kzf .user{align-self:flex-end;background:#3a2d52}
#kzf .assistant{align-self:flex-start;background:#221b2f}
#kzf .foot{display:flex;gap:6px;padding:8px;border-top:1px solid #342a47}
#kzf textarea{flex:1;resize:none;background:#100c17;color:#eee;border:1px solid #4a3a66;border-radius:8px;padding:6px 8px;font:inherit}
html.kz-shot #kzf .log{visibility:hidden}
#kzf .face{width:92px;height:92px;object-position:50% 22%;border-color:rgba(214,176,106,.85);box-shadow:0 8px 28px #0008}
#kzf.tj .face{border-color:#f472b6;box-shadow:0 8px 28px #0008,0 0 22px rgba(244,114,182,.35)}
#kzf .panel{border-color:rgba(214,176,106,.55);border-radius:18px;background:#120a1f}
#kzf .head{flex-wrap:wrap;justify-content:center}
#kzf .state{flex:1 0 calc(100% - 20px);font-weight:700;color:#f6d77a;letter-spacing:.04em}
#kzf button{border-radius:99px}
#kzf .foot{flex-direction:column}
#kzf .foot>div{flex-direction:row!important;flex-wrap:wrap;justify-content:center}
#kzf [data-a="talk"]{width:100%;padding:10px;font-size:14px;font-weight:700;border-color:#f472b6}
#kzf [data-a="talk"].on{background:#7a1f48}
/* Dr. Jekyll: docked left, never more than a quarter of the screen; the page moves over so nothing is covered. */
#kzf.hers{left:0;right:auto;top:auto;bottom:12px;margin-left:12px}
#kzf.hers .face{width:92px;height:92px;object-position:50% 22%;border-color:#f472b6;box-shadow:0 8px 28px #0008,0 0 22px rgba(244,114,182,.35);margin:0 auto 0 0}
#kzf.hers.docked{top:0;bottom:0;margin:0;width:min(25vw,380px);display:flex;flex-direction:column;align-items:stretch;background:#120a1f;border-right:1px solid rgba(214,176,106,.45)}
#kzf.hers.docked .face{order:-1;margin:10px auto 6px;flex:none}
#kzf.hers.docked .panel{flex:1;min-height:0;width:auto;margin:0;border:0;border-radius:0;box-shadow:none;background:transparent}
#kzf.hers.docked .log{flex:1;height:auto!important;min-height:0}
#kzf.hers.docked{transition:transform .23s ease-in,opacity .23s}
#kzf.hers.dropping{transform:translateY(96%);opacity:.2}
#kzf.hers.flat{display:none}
.kzfline{position:fixed;left:0;bottom:0;width:min(25vw,380px);height:38px;z-index:99999;background:none;border:0;cursor:pointer}
.kzfline[hidden]{display:none}
.kzfline i{position:absolute;left:0;right:0;bottom:6px;height:2px;background:linear-gradient(90deg,transparent,#f472b6,transparent)}
.kzfline:hover i{height:3px}
.kzfline span{position:absolute;left:78px;right:8px;bottom:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;font:12px system-ui;color:#f3e9d8;opacity:0;transition:.2s}
.kzfline:hover span{opacity:1}
.kzfline b{position:absolute;left:10px;bottom:10px;font:700 12px system-ui;border:1px solid rgba(244,114,182,.5);border-radius:99px;padding:4px 10px;background:#120a1f;color:#f6d77a}
#kzf.hers [data-a="mode"]{display:none}
#kzf.hers [data-a="talk"].on{background:#7a1f48}`;
  document.head.append(css);
  const box = document.createElement('div');
  box.id = 'kzf';
  box.innerHTML = `<div class="panel"><div class="head"><span class="dot"></span><span class="state"></span><button data-a="mode"></button><button data-a="call" title="Live call: talk over each other, like a phone call">☎</button><button data-a="computer" title="Computer use: type the job, then press. She asks before anything risky. Screenshots go to NVIDIA.">🖥</button><button data-a="bebe"></button>${HERS ? '<button data-a="drop" title="Drop her to a line (Alt+K)" aria-label="Drop Kizzy to a line">▁</button>' : ''}</div>
<div class="log"></div><div class="foot"><button data-a="talk" title="Click, speak, and pause: she hears you on this computer (Alt+T)">🎙 Talk</button><textarea rows="2" placeholder="Talk to Kizzy about this page (Enter sends)"></textarea>
<div style="display:flex;flex-direction:column;gap:4px"><button data-a="look" title="TJ mode: she looks at the picture or video on screen">Show her</button><button data-a="voice"></button><button data-a="autoread" title="Kizzy's Updates: speak the full response when done (Alt+V)"></button></div></div></div>
<img class="face" alt="Kizzy">`;
  if (HERS) box.classList.add('hers');
  document.body.append(box);

  /* The same drop-to-line as the right-hand chat, so TJ can take the whole screen for side-by-side testing. */
  let line = null;
  function flat(on) {
    if (!HERS || box.closest('aside')) return;   // inside the session panel, the panel drops instead
    localStorage.setItem('kzfFlat', on ? '1' : '');
    if (!line) {
      line = document.createElement('button');
      line.type = 'button'; line.className = 'kzfline'; line.title = 'Bring Kizzy back (click or Alt+K)'; line.hidden = true;
      line.innerHTML = '<span></span><i></i><b>Kizzy</b>';
      line.addEventListener('click', () => flat(false));
      document.body.append(line);
    }
    if (on) {
      box.classList.add('dropping');
      setTimeout(() => { box.classList.remove('dropping'); box.classList.add('flat'); line.hidden = false; document.body.style.paddingLeft = ''; }, 230);
    } else { box.classList.remove('flat'); line.hidden = true; S.open = true; draw(); drawLog(); }
    line.querySelector('span').textContent = ([...S.messages].reverse().find((m) => m.role === 'assistant')?.content || '').replace(/\s+/g, ' ').slice(-90);
  }
  if (HERS) addEventListener('keydown', (e) => { if (e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); flat(!box.classList.contains('flat')); } });
  function dock() {
    if (!HERS || box.classList.contains('flat')) return;
    box.classList.toggle('docked', S.open);
    document.body.style.paddingLeft = S.open && !box.closest('aside') ? `${box.getBoundingClientRect().width}px` : '';
  }
  function draw() {
    $('.panel').style.display = S.open ? '' : 'none';
    box.classList.toggle('tj', S.mode === 'tj');
    dock();
    $('.face').src = S.mode === 'tj' ? '/assets/kizzy-tj.jpg' : '/assets/kizzy-task-face-tight.jpg';
    const st = S.server, tj = S.mode === 'tj';
    const colour = !tj ? '#37d35c' : st?.ready && !st.warming ? '#37d35c' : st?.up ? '#ffb020' : '#e0453a';
    $('.dot').style.background = colour; $('.dot').style.color = colour;
    const cost = st?.up ? ` · $${(Math.ceil(Math.max(Date.now() - st.startedAt, 1) / 3600000) * st.hourly).toFixed(2)}` : '';
    $('.state').textContent = tj ? `TJ MODE · ${st?.ready ? (st.warming ? 'injecting Who Am I' : `mind ${st.mind?.layer}/${st.mind?.of}`) : st?.up ? st.phase : 'off'}${cost}` : `TASK MODE · on${st?.up ? ` · her server still billing${cost}` : ''}`;
    $('[data-a="mode"]').textContent = tj ? 'Task' : 'TJ';
    $('[data-a="bebe"]').textContent = st?.up ? 'Bye Bebe' : 'Hi Bebe';
    $('[data-a="voice"]').textContent = S.speak ? '🔊' : '🔇';
    const ar = $('[data-a="autoread"]');
    if (ar) { ar.textContent = S.autoRead ? '📢 Updates' : '🔇 Updates'; ar.title = S.autoRead ? "Kizzy's Updates ON — click or Alt+V to mute" : "Kizzy's Updates OFF — click or Alt+V to turn on"; ar.style.fontWeight = S.autoRead ? '700' : ''; ar.style.color = S.autoRead ? '#ffe082' : ''; }
    $('[data-a="look"]').disabled = !tj;
  }
  function drawLog() {
    const log = $('.log');
    log.replaceChildren(...S.messages.filter((m) => (S.mode === 'tj' ? true : m.lane === 'task') && !(HERS && /Task mode\. Let.s build|TJ mode\. Work is put away/i.test(m.content))).slice(-30).map((m) => {
      const d = document.createElement('div'); d.className = `m ${m.role}`; d.textContent = m.content;
      if (m.role === 'assistant' && m.content.length > 40) { const b = document.createElement('button'); b.className = 'toKv'; b.textContent = '→ Cluster'; b.title = 'Put this in the Highclere cluster\'s gold node'; b.onclick = () => toCluster(m.content); d.append(b); }
      return d;
    }));
    log.scrollTop = log.scrollHeight;
  }

  async function refresh() {
    try {
      const [r, t] = await Promise.all([api('/api/rhythm'), api('/api/tj-cpu')]);
      const mode = HERS || r.mode === 'tj' ? 'tj' : 'task';
      const changed = mode !== S.mode;
      S.mode = mode; S.server = t;
      draw(); if (changed && !S.busy) await load();
    } catch {}
  }
  async function load() {
    try {
      /* Only this mode's chat. Task shows nothing until a chat is made for it. */
      const mine = ((await api('/api/chats')).chats || []).find((c) => c.mode === S.mode && (S.mode === 'tj' || c.split));
      S.chat = mine?.id || null;
      S.messages = mine ? (await api(`/api/chats/${S.chat}`)).chat.messages || [] : [];
    } catch {}
    drawLog();
  }
  const save = () => S.chat && api(`/api/chats/${S.chat}`, 'PUT', { messages: S.messages.filter((m) => m.content) }).catch(() => {});

  async function setMode(mode) {
    await api('/api/rhythm/mode', 'POST', { mode });
    await api('/api/experts', 'POST', { expert: mode });
    await refresh(); await load();
  }
  async function bebe(start) {
    if (start) { await setMode('tj'); await api('/api/tj-cpu', 'POST', { action: 'start', confirm: true, hours: 2 }); }
    else {
      const d = await (await fetch('/api/bye', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).json(); // every rented server
      await setMode('task');
      if (!d.ok) throw new Error(d.say || 'not confirmed: check console.vultr.com');
    }
    await refresh();
  }

  let chain = Promise.resolve();
  function say(text) {
    const piece = String(text || '').replace(/[*_`#>]/g, ' ').trim();
    if (!S.speak || !piece) return;
    const audio = fetch('/api/voice/tts', { method: 'POST', headers: json, body: JSON.stringify({ text: piece.slice(0, 600), lane: S.mode === 'task' ? 'task' : '' }) }).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
    chain = chain.then(async () => {
      const blob = await audio; if (!blob) return;
      const a = new Audio(URL.createObjectURL(blob));
      await new Promise((ok) => { a.onended = ok; a.onerror = ok; a.play().catch(ok); });
      URL.revokeObjectURL(a.src);
    });
  }

  /* What the page shows right now, read each time TJ speaks to her: the words on screen, what is typed in big text
     boxes, and the same inside our own frames. Never password or other single-line fields; long key-like strings hidden. */
  function pageText() {
    const read = (doc) => {
      const shown = [...doc.body.children].filter((n) => n !== box && n.tagName !== 'SCRIPT' && !n.querySelector?.('#kzrPop')).map((n) => n.innerText || '').join('\n');
      const typed = [...doc.querySelectorAll('textarea')].filter((n) => !box.contains(n) && n.offsetParent && n.value && n.id !== 'kzrTask').map((n) => `Typed in a box: ${n.value}`);
      const framed = [...doc.querySelectorAll('iframe')].filter((n) => n.offsetParent).map((n) => { try { return read(n.contentDocument); } catch { return ''; } });
      return [shown, ...typed, ...framed].join('\n');
    };
    return read(document).replace(/[A-Za-z0-9_\-]{28,}/g, '[hidden]').replace(/\n{2,}/g, '\n').slice(0, 3500);
  }
  function frame() {
    const shown = (n) => n.getBoundingClientRect().width * n.getBoundingClientRect().height;
    const best = [...document.querySelectorAll('video, img')].filter((n) => !box.contains(n) && shown(n) > 20000).sort((a, b) => shown(b) - shown(a))[0];
    if (!best) return null;
    const w = best.videoWidth || best.naturalWidth, h = best.videoHeight || best.naturalHeight;
    if (!w || !h) return null;
    const c = document.createElement('canvas'); const k = Math.min(1, 896 / Math.max(w, h));
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    c.getContext('2d').drawImage(best, 0, 0, c.width, c.height);
    try { return c.toDataURL('image/jpeg', 0.85); } catch { return null; }
  }

  async function toCluster(text) {
    try { await api('/api/kv/draft', 'POST', { prompt: text, from: 'Kizzy' }); $('.state').textContent = 'Sent to the cluster\'s gold node'; }
    catch (e) { $('.state').textContent = e.message; }
  }
  /* Computer use runs the same gated agent as the landing page: one step at a time, risky steps wait for TJ. */
  let ask = null, screen = null;
  const answer = async (ok) => { const id = ask; ask = null; await api('/api/computer/approve', 'POST', { id, ok }); };
  async function computer(task) {
    if (screen) return;
    screen = new AbortController();
    const line = { role: 'assistant', content: 'Looking at your screen…', lane: S.mode };
    S.messages.push({ role: 'user', content: `🖥 ${task}`, lane: S.mode }, line); S.open = true; draw(); drawLog();
    const add = (t) => { line.content += `\n${t}`; drawLog(); };
    try {
      const r = await fetch('/api/computer', { method: 'POST', headers: json, body: JSON.stringify({ task }), signal: screen.signal });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || `HTTP ${r.status}`);
      const reader = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split('\n'); buf = parts.pop();
        for (const p of parts) {
          let e; try { e = JSON.parse(p); } catch { continue; }
          if (e.type === 'note') add(e.text);
          if (e.type === 'step') add(`${e.step}. ${e.say || `${e.action} ${e.target || ''}`}`);
          if (e.type === 'approve') { ask = e.id; const q = `I need your okay to ${e.what}. Type confirm, or no.`; add(q); say(q); }
          if (e.type === 'answer') { add(e.text); say(e.text); }
          if (e.type === 'error') add(`⚠ ${e.text || e.message}`);
        }
      }
    } catch (e) { add(e.name === 'AbortError' ? 'Stopped. Hands off.' : `⚠ ${e.message}`); }
    screen = null; ask = null;
  }
  async function call() {
    const st = await api('/api/gpu').catch(() => null);
    if (st?.ready && st.voice) return window.open('http://127.0.0.1:8098/', 'kizzy-live-call', 'width=560,height=820');
    S.messages.push({ role: 'assistant', content: st?.up ? `Live call is getting ready: ${st.phase}.` : 'A live call needs my voice server. Say "start kizzy live" on the home page and I will quote it first.', lane: S.mode });
    S.open = true; draw(); drawLog();
  }

  let rec = null;
  function wav16(chunks, rate) {
    const n = chunks.reduce((a, c) => a + c.length, 0), all = new Float32Array(n);
    let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
    const ratio = rate / 16000, out = Math.floor(n / ratio), b = new ArrayBuffer(44 + out * 2), v = new DataView(b);
    const w = (p, t) => { for (let i = 0; i < t.length; i++) v.setUint8(p + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + out * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, out * 2, true);
    for (let i = 0; i < out; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, all[Math.floor(i * ratio)])) * 32767, true);
    return new Blob([b], { type: 'audio/wav' });
  }
  async function talk() {
    if (rec) return rec.stop();
    const btn = $('[data-a="talk"]');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { $('.state').textContent = 'Microphone is blocked: allow it for this page'; return; }
    const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), chunks = [];
    let heard = false, quiet = 0, total = 0;
    rec = { stop: async () => {
      rec = null; node.disconnect(); src.disconnect(); stream.getTracks().forEach((t) => t.stop());
      const rate = ctx.sampleRate; ctx.close(); btn.classList.remove('on'); btn.textContent = '🎙 Talk';
      if (!heard) return;
      btn.textContent = 'Hearing you…';
      try {
        const d = await (await fetch('/api/stt', { method: 'POST', body: wav16(chunks, rate) })).json();
        const text = (d.text || '').trim();
        if (!d.ok) $('.state').textContent = d.error || 'Ears are off';
        else if (text && !/^(thank you|thanks for watching|you)\.?$/i.test(text)) send(text);
      } catch (e) { $('.state').textContent = e.message; }
      btn.textContent = '🎙 Talk';
    } };
    node.onaudioprocess = (ev) => {
      const d = ev.inputBuffer.getChannelData(0), secs = d.length / ctx.sampleRate;
      chunks.push(new Float32Array(d)); total += secs;
      const loud = Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length) > 0.015;
      if (loud) { heard = true; quiet = 0; } else quiet += secs;
      if (rec && ((heard && quiet > 1.3) || (!heard && total > 8) || total > 30)) rec.stop();
    };
    src.connect(node); node.connect(ctx.destination);
    btn.classList.add('on'); btn.textContent = '● Listening… (press to send)';
  }
  addEventListener('keydown', (e) => { if (e.altKey && (e.key === 't' || e.key === 'T')) { e.preventDefault(); talk(); } });

  async function send(words, picture) {
    if (!words) return;
    if (ask && /^(confirm|confirmed|yes|do it|go ahead)[.!]?$/i.test(words.trim())) return answer(true);
    if (ask && /^(no|nope|cancel|stop|skip)[.!]?$/i.test(words.trim())) return answer(false);
    if (screen && /^(stop|abort|cancel|hands off)[.!]?$/i.test(words.trim())) return screen.abort();
    const job = words.match(/^(?:computer|on (?:my|the) screen)[,:]?\s+(.+)$/is);
    if (job) return computer(job[1]);
    if (S.busy) return;
    const t = words.toLowerCase().replace(/[.!?,]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (/\b(send|put|give) (that|it|this|the prompt) (to|in|into|on) (the )?(cluster|backend|gold node|vanity)\b/.test(t)) { const last = [...S.messages].reverse().find((m) => m.role === 'assistant'); return last ? toCluster(last.content) : void ($('.state').textContent = 'Nothing from me to send yet'); }
    if (/^(create|make|generate|draw|design|build|write)( me)?( an?| the)? (image|picture|photo|portrait|video|clip|scene|app|website|site|prompt|agent)\b/.test(t) && window.kizzyGenerate) return window.kizzyGenerate(words);
    if (/^(hi|hey|hello) (bebe|baby)$/.test(t) && !S.server?.up) return bebe(true);
    if (/^(bye )?bye (bebe|baby|babe|bibi)$/.test(t)) return bebe(false);
    await load();
    if (!S.chat) S.chat = (await api('/api/chats', 'POST', { title: 'With Kizzy', mode: S.mode })).chat.id;
    const lane = S.mode;
    S.messages.push({ role: 'user', content: words, lane });
    const reply = { role: 'assistant', content: '', lane };
    S.messages.push(reply); drawLog();
    if (lane === 'tj' && !S.server?.ready) {
      reply.content = S.server?.up ? `I'm still getting ready (${S.server.phase}). Wait for the green light.` : 'My server is off. Press Hi Bebe first.';
      drawLog(); return save();
    }
    S.busy = true;
    const history = S.messages.slice(0, -1).filter((m) => (lane === 'task' ? m.lane === 'task' : true) && m.content).slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    const about = `TJ is on the page "${document.title}" (${location.pathname}).\n${lane === 'task' && location.pathname === '/tj-team.html' ? 'This page is private to TJ mode, so its words are not included.' : `What the page shows right now:\n${pageText()}`}`;
    const files = [{ name: 'where-tj-is.txt', type: 'text/plain', isText: true, data: about, size: about.length }];
    if (picture) files.push({ name: 'on-screen.jpg', type: 'image/jpeg', isText: false, data: picture, size: picture.length });
    let spoken = 0;
    try {
      const sse = lane === 'tj';
      const payload = sse ? { expert: 'tj', messages: history, files }
        : { expert: 'task', messages: history.map((m, i) => (i === history.length - 1 ? { ...m, content: `${m.content}\n(${about})` } : m)) };
      const r = await fetch(sse ? '/api/chat' : '/api/agent', { method: 'POST', headers: json, body: JSON.stringify(payload) });
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split(sse ? '\n\n' : '\n'); buf = parts.pop();
        for (const p of parts) {
          let o; try { o = JSON.parse(p.replace(/^data:\s*/, '')); } catch { continue; }
          if (o.type === 'delta' && o.text) {
            reply.content += o.text; drawLog();
                    /* Stream-read: only when auto-read is off; with auto-read on, we read the full response at the end. */
            if (!S.autoRead) {
              const done2 = reply.content.slice(spoken).match(/^[\s\S]*[.!?…]["')\]]*(?=\s)/)?.[0];
              if (done2 && done2.trim().length > 12) { spoken += done2.length; say(done2); }
            }
          }
          if (o.type === 'error') reply.content += `\n⚠ ${o.message}`;
        }
      }
    } catch (e) { reply.content += `\n⚠ ${e.message}`; }
    /* Auto-read: speak the full completed response once, cleanly, like natural conversation. */
    if (S.autoRead) say(reply.content.slice(0, 1200));
    else say(reply.content.slice(spoken));
    S.busy = false; drawLog(); save();
  }

  const input = () => box.querySelector('textarea');
  const take = () => { const v = input().value.trim(); input().value = ''; return v; };
  box.addEventListener('click', async (e) => {
    if (e.target.classList.contains('face') && dragged) { dragged = false; return; }
    if (e.target.classList.contains('face') && HERS && box.closest('aside')) return;
    if (e.target.classList.contains('face')) { S.open = !S.open; localStorage.setItem(`kzfOpen:${location.pathname}`, S.open ? '1' : '0'); draw(); drawLog(); place(); return; }
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'mode') await setMode(S.mode === 'tj' ? 'task' : 'tj');
    if (a === 'bebe') await bebe(!S.server?.up).catch((x) => { $('.state').textContent = x.message; });
    if (a === 'voice') { S.speak = !S.speak; localStorage.setItem('kzfSpeak', S.speak ? '1' : '0'); draw(); }
    if (a === 'autoread') { S.autoRead = !S.autoRead; if (S.autoRead) S.speak = true; localStorage.setItem('kzfAutoRead', S.autoRead ? '1' : '0'); localStorage.setItem('kzfSpeak', S.speak ? '1' : '0'); draw(); }
    if (a === 'drop') return flat(true);
    if (a === 'talk') await talk();
    if (a === 'call') await call().catch((x) => { $('.state').textContent = x.message; });
    if (a === 'computer') { const t = take(); if (t) computer(t); else if (screen) screen.abort(); else $('.state').textContent = 'Type the job first, then press 🖥'; }
    if (a === 'look') { const p = frame(); if (!p) { $('.state').textContent = 'No picture or video on screen'; return; } send(take() || 'Look at this with me. What do you see?', p); }
  });
  box.addEventListener('keydown', (e) => { if (e.target.tagName === 'TEXTAREA' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(take()); } e.stopPropagation(); });
  /* Alt+V: flip auto-read from anywhere on the page — no need to find the button. */
  document.addEventListener('keydown', (e) => { if (e.altKey && e.key === 'v') { e.preventDefault(); S.autoRead = !S.autoRead; if (S.autoRead) S.speak = true; localStorage.setItem('kzfAutoRead', S.autoRead ? '1' : '0'); localStorage.setItem('kzfSpeak', S.speak ? '1' : '0'); draw(); $('.state').textContent = S.autoRead ? "📢 Kizzy's Updates ON" : "🔇 Kizzy's Updates OFF"; setTimeout(() => draw(), 2000); } });

  /* Drag her by the face or the top of her panel, to anywhere. The spot is the same on every page she follows to. */
  let spot = null, drag = null, dragged = false;
  try { spot = JSON.parse(localStorage.getItem('kzfPos') || 'null'); } catch {}
  function place() {
    if (HERS) return dock();   // docked, not dragged
    if (!spot) return;
    const face = $('.face'), size = 92;
    const x = Math.max(4, Math.min(innerWidth - size - 4, spot.x)), y = Math.max(4, Math.min(innerHeight - size - 4, spot.y));
    const below = y < 420 && y < innerHeight / 2;         // near the top: her panel opens under her face
    const leftSide = x < 300 && x < innerWidth / 2;       // near the left: her panel opens to the right
    Object.assign(box.style, { right: leftSide ? 'auto' : `${innerWidth - x - size}px`, left: leftSide ? `${x}px` : 'auto',
      bottom: below ? 'auto' : `${innerHeight - y - size}px`, top: below ? `${y}px` : 'auto', display: 'flex', flexDirection: below ? 'column-reverse' : 'column' });
    face.style.margin = leftSide ? '0 auto 0 0' : '0 0 0 auto';
    $('.panel').style.margin = below ? '8px 0 0' : '0 0 8px';
    $('.log').style.height = `${Math.max(90, Math.min(260, (below ? innerHeight - y - size : y) - 150))}px`;
  }
  $('.face').draggable = false;
  box.addEventListener('pointerdown', (e) => {
    if (HERS || !e.target.closest('.face, .head') || e.target.closest('button')) return;
    const r = $('.face').getBoundingClientRect();
    drag = { px: e.clientX, py: e.clientY, x: r.left, y: r.top }; dragged = false;
  });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.px, dy = e.clientY - drag.py;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    dragged = true; e.preventDefault();
    spot = { x: drag.x + dx, y: drag.y + dy };
    place();
  });
  addEventListener('pointerup', () => { if (drag && dragged) localStorage.setItem('kzfPos', JSON.stringify(spot)); drag = null; });
  addEventListener('resize', place);
  if (!HERS) { $('.face').style.cursor = 'grab'; $('.face').style.touchAction = 'none'; $('.head').style.cursor = 'move'; }

  window.addEventListener('kizzy-prompt', async (e) => {
    const r = e.detail;
    await load();
    if (!S.chat) S.chat = (await api('/api/chats', 'POST', { title: 'With Kizzy', mode: S.mode })).chat.id;
    S.messages.push({ role: 'user', content: `✦ Prompt: ${r.request}`, lane: S.mode }, { role: 'assistant', content: `✦ ${r.kind} · ${r.target}${r.why ? ` · ${r.why}` : ''}\n\n${r.prompt}`, lane: S.mode });
    S.open = true; draw(); drawLog(); save();
  });
  window.addEventListener('kizzy-prompt', async (e) => {
    await load();
    if (!S.chat) S.chat = (await api('/api/chats', 'POST', { title: 'With Kizzy', mode: S.mode })).chat.id;
    S.messages.push({ role: 'assistant', content: e.detail.text, lane: S.mode });
    S.open = true; draw(); drawLog(); save();
  });
  draw(); place(); refresh().then(load);
  if (HERS && !document.getElementById('work') && localStorage.getItem('kzfFlat')) flat(true);
  setInterval(refresh, 5000);
})();
