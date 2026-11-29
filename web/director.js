/* Kizzy Director in the Highclere composer (2026-11-29 CST). Type "direct" alone to add keys; press Direct to
   rewrite the prompt to TJ's standard and have JEV confirm it. Keys go only to /api/director/keys. */
(() => {
  const $ = (s) => document.querySelector(s);
  const box = $('#prompt'), btn = $('#direct'), note = $('#note');
  if (!box || !btn) return;
  const say = (t, bad) => { note.textContent = t; note.style.color = bad ? '#ff8a80' : ''; };
  const api = async (p, b) => { const r = await fetch(p, b ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) } : undefined); const d = await r.json(); if (!d.ok) throw new Error(d.error); return d; };
  const estate = () => {
    for (const [id, e] of [['#mLite', 'lite'], ['#mStandard', 'standard'], ['#mFlagship', 'flagship']]) {
      if ($(id)?.getAttribute('aria-pressed') === 'true') return e;
    }
    return (typeof S !== 'undefined' && S.engine) || 'highclere';
  };

  function keysDialog(st) {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog" style="display:grid;gap:8px;min-width:340px">
      <b>Kizzy Director keys</b>
      <label>DeepSeek key (Vultr Inference) ${st.deepseek ? '· saved, leave blank' : ''}<input type="password" name="deepseekKey" autocomplete="off"></label>
      <label>JEV key ${st.jev ? '· saved, leave blank' : ''}<input type="password" name="jevKey" autocomplete="off"></label>
      <small>Jev key from console.typesafe.ai/keys. Model: jev-latest.</small>
      <menu style="display:flex;gap:8px;padding:0"><button value="save">Save</button><button value="cancel">Cancel</button></menu></form>`;
    document.body.append(d);
    d.addEventListener('close', async () => {
      if (d.returnValue === 'save') {
        const f = Object.fromEntries(new FormData(d.querySelector('form')));
        try { const s = await api('/api/director/keys', f); say(`Director keys saved · DeepSeek ${s.deepseek ? 'ready' : 'missing'} · JEV ${s.jev ? 'ready' : 'missing'}`); }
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
    try {
      say('Director of Photography is rewriting the shot…');
      const { prompt } = await api('/api/director/compose', { request: text, estate: estate() });
      box.value = prompt; box.dispatchEvent(new Event('input'));
      say('JEV is confirming against the standard…');
      const v = await api('/api/director/confirm', { prompt });
      const failed = Object.entries(v.items || {}).filter(([, x]) => x?.pass === false).map(([k, x]) => `${k}: ${x.note}`);
      say(v.pass ? 'CONFIRMED by JEV: meets the standard. Ready to render.' : `NOT CONFIRMED · ${failed.join(' · ')}${v.fix ? ` · Fix: ${v.fix}` : ''}`, !v.pass);
    } catch (e) { say(`Director: ${e.message}`, true); }
    finally { btn.disabled = false; }
  }
  btn.addEventListener('click', run);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && /^direct$/i.test(box.value.trim())) { e.preventDefault(); run(); } });
})();
