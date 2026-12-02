/* Two classrooms · the book shelf is the main view (2026-12-01 CST)
   GEN EDU and Dr. Jekyll share one shelf of student book covers.
   The session panel is the power-up: dual view puts it beside the shelf,
   single view keeps the shelf as the face of the room. */
(function () {
  const G = (c, sz) => `linear-gradient(${c} 1px,transparent 1px) 0 0/${sz} ${sz},linear-gradient(90deg,${c} 1px,transparent 1px) 0 0/${sz} ${sz}`;
  const ART = {
    ring: (a) => `radial-gradient(circle at 70% 55%,transparent 0 22%,${a} 22% 23%,transparent 23% 34%,${a}66 34% 34.6%,transparent 35%),${G('rgba(255,255,255,.07)', '14px')}`,
    barcode: (a, f) => `repeating-linear-gradient(90deg,${f} 0 2px,transparent 2px 9px)`,
    grid: () => `${G('rgba(238,244,255,.18)', '20px')},${G('rgba(238,244,255,.07)', '5px')}`,
    dots: (a, f) => `radial-gradient(circle,${f} 0 1.6px,transparent 2px) 0 0/12px 12px`,
    beam: (a) => `repeating-linear-gradient(0deg,transparent 0 10px,${a}59 10px 11px),linear-gradient(90deg,transparent 48%,${a} 48% 52%,transparent 52%)`,
    blocks: () => `linear-gradient(90deg,transparent 20%,rgba(255,255,255,.9) 20% 30%,transparent 30% 45%,rgba(255,255,255,.9) 45% 55%,transparent 55% 70%,rgba(255,255,255,.9) 70% 80%,transparent 80%) 0 50%/100% 40% no-repeat`,
    hatch: (a) => `repeating-linear-gradient(45deg,transparent 0 12px,${a}80 12px 13px),repeating-linear-gradient(-45deg,transparent 0 12px,rgba(250,250,250,.12) 12px 13px)`,
    bars: (a) => `repeating-linear-gradient(0deg,${a} 0 3px,transparent 3px 9px) 0 50%/100% 60% no-repeat`,
    orbit: (a) => `radial-gradient(circle at 50% 55%,${a} 0 20%,transparent 20.5%),radial-gradient(circle at 50% 55%,transparent 0 30%,${a}59 30% 30.6%,transparent 31% 42%,${a}2e 42% 42.5%,transparent 43%)`,
  };
  const STAGE = {
    placed:           { label: 'PLACED',      color: '#6b6b8a' },
    orientation:      { label: 'ORIENTATION', color: '#f6d77a' },
    vaccination:      { label: 'VACCINATION', color: '#5ec9ff' },
    background_check: { label: 'BG CHECK',    color: '#ff8c42' },
    deployed:         { label: 'DEPLOYED',    color: '#39ff14' },
    quarantine:       { label: 'QUARANTINE',  color: '#ff4040' },
  };
  const PROVIDER = { nvidia: 'NVIDIA API', ollama: 'LOCAL', openrouter: 'OPENROUTER', vultr: 'VULTR' };
  const FALLBACK = { bg: '#1c1e28', fg: '#eef4ff', accent: '#f6d77a', line: 'rgba(255,255,255,.14)', art: 'grid', house: 'KIZZY', edition: 'EDU', field: 'Language model' };
  const R = { room: 'gen', view: 'single', shelf: [], fam: { families: [] }, sel: null };
  const $ = (id) => document.getElementById(id);
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mins = (n) => { n = Math.round(n || 0); return n >= 60 ? `${Math.floor(n / 60)}h ${String(n % 60).padStart(2, '0')}m` : `${n}m`; };
  const sizeOf = (m) => {
    const x = /(?:^|[-_/:])(\d+(?:\.\d+)?)([bmt])(?![a-z])/i.exec(String(m || '').replace(/^[^/]*\//, ''));
    return x ? x[1] + x[2].toUpperCase() : null;
  };
  const stageOf = (slot) => (slot.pipeline && slot.pipeline.stage) || 'placed';

  function toBook(slot, i) {
    const id = String(slot.model || '').toLowerCase();
    const f = (R.fam.families || []).find((x) => id.includes(x.match)) || { ...FALLBACK, name: slot.persona || slot.model };
    const st = stageOf(slot);
    return {
      ...f, slot, stage: st, stageMeta: STAGE[st] || STAGE.placed,
      size: sizeOf(slot.model) || f.size || '\u2014',
      vol: 'VOL. ' + String(i + 1).padStart(2, '0'),
      full: [f.name, f.ver].filter(Boolean).join(' '),
      provider: PROVIDER[slot.provider] || String(slot.provider || '').toUpperCase(),
      trained: slot.training_minutes || 0,
    };
  }

  function cover(b) {
    const sc = b.stageMeta.color;
    const bar = b.stage === 'deployed'
      ? `<div class="stage-bar" style="color:${sc};border-color:${sc}40">\u25cf ACTIVE</div>`
      : `<div class="stage-bar" style="color:${sc};border-color:${sc}40">${b.stageMeta.label}</div>`;
    return `<div class="cover" style="--bg:${b.bg};--fg:${b.fg};--accent:${b.accent};--line:${b.line};--art:${(ART[b.art] || ART.grid)(b.accent, b.fg)}">
      <div class="press"><span>KIZZY EDU PRESS</span><span>${b.vol}</span></div>
      <div class="art"></div>
      <div class="field">${esc(b.field)}</div>
      <div class="title">${esc(b.full)}</div>
      <div class="size">${esc(b.size)}</div>
      <div class="foot"><b>${esc(b.house)}</b><span>${esc(b.edition)}</span></div>
      ${bar}
    </div>`;
  }

  /* A book is in Dr. Jekyll once it is deployed or quarantined; every book is in GEN EDU. */
  const inJekyll = (b) => b.stage === 'deployed' || b.stage === 'quarantine';
  const booksFor = (room) => R.shelf.filter(room === 'jekyll' ? inJekyll : () => true);

  function renderRoom() {
    const list = booksFor(R.room);
    const jk = R.room === 'jekyll';
    $('rmRoom').dataset.room = R.room;
    $('rmTitle').textContent = jk ? 'Dr. Jekyll' : 'GEN EDU';
    $('rmSub').textContent = jk ? 'Each book is a dark-site staff member \u00b7 1-on-1' : 'Students in one-on-one \u00b7 pick a book';
    $('rmNote').textContent = `${list.length} book${list.length === 1 ? '' : 's'}`;
    $('genCount').textContent = booksFor('gen').length;
    $('jkCount').textContent = booksFor('jekyll').length;
    $('rmGrid').innerHTML = list.length ? list.map((b, i) =>
      `<article class="rm-book${R.sel === b.slot.slot ? ' sel' : ''}" data-slot="${b.slot.slot}" style="animation-delay:${i * 45}ms">
        ${cover(b)}
        <div class="rm-under"><span>${esc(b.full)} ${esc(b.size)}</span><span>${esc(b.provider)}</span></div>
        <div class="rm-tag"><span>training \u00b7 ${mins(b.trained)}</span><span class="${jk || b.stage === 'quarantine' ? 'hl' : ''}">${b.stage === 'quarantine' ? 'quarantine' : jk ? '\u25c7 dark site' : ''}</span></div>
      </article>`).join('')
      : `<div class="rm-empty">No book in this room yet.<br>Deployed books appear in Dr. Jekyll; every book on the shelf is in GEN EDU.<br><a href="/kizzy-edu.html">Open the shelf</a></div>`;
  }

  function openBook(slotNo) {
    const b = R.shelf.find((x) => x.slot.slot === slotNo);
    if (!b) return;
    R.sel = slotNo;
    const s = b.slot;
    const url = `/dr-jekyll.html?model=${encodeURIComponent(s.model)}&tutor=1&slot=${s.slot}`;
    $('cpTitle').textContent = `SLOT ${s.slot} \u00b7 ${b.full} ${b.size}`.trim();
    $('cpFrame').src = url;
    $('cpFrame').hidden = false;
    $('cpEmpty').hidden = true;
    $('cpFrame').title = `${b.full} ${b.size}`;
    setView('dual');
    renderRoom();
  }

  function clearPlay() {
    R.sel = null;
    $('cpFrame').src = 'about:blank';
    $('cpFrame').hidden = true;
    $('cpEmpty').hidden = false;
    $('cpTitle').textContent = 'SESSION';
    renderRoom();
  }

  function setView(v) {
    R.view = v === 'dual' ? 'dual' : 'single';
    $('split').classList.toggle('dual', R.view === 'dual');
    $('viewToggle').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.view === R.view));
    try { localStorage.setItem('kizzy.classroom.view', R.view); } catch (e) { /* private window */ }
  }

  function setRoom(room) {
    R.room = room === 'jekyll' ? 'jekyll' : 'gen';
    $('roomTabs').querySelectorAll('.roomtab').forEach((x) => x.classList.toggle('on', x.dataset.room === R.room));
    renderRoom();
    try { localStorage.setItem('kizzy.classroom.room', R.room); } catch (e) { /* private window */ }
  }

  async function load() {
    try {
      const [fam, shelf] = await Promise.all([
        fetch('/kizzy-edu-covers.json').then((r) => r.json()),
        fetch('/api/library').then((r) => r.json()),
      ]);
      R.fam = fam || { families: [] };
      R.shelf = (shelf || []).filter((s) => !s.empty && s.model).map(toBook);
    } catch (e) {
      $('rmGrid').innerHTML = `<div class="rm-empty">Could not reach the shelf (${esc(e.message)}).</div>`;
      return;
    }
    let view = 'single', room = 'gen';
    try { view = localStorage.getItem('kizzy.classroom.view') || 'single'; room = localStorage.getItem('kizzy.classroom.room') || 'gen'; } catch (e) { /* private window */ }
    setView(view);
    setRoom(room);
  }

  $('roomTabs').addEventListener('click', (e) => { const t = e.target.closest('[data-room]'); if (t) setRoom(t.dataset.room); });
  $('viewToggle').addEventListener('click', (e) => { const t = e.target.closest('[data-view]'); if (t) setView(t.dataset.view); });
  $('rmGrid').addEventListener('click', (e) => { const b = e.target.closest('.rm-book'); if (b) openBook(+b.dataset.slot); });
  $('cpClose').addEventListener('click', clearPlay);

  window.KizzyRooms = { setRoom, setView, openBook, clearPlay, state: R };
  load();
})();
