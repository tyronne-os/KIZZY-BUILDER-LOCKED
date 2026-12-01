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

  /* ── Crew panel ── */
  const CREW = ['DIRECTOR', 'STYLIST', 'CAMERA', 'JEV'];
  const CREW_LABEL = { DIRECTOR: '🎬 Director', STYLIST: '✨ Stylist', CAMERA: '📷 Camera', JEV: '⚖️ Jev' };
  let crewEl = null;

  function buildCrewPanel() {
    if (crewEl) return;
    crewEl = document.createElement('div');
    crewEl.id = 'crew-panel';
    crewEl.style.cssText = 'display:flex;gap:12px;margin:8px 0;padding:8px 12px;background:rgba(0,0,0,.35);border-radius:8px;font-size:12px;letter-spacing:.04em';
    for (const name of CREW) {
      const el = document.createElement('span');
      el.id = `crew-${name}`;
      el.textContent = CREW_LABEL[name];
      el.style.cssText = 'opacity:.35;transition:all .3s';
      crewEl.append(el);
    }
    note.insertAdjacentElement('afterend', crewEl);
  }

  function crewSet(name, status) {
    const el = crewEl?.querySelector(`#crew-${name}`); if (!el) return;
    if (status === 'start') { el.style.opacity = '1'; el.style.color = '#ffe082'; el.style.fontWeight = '700'; }
    else if (status === 'done') { el.style.opacity = '1'; el.style.color = '#a5d6a7'; el.style.fontWeight = '400'; }
    else if (status === 'error') { el.style.opacity = '1'; el.style.color = '#ef9a9a'; }
  }

  function resetCrew() {
    for (const name of CREW) {
      const el = crewEl?.querySelector(`#crew-${name}`); if (!el) continue;
      el.style.opacity = '.35'; el.style.color = ''; el.style.fontWeight = '';
    }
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
            if (d.crew) crewSet(d.crew, d.status);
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
      say('Crew is on it…');
      const { prompt } = await ssePost('/api/director/compose', { request: text, estate: estate() });
      box.value = prompt; box.dispatchEvent(new Event('input'));
      const v = await ssePost('/api/director/confirm', { prompt });
      const failed = Object.entries(v.items || {}).filter(([, x]) => x?.pass === false).map(([k, x]) => `${k}: ${x.note}`);
      say(v.pass ? 'CONFIRMED — ready to render.' : `NOT CONFIRMED · ${failed.join(' · ')}${v.fix ? ` · Fix: ${v.fix}` : ''}`, !v.pass);
    } catch (e) { say(`Crew error: ${e.message}`, true); }
    finally { btn.disabled = false; }
  }

  btn.addEventListener('click', run);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && /^direct$/i.test(box.value.trim())) { e.preventDefault(); run(); } });
})();
