/* The Prompt button in the TJ MODE bar: pick a master template, get a fresh prompt in the box. Shows only in TJ mode
   (the mode is TJ, or an estate server is lit). */
(() => {
  const bar = document.getElementById('estate');
  if (!bar) return;
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const api = async (url, body) => { const r = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined); const d = await r.json(); if (!d.ok) throw new Error(d.error); return d; };
  const say = (text, bad) => { const m = bar.querySelector('#eMsg'); m.textContent = text; m.classList.toggle('bad', !!bad); };

  const pick = el('select', { ariaLabel: 'Master prompt' });
  const go = el('button', { type: 'button', className: 'go', textContent: '✦ Prompt' });
  const edit = el('button', { type: 'button', textContent: 'My templates' });
  const row = el('div', { className: 'erow', id: 'ePrompt', hidden: true }, go, pick, edit);
  const area = el('textarea', { rows: 8, ariaLabel: 'Templates' });
  const save = el('button', { type: 'button', className: 'go', textContent: 'Save templates' });
  const box = el('div', { className: 'etemplates', hidden: true },
    el('div', { className: 'muted small', textContent: 'First line is the name, the rest is the template. {this|or that} picks one. Put --- on its own line between templates.' }), area, save);
  bar.querySelector('#eMsg').before(row, box);

  let templates = [];
  const draw = () => pick.replaceChildren(new Option('Surprise me', ''), ...templates.map((t) => new Option(t.name, t.name)));
  const load = async () => { templates = (await api('/api/tj-prompt')).templates; draw(); };
  go.onclick = async () => {
    try {
      const d = await api('/api/tj-prompt/generate', { name: pick.value });
      const words = bar.querySelector('#eText');
      words.value = d.prompt; words.focus();
      say(`From "${d.name}". Change anything, then press Enter.`);
    } catch (e) { say(e.message, true); }
  };
  edit.onclick = () => {
    box.hidden = !box.hidden;
    if (!box.hidden) area.value = templates.map((t) => `${t.name}\n${t.template}`).join('\n---\n');
  };
  save.onclick = async () => {
    const parsed = area.value.split(/^\s*---\s*$/m).map((b) => b.trim()).filter(Boolean).map((b) => { const i = b.indexOf('\n'); return i < 0 ? { name: b.slice(0, 40), template: b } : { name: b.slice(0, i).trim(), template: b.slice(i + 1).trim() }; });
    try { templates = (await api('/api/tj-prompt/save', { templates: parsed })).templates; draw(); box.hidden = true; say(`${templates.length} templates saved on this computer.`); }
    catch (e) { say(e.message, true); }
  };

  async function show() {
    try {
      const [r, up] = await Promise.all([api('/api/rhythm').catch(() => ({})), api('/api/bye').catch(() => ({ up: [] }))]);
      const tj = r.mode === 'tj' || (up.up || []).length > 0;
      row.hidden = !tj;
      if (!tj) box.hidden = true;
    } catch {}
  }
  load().catch((e) => say(e.message, true));
  show(); setInterval(show, 5000);
})();
