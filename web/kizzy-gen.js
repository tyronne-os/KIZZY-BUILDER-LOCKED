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
<button type="button" class="go" data-a="go">WRITE THE PROMPT</button><div id="kzgSay" role="status"></div></div>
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
  btn.addEventListener('click', open);
  for (const ev of ['pointerdown', 'pointerup']) btn.addEventListener(ev, (e) => e.stopPropagation());
  pop.addEventListener('click', (e) => {
    if (e.target.classList.contains('x')) pop.hidden = true;
    const c = e.target.closest('.card'); if (c) { preset = preset === c.dataset.p ? '' : c.dataset.p; box.querySelectorAll('.card').forEach((n) => n.classList.toggle('on', n.dataset.p === preset)); }
    if (e.target.dataset?.a === 'go') go();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.hidden = true; });
  place(); setInterval(place, 3000);
})();
