/* ✦ Prompt: Kizzy's master prompt generator (server/mastergen.mjs). Opens as a full landscape overlay; when the prompt
   is written the overlay clears and the prompt lands in Kizzy's chat (event "kizzy-prompt"). */
(() => {
  if (window.parent !== window || window.kizzyGenOn) return;
  window.kizzyGenOn = true;
  const box = document.createElement('div');
  box.innerHTML = `<style>
#kzgPop{position:fixed;inset:3vh 3vw;z-index:2147483000;display:grid;grid-template-columns:1.25fr 1fr;gap:28px;box-sizing:border-box;overflow:auto;background:#0d0618;color:#eee;border:2px solid #c9a5ff;border-radius:22px;padding:32px 36px;box-shadow:0 0 0 100vmax rgba(5,2,12,.78),0 30px 80px #000;font:17px/1.45 system-ui,sans-serif}
#kzgPop[hidden]{display:none}#kzgPop h2{margin:0 0 4px;font-size:30px;letter-spacing:.06em;color:#c9a5ff}#kzgPop h3{margin:18px 0 8px;font-size:14px;letter-spacing:.14em;color:#c9a5ff}
#kzgPop textarea,#kzgPop select,#kzgPop input{width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #6a5390;background:#160b2a;color:#fff;font:inherit}
#kzgPop textarea{min-height:170px;resize:vertical;font-size:20px}
#kzgPop .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#kzgPop .card{text-align:left;padding:12px;border-radius:12px;border:2px solid #3a2d52;background:#160b2a;color:#eee;cursor:pointer;font:inherit}
#kzgPop .card.on{border-color:#c9a5ff;background:#2a1a45}#kzgPop .card small{display:block;color:#b9a8dd}
#kzgPop .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}#kzgPop label{display:flex;flex-direction:column;gap:4px;color:#d9c8ff;font-size:14px}
#kzgPop .go{margin-top:18px;width:100%;padding:16px;border:0;border-radius:14px;background:linear-gradient(100deg,#8b5cf6,#c9a5ff,#e9d5ff);color:#1a0b2e;font:800 20px system-ui;letter-spacing:.12em;cursor:pointer}
#kzgPop .x{position:absolute;top:10px;right:18px;border:0;background:none;color:#c9a5ff;font-size:38px;cursor:pointer}
#kzgPop .side{border-left:1px solid #3a2d52;padding-left:28px}#kzgPop .note{color:#b9a8dd;font-size:15px}#kzgSay{color:#ffb0be;margin-top:10px}
#kzgBtn{border:1px solid #c9a5ff;border-radius:99px;background:#160b2a;color:#c9a5ff;padding:1px 8px;font:700 11px/1.6 system-ui,sans-serif;white-space:nowrap;cursor:pointer}</style>
<button type="button" id="kzgBtn" title="Master prompt generator">✦ Prompt</button>
<div id="kzgPop" hidden role="dialog" aria-label="Master prompt generator"><button type="button" class="x" aria-label="Close">×</button>
<div><h2>MASTER PROMPT</h2><div class="note" id="kzgMode"></div>
<h3>WHAT SHOULD SHE MAKE</h3><textarea id="kzgReq" placeholder="An image, a video, an app, an agent… say it plainly."></textarea>
<h3>PRESETS</h3><div class="cards" id="kzgCards"></div>
<h3>SAVED PROMPTS · THE BAR</h3><div class="grid"><label>Item<select id="kzgSaved"><option value="">Pick an item</option></select></label><label>&nbsp;<button type="button" class="go" data-a="saved" style="margin:0;padding:12px;font-size:15px">USE THIS PROMPT</button></label></div>
<button type="button" class="go" data-a="go">WRITE THE PROMPT</button><button type="button" class="go" data-a="bar" style="margin-top:10px;background:linear-gradient(100deg,#7a5a12,#f6d77a,#fff6cf)">THE BAR</button><div id="kzgSay" role="status"></div></div>
<div class="side"><h3>SETTINGS · KIZZY SETS THESE</h3><div class="grid">
<label>Kind<select id="kzgKind"><option value="">Kizzy decides</option></select></label>
<label>Target<select id="kzgTarget"><option value="">Kizzy decides</option></select></label>
<label>Ratio<input id="kzgRatio" placeholder="Kizzy decides"></label><label>Length<input id="kzgSecs" placeholder="Kizzy decides"></label>
<label>Lens<input id="kzgLens" placeholder="Kizzy decides"></label><label>Light<input id="kzgLight" placeholder="Kizzy decides"></label>
<label>Look / theme<input id="kzgLook" placeholder="Kizzy decides"></label><label>Avoid<input id="kzgAvoid" placeholder="Kizzy decides"></label></div>
<h3>THE STANDARD</h3><div class="note">Written the way Anthropic engineers prompt the top Claude model: goal first, full context, specifics instead of adjectives, and what a great first take looks like. People prompts follow the Highclere realism rules; app and agent prompts are full build specs for Fable.</div>
<h3>WHEN IT IS WRITTEN</h3><div class="note">This closes and the prompt appears in Kizzy's chat, ready to copy or send to Highclere.</div></div></div>`;
  document.body.appendChild(box);
  const $ = (id) => box.querySelector(`#${id}`), btn = $('kzgBtn'), pop = $('kzgPop');
  btn.remove();
  let preset = '';
  const mode = () => (window.S?.expert === 'tj' || /TJ MODE/.test(document.querySelector('#kzf .state')?.textContent || '') ? 'tj' : 'task');
  function place() { const home = document.querySelector('#kzAgent .kzBar') || document.querySelector('#kzf .head'); if (home && btn.parentElement !== home) home.appendChild(btn); }
  fetch('/api/mastergen').then((r) => r.json()).then((d) => {
    for (const p of d.presets || []) { const c = document.createElement('button'); c.type = 'button'; c.className = 'card'; c.dataset.p = p.id; c.innerHTML = `<b></b><small></small>`; c.querySelector('b').textContent = p.name; c.querySelector('small').textContent = `${p.kind} · ${p.target}`; $('kzgCards').append(c); }
    for (const k of d.kinds || []) $('kzgKind').append(new Option(k, k));
    for (const t of d.targets || []) $('kzgTarget').append(new Option(t, t));
    for (const s of d.saved || []) if (s.saved) $('kzgSaved').append(new Option(`${s.id} · ${s.kind} · ${s.type}`, s.id));
    if (!$('kzgSaved').options.length) $('kzgSaved').append(new Option('No saved prompts yet', ''));
  }).catch(() => {});
  const open = () => { pop.hidden = false; $('kzgMode').textContent = mode() === 'tj' ? 'TJ mode · written on this computer, not kept' : 'Task mode · safe for work'; $('kzgReq').focus(); };
  async function go() {
    $('kzgSay').textContent = 'Kizzy is writing…';
    try {
      const v = (id) => $(id).value;
      const r = await fetch('/api/mastergen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request: v('kzgReq'), mode: mode(), preset, kind: v('kzgKind'), target: v('kzgTarget'),
        settings: { ratio: v('kzgRatio'), seconds: v('kzgSecs'), lens: v('kzgLens'), light: v('kzgLight'), look: v('kzgLook'), avoid: v('kzgAvoid') } }) });
      const d = await r.json(); if (!d.ok) throw new Error(d.error || 'Restart Kizzy to load the generator.');
      const x = d.result;
      window.dispatchEvent(new CustomEvent('kizzy-prompt', { detail: { text: `✦ Master prompt · ${x.kind} · ${x.target}\n${x.why || ''}${x.note ? `\nNote: ${x.note}` : ''}\n\n${x.prompt}`, prompt: x.prompt, mode: mode() } }));
      $('kzgSay').textContent = ''; $('kzgReq').value = ''; pop.hidden = true;
    } catch (e) { $('kzgSay').textContent = e.message; }
  }
  window.kizzyGenerate = (text) => { open(); $('kzgReq').value = text; go(); };
  /* A saved THE BAR prompt, by item number: the prompt itself, not a new one. */
  async function useSaved() {
    const id = $('kzgSaved').value;
    if (!id) { $('kzgSay').textContent = 'Pick an item first.'; return; }
    $('kzgSay').textContent = 'Loading the saved prompt…';
    try {
      const d = await (await fetch(`/api/mastergen/saved?id=${encodeURIComponent(id)}`)).json();
      if (!d.ok) throw new Error(d.error || 'Restart Kizzy to load saved prompts.');
      window.dispatchEvent(new CustomEvent('kizzy-prompt', { detail: { text: `✦ THE BAR · ${d.id} · ${d.kind} · ${d.type}\n${d.request}\n\n${d.prompt}`, prompt: d.prompt, mode: mode() } }));
      $('kzgSay').textContent = ''; pop.hidden = true;
    } catch (e) { $('kzgSay').textContent = e.message; }
  }
  btn.addEventListener('click', open);
  for (const ev of ['pointerdown', 'pointerup']) btn.addEventListener(ev, (e) => e.stopPropagation());
  pop.addEventListener('click', (e) => {
    if (e.target.classList.contains('x')) pop.hidden = true;
    const c = e.target.closest('.card'); if (c) { preset = preset === c.dataset.p ? '' : c.dataset.p; box.querySelectorAll('.card').forEach((n) => n.classList.toggle('on', n.dataset.p === preset)); }
    if (e.target.dataset?.a === 'go') go();
    if (e.target.dataset?.a === 'saved') useSaved();
    if (e.target.dataset?.a === 'bar') { pop.hidden = true; window.kizzyBar?.(); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.hidden = true; });
  place(); setInterval(place, 3000);

  /* THE BAR: the same 20 cases every run, scored by DeepSeek and Jev. */
  const bar = document.createElement('div');
  bar.id = 'kzbPop'; bar.hidden = true; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-label', 'THE BAR');
  bar.style.cssText = 'position:fixed;inset:3vh 3vw;z-index:2147483001;overflow:auto;box-sizing:border-box;background:#0d0618;color:#eee;border:2px solid #f6d77a;border-radius:22px;padding:30px 36px;box-shadow:0 0 0 100vmax rgba(5,2,12,.8);font:16px/1.45 system-ui,sans-serif';
  document.body.append(bar);
  const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let B = null;
  function drawBar(live = []) {
    const last = live.length ? null : B.last;
    const rows = (live.length ? live : last?.results || []).map((r) => `<tr><td>${r.id}</td><td>${r.type}</td><td>${r.error ? esc(r.error) : r.mean}</td><td>${r.deepseekPass ? '✓' : '✗'}</td><td>${esc(r.jev)}</td><td>${r.fidelity ?? '—'}${r.lensSeen === true ? ' · lens ✓' : r.lensSeen === false ? ' · lens ✗' : ''}</td><td style="color:${r.pass ? '#34d399' : '#f87171'}">${r.pass ? 'PASS' : 'FAIL'}</td><td>${esc(r.fix || '')}</td></tr>`).join('');
    bar.innerHTML = `<button data-b="x" style="position:absolute;top:10px;right:18px;border:0;background:none;color:#f6d77a;font-size:38px;cursor:pointer">×</button>
<h2 style="margin:0;color:#f6d77a;letter-spacing:.08em;font-size:30px">THE BAR · ${B.version}</h2>
<div style="color:#b9a8dd">${B.suite.length} fixed cases (10 stills, 10 ten-second videos). Officials: DeepSeek scores, Jev confirms. Writes and scores prompts only: no render, no GPU.</div>
<div style="margin:14px 0">${B.history.map((h) => `<span style="display:inline-block;margin:0 8px 6px 0;padding:4px 10px;border:1px solid #6a5390;border-radius:99px">${new Date(h.at).toLocaleString()} · ${h.lens ? `${h.lens} · ` : ''}${h.saved ? 'saved · ' : ''}${h.passed}/${h.cases} pass · mean ${h.mean}${h.change != null ? ` (${h.change >= 0 ? '+' : ''}${h.change})` : ''}</span>`).join('') || 'No runs yet.'}</div>
<select id="kzbLens" style="padding:10px;border-radius:10px;background:#160b2a;color:#fff;border:1px solid #6a5390;margin-right:8px"><option value="">No lens key</option>${(B.lenses || []).map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select><label style="display:inline-flex;gap:6px;align-items:center;margin-right:10px;color:#b9a8dd"><input type="checkbox" id="kzbSaved"> saved prompts (${(B.saved || []).length})</label><button data-b="run" style="padding:12px 22px;border:0;border-radius:12px;background:#f6d77a;color:#2a1a02;font:800 16px system-ui;letter-spacing:.1em;cursor:pointer">RUN THE BAR</button> <span id="kzbSay" style="color:#ffb0be"></span>
<table style="width:100%;margin-top:16px;border-collapse:collapse;font-size:14px"><tr style="color:#f6d77a;text-align:left"><th>Case</th><th>Type</th><th>Score</th><th>DeepSeek</th><th>Jev</th><th>Fidelity</th><th>Result</th><th>Fix</th></tr>${rows}</table>
<h3 style="color:#f6d77a;margin-top:22px">ADVANCED SETTINGS</h3>
<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">${Object.entries(B.settings).map(([g, v]) => `<div><b style="color:#c9a5ff">${g}</b>${Object.entries(v).map(([k, x]) => `<label style="display:flex;flex-direction:column;font-size:13px;margin-top:6px">${k}<input data-g="${g}" data-k="${k}" value="${esc(x)}" style="padding:6px;border-radius:8px;border:1px solid #6a5390;background:#160b2a;color:#fff"></label>`).join('')}</div>`).join('')}</div>
<button data-b="save" style="margin-top:14px;padding:10px 18px;border:1px solid #f6d77a;border-radius:10px;background:none;color:#f6d77a;cursor:pointer">Save settings</button>
<h3 style="color:#f6d77a;margin-top:22px">THE RULES</h3><div style="color:#b9a8dd;font-size:14px">${Object.entries(B.rubric).map(([k, v]) => `<b>${k}</b>: ${esc(v)}`).join('<br>')}</div>`;
  }
  async function loadBar() { B = await (await fetch('/api/thebar')).json(); if (!B.ok) throw new Error(B.error); drawBar(); }
  window.kizzyBar = async () => { bar.hidden = false; try { await loadBar(); } catch (e) { bar.textContent = `Restart Kizzy to load THE BAR (${e.message})`; } };
  bar.addEventListener('click', async (e) => {
    const a = e.target.dataset?.b;
    if (a === 'x') bar.hidden = true;
    if (a === 'save') { const s = {}; bar.querySelectorAll('[data-g]').forEach((i) => { (s[i.dataset.g] ||= {})[i.dataset.k] = i.value; }); await fetch('/api/thebar/settings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ settings: s }) }); await loadBar(); }
    if (a === 'run') {
      const live = []; bar.querySelector('#kzbSay').textContent = 'Running 20 cases: a few minutes…';
      const r = await fetch('/api/thebar/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lens: bar.querySelector('#kzbLens')?.value || '', saved: bar.querySelector('#kzbSaved')?.checked === true }) });
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const parts = buf.split('\n'); buf = parts.pop();
        for (const p of parts.filter(Boolean)) { const o = JSON.parse(p); if (o.case) { live.push(o.case); drawBar(live); bar.querySelector('#kzbSay').textContent = `${live.length} of 20…`; } if (o.error) bar.querySelector('#kzbSay').textContent = o.error; } }
      await loadBar();
    }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') bar.hidden = true; });
})();
