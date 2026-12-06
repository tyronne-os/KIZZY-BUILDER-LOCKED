/* Kizzy Director — 4-member crew panel (2026-11-30 CST).
   DIRECTOR · STYLIST · CAMERA · JEV fire in sequence; the crew panel shows each one live.
   Type "direct" alone to manage keys. Keys go only to /api/director/keys. */
(() => {
  const $ = (s) => document.querySelector(s);
  const box = $('#prompt'), btn = $('#direct'), note = $('#note');
  if (!box || !btn) return;
  const say = (t, bad) => { note.textContent = t; note.style.color = bad ? '#ff8a80' : ''; };

  const api = async (p, b) => {
    const r = await fetch(p, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : undefined);
    const d = await r.json(); if (!d.ok) throw new Error(d.error); return d;
  };

  const estate = () => {
    for (const [id, e] of [['#mLite', 'lite'], ['#mStandard', 'standard'], ['#mFlagship', 'flagship']]) {
      if ($(id)?.getAttribute('aria-pressed') === 'true') return e;
    }
    return (typeof S !== 'undefined' && S.engine) || 'highclere';
  };

  /* ── Crew panel: intake first (Art Director + Stylist), then Director, Camera, Jev. Hover a name to see the model
     that answered; orange means a fallback model answered. A second row shows THE BAR gates. ── */
  const CREW = ['ART_DIRECTOR', 'STYLIST', 'DIRECTOR', 'CAMERA', 'JEV'];
  const CREW_LABEL = { ART_DIRECTOR: '🎨 Art Director', STYLIST: '✨ Stylist', DIRECTOR: '🎬 Director', CAMERA: '📷 Camera', JEV: '⚖️ Jev' };
  let crewEl = null, gateEl = null;

  function buildCrewPanel() {
    if (crewEl) return;
    crewEl = document.createElement('div');
    crewEl.id = 'crew-panel';
    crewEl.style.cssText = 'display:flex;flex-wrap:wrap;gap:12px;margin:8px 0 4px;padding:8px 12px;background:rgba(0,0,0,.35);border-radius:8px;font-size:12px;letter-spacing:.04em';
    for (const name of CREW) {
      const el = document.createElement('span');
      el.id = `crew-${name}`;
      el.textContent = CREW_LABEL[name];
      el.style.cssText = 'opacity:.35;transition:all .3s';
      crewEl.append(el);
    }
    gateEl = document.createElement('div');
    gateEl.id = 'gate-panel';
    gateEl.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px;font-size:11px';
    note.insertAdjacentElement('afterend', crewEl);
    crewEl.insertAdjacentElement('afterend', gateEl);
  }

  function crewSet(name, status, info = {}) {
    const el = crewEl?.querySelector(`#crew-${name}`); if (!el) return;
    if (info.model) el.title = `${info.model}${info.fallback ? ' (fallback)' : ''}`;
    if (status === 'start') { el.style.opacity = '1'; el.style.color = '#ffe082'; el.style.fontWeight = '700'; }
    else if (status === 'done') { el.style.opacity = '1'; el.style.color = info.fallback ? '#ffb74d' : '#a5d6a7'; el.style.fontWeight = '400'; }
    else if (status === 'error') { el.style.opacity = '1'; el.style.color = '#ef9a9a'; el.style.fontWeight = '400'; }
  }

  function resetCrew() {
    for (const name of CREW) {
      const el = crewEl?.querySelector(`#crew-${name}`); if (!el) continue;
      el.style.opacity = '.35'; el.style.color = ''; el.style.fontWeight = ''; el.title = '';
    }
    if (gateEl) gateEl.replaceChildren();
  }

  function showGates(gates = []) {
    gateEl.replaceChildren(...gates.map((g) => {
      const c = document.createElement('span');
      c.textContent = `${g.pass ? '✓' : '✗'} ${g.id} ${g.name}`;
      c.title = g.why || '';
      c.style.cssText = `padding:2px 8px;border-radius:99px;border:1px solid ${g.pass ? '#4caf50' : '#e57373'};color:${g.pass ? '#a5d6a7' : '#ef9a9a'}`;
      return c;
    }));
  }

  /* ── Photo pre-pass for the Art Director: reads exposure and corrects it in the browser before intake ── */
  function readRefFile() {
    const inp = document.getElementById('refFile');
    const f = inp?.files?.[0];
    if (!f) return Promise.resolve(null);
    return new Promise((res) => {
      const r = new FileReader();
      r.onload = (e) => res(e.target.result);
      r.readAsDataURL(f);
    });
  }

  function enhanceFrame(dataUrl) {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)); // phone photos can be 12 MP; 1600 px is plenty to read
        c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);

        /* Analyze brightness */
        const px = ctx.getImageData(0, 0, c.width, c.height).data;
        let lum = 0;
        for (let i = 0; i < px.length; i += 4) lum += (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114);
        const avgLum = lum / (px.length / 4);

        /* Apply corrections via CSS filter on a second pass */
        const brightness = avgLum < 60 ? 1.4 : avgLum > 200 ? 0.8 : 1.0;
        const contrast   = avgLum < 60 ? 1.3 : 1.1;

        const c2 = document.createElement('canvas');
        c2.width = c.width; c2.height = c.height;
        const ctx2 = c2.getContext('2d');
        ctx2.filter = `brightness(${brightness}) contrast(${contrast}) saturate(1.05)`;
        ctx2.drawImage(c, 0, 0);

        const quality = avgLum < 40 ? 'very dark' : avgLum < 80 ? 'dark' : avgLum > 220 ? 'blown-out' : 'ok';
        res({ dataUrl: c2.toDataURL('image/jpeg', 0.92), quality, avgLum: Math.round(avgLum) });
      };
      img.onerror = () => res({ dataUrl, quality: 'unreadable', avgLum: 0 });
      img.src = dataUrl;
    });
  }

  /* SSE-based compose + confirm: crew events arrive as the pipeline runs. */
  async function ssePost(path, body) {
    return new Promise((resolve, reject) => {
      const ctrl = new AbortController();
      let result = null;
      fetch(path, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
        body: JSON.stringify(body),
      }).then(async (res) => {
        if (!res.ok) { const t = await res.text(); return reject(new Error(t)); }
        const reader = res.body.getReader(), dec = new TextDecoder();
        let buf = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const lines = buf.split('\n'); buf = lines.pop();
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            const d = JSON.parse(line.slice(6));
            if (typeof d.crew === 'string') crewSet(d.crew, d.status, d); // the final result also has a crew list
            else result = d;
          }
        }
        if (!result?.ok) return reject(new Error(result?.error || 'no result'));
        resolve(result);
      }).catch(reject);
    });
  }

  function keysDialog(st) {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog" style="display:grid;gap:8px;min-width:340px">
      <b>Kizzy Director — Crew keys</b>
      <label>DeepSeek / Vultr Inference key ${st.deepseek ? '· saved' : ''}<input type="password" name="deepseekKey" autocomplete="off"></label>
      <label>JEV key ${st.jev ? '· saved' : ''}<input type="password" name="jevKey" autocomplete="off"></label>
      <small>DIRECTOR · STYLIST · CAMERA run on NVIDIA NIM (your saved key).</small>
      <menu style="display:flex;gap:8px;padding:0"><button value="save">Save</button><button value="cancel">Cancel</button></menu></form>`;
    document.body.append(d);
    d.addEventListener('close', async () => {
      if (d.returnValue === 'save') {
        const f = Object.fromEntries(new FormData(d.querySelector('form')));
        try { const s = await api('/api/director/keys', f); say(`Keys saved · DeepSeek ${s.deepseek ? '✓' : '✗'} · JEV ${s.jev ? '✓' : '✗'}`); }
        catch (e) { say(e.message, true); }
      }
      d.remove();
    });
    d.showModal();
  }

  async function run() {
    const text = box.value.trim();
    if (/^direct$/i.test(text)) { box.value = ''; return keysDialog(await api('/api/director/status')); }
    if (!text) return say('Describe the shot first, then press Direct.', true);
    btn.disabled = true;
    buildCrewPanel(); resetCrew();
    try {
      say('Intake: Art Director and Stylist are on it…');
      /* The reference photo is the Art Director's to read. Camera and Jev judge renders, never the input photo. */
      let image = '', photoNote = '';
      const raw = await readRefFile();
      if (raw) {
        try { const e = await enhanceFrame(raw); image = e.dataUrl; photoNote = `browser pre-pass: exposure ${e.quality} (luminance ${e.avgLum}), ${e.quality === 'ok' ? 'unchanged' : 'corrected'}`; }
        catch { image = raw; }
      }
      const run = await ssePost('/api/director/compose', { request: text, estate: estate(), image, photoNote });
      box.value = run.prompt; box.dispatchEvent(new Event('input'));
      if (run.brief?.star) say(`Brief: ${run.brief.star.name} — ${run.brief.star.purpose}. Jev is checking…`);
      let v = await ssePost('/api/director/confirm', { prompt: run.prompt, run: { brief: run.brief, look: run.look, crew: run.crew } });
      showGates(v.gates);
      /* One revision round: intake stands (G1 passed), the Director rewrites with Jev's and the gates' fix. */
      if (!v.pass && !v.failedGates?.includes('G1')) {
        say(`Revising · ${v.fix}`);
        const again = await ssePost('/api/director/compose', { request: text, estate: estate(), intake: { brief: run.brief, look: run.look, refs: [], crew: run.crew }, fix: v.fix });
        box.value = again.prompt; box.dispatchEvent(new Event('input'));
        v = await ssePost('/api/director/confirm', { prompt: again.prompt, run: { brief: run.brief, look: run.look, crew: again.crew } });
        showGates(v.gates);
      }
      say(v.pass ? 'PASSED THE BAR — ready to render.' : `NOT YET · ${v.fix}`, !v.pass);
    } catch (e) { say(`Crew error: ${e.message}`, true); }
    finally { btn.disabled = false; }
  }

  btn.addEventListener('click', run);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && /^direct$/i.test(box.value.trim())) { e.preventDefault(); run(); } });
})();
