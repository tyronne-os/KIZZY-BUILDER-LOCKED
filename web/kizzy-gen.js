/* ✦ Prompt: Kizzy's master prompt generator, in her bar on every page (server/mastergen.mjs). */
(() => {
  if (window.parent !== window || window.kizzyGenOn) return;
  window.kizzyGenOn = true;
  const box = document.createElement('div');
  box.innerHTML = `<style>#kzgPop{position:fixed;z-index:2147483000;width:420px;box-sizing:border-box;overflow:auto;background:#0d0618;color:#eee;border:1px solid #c9a5ff;border-radius:14px;padding:14px;box-shadow:0 12px 40px #000a;font:14px/1.4 system-ui,sans-serif}
#kzgPop[hidden]{display:none}#kzgPop textarea,#kzgPop select,#kzgPop input{width:100%;box-sizing:border-box;margin:3px 0 8px;padding:7px;border-radius:8px;border:1px solid #6a5390;background:#160b2a;color:#fff;font:inherit}
#kzgPop button{margin:4px 6px 0 0;padding:7px 12px;border-radius:8px;border:1px solid #c9a5ff;background:#c9a5ff;color:#1a0b2e;font-weight:700;cursor:pointer}
#kzgPop .x{position:absolute;top:4px;right:8px;margin:0;padding:0 6px;border:0;background:none;color:#c9a5ff;font-size:22px}
#kzgPop pre{white-space:pre-wrap;max-height:260px;overflow:auto;background:#160b2a;border-radius:8px;padding:8px;font-size:12.5px}#kzgPop small{color:#b9a8dd}
#kzgBtn{border:1px solid #c9a5ff;border-radius:99px;background:#160b2a;color:#c9a5ff;padding:1px 8px;font:700 11px/1.6 system-ui,sans-serif;white-space:nowrap;cursor:pointer}</style>
<button type="button" id="kzgBtn" title="Master prompt generator">✦ Prompt</button>
<div id="kzgPop" hidden role="dialog" aria-label="Master prompt generator"><button type="button" class="x" aria-label="Close">×</button>
<b>Master prompt</b> <small id="kzgMode"></small>
<textarea id="kzgReq" rows="3" placeholder="What should she make? An image, a video, an app, an agent…"></textarea>
<label>Preset<select id="kzgPreset"><option value="">Kizzy decides</option></select></label>
<details><summary><small>Advanced (Kizzy sets these; change only if something is wrong)</small></summary>
<label>Kind<select id="kzgKind"><option value="">Kizzy decides</option></select></label>
<label>Target<select id="kzgTarget"><option value="">Kizzy decides</option></select></label>
<label>Ratio<input id="kzgRatio" placeholder="auto"></label><label>Lens<input id="kzgLens" placeholder="auto"></label><label>Light<input id="kzgLight" placeholder="auto"></label></details>
<button type="button" data-a="go">Write the prompt</button><div id="kzgSay" role="status"></div>
<div id="kzgOut" hidden><small id="kzgWhy"></small><pre id="kzgText"></pre><button type="button" data-a="copy">Copy</button><button type="button" data-a="cluster">→ Highclere</button></div></div>`;
  document.body.appendChild(box);
  const $ = (id) => box.querySelector(`#${id}`), btn = $('kzgBtn'), pop = $('kzgPop');
  btn.remove();
  const her = () => document.getElementById('kzAgent') || document.getElementById('kzf');
  const mode = () => (window.S?.expert === 'tj' || /TJ MODE/.test(document.querySelector('#kzf .state')?.textContent || '') ? 'tj' : 'task');
  function place() {
    const home = document.querySelector('#kzAgent .kzBar') || document.querySelector('#kzf .head');
    if (home && btn.parentElement !== home) home.appendChild(btn);
    const r = her()?.getBoundingClientRect(); if (!r) return;
    pop.style.bottom = `${innerHeight - r.top + 8}px`; pop.style.maxHeight = `${Math.max(160, r.top - 16)}px`;
    pop.style.left = `${Math.max(8, Math.min(r.right - 420, innerWidth - 428))}px`;
  }
  fetch('/api/mastergen').then((r) => r.json()).then((d) => {
    for (const p of d.presets || []) $('kzgPreset').append(new Option(p.name, p.id));
    for (const k of d.kinds || []) $('kzgKind').append(new Option(k, k));
    for (const t of d.targets || []) $('kzgTarget').append(new Option(t, t));
  }).catch(() => {});
  let last = null;
  async function go() {
    $('kzgSay').textContent = 'Writing…'; $('kzgOut').hidden = true;
    try {
      const r = await fetch('/api/mastergen', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request: $('kzgReq').value, mode: mode(), preset: $('kzgPreset').value, kind: $('kzgKind').value, target: $('kzgTarget').value, settings: { ratio: $('kzgRatio').value, lens: $('kzgLens').value, light: $('kzgLight').value } }) });
      const d = await r.json(); if (!d.ok) throw new Error(d.error || 'Restart Kizzy to load the generator.');
      last = d.result; $('kzgText').textContent = last.prompt;
      $('kzgWhy').textContent = `${last.kind} · ${last.target} · ${last.why || ''}${last.note ? ` · ${last.note}` : ''}`;
      $('kzgOut').hidden = false; $('kzgSay').textContent = '';
    } catch (e) { $('kzgSay').textContent = e.message; }
  }
  /* Kizzy opens it herself when asked to make a picture, video, app or prompt. */
  window.kizzyGenerate = (text) => { $('kzgReq').value = text; pop.hidden = false; place(); go(); };
  btn.addEventListener('click', () => { pop.hidden = !pop.hidden; $('kzgMode').textContent = mode() === 'tj' ? '· TJ mode, on this computer' : '· Task mode, safe for work'; place(); });
  for (const ev of ['pointerdown', 'pointerup']) btn.addEventListener(ev, (e) => e.stopPropagation());
  pop.addEventListener('click', async (e) => {
    if (e.target.classList.contains('x')) pop.hidden = true;
    const a = e.target.dataset?.a;
    if (a === 'go') go();
    if (a === 'copy' && last) { await navigator.clipboard.writeText(last.prompt).catch(() => {}); $('kzgSay').textContent = 'Copied.'; }
    if (a === 'cluster' && last) { await fetch('/api/kv/draft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: last.prompt, from: 'Kizzy' }) }); $('kzgSay').textContent = 'Sent to Highclere.'; }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') pop.hidden = true; });
  addEventListener('resize', place);
  place(); setInterval(place, 3000);
})();
