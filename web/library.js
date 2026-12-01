/* The Shelf — library UI (2026-11-30 CST) */
const BOOKS_PER_ROW = 10;
let shelfData = [];
let activeSlot = null;

async function loadShelf() {
  const r = await fetch('/api/library');
  if (!r.ok) return;
  shelfData = await r.json();
  renderShelves();
  updateStats();
}

function provClass(provider) {
  if (!provider) return 'prov-unknown';
  const p = provider.toLowerCase();
  if (p.includes('nvidia')) return 'prov-nvidia';
  if (p.includes('ollama') || p.includes('local')) return 'prov-ollama';
  if (p.includes('openrouter')) return 'prov-openrouter';
  if (p.includes('vultr')) return 'prov-vultr';
  return 'prov-unknown';
}

function heatHeight(uses) {
  if (!uses) return 0;
  return Math.min(50, Math.round(uses * 2.5));
}

function renderShelves() {
  const wrap = document.getElementById('shelves');
  wrap.innerHTML = '';
  const rows = Math.ceil(shelfData.length / BOOKS_PER_ROW);
  for (let r = 0; r < rows; r++) {
    const rowEl = document.createElement('div');
    rowEl.className = 'shelf-row';
    const lbl = document.createElement('div');
    lbl.className = 'shelf-label';
    lbl.textContent = `Slots ${r * BOOKS_PER_ROW + 1}–${Math.min((r + 1) * BOOKS_PER_ROW, shelfData.length)}`;
    rowEl.appendChild(lbl);
    const slice = shelfData.slice(r * BOOKS_PER_ROW, (r + 1) * BOOKS_PER_ROW);
    slice.forEach(s => rowEl.appendChild(makeBook(s)));
    wrap.appendChild(rowEl);
  }
}

function makeBook(s) {
  const el = document.createElement('div');
  el.className = 'book' + (s.empty ? ' empty' : ' ' + provClass(s.provider));
  el.dataset.slot = s.slot;
  if (s.empty) {
    const num = document.createElement('div');
    num.className = 'slot-num';
    num.textContent = s.slot;
    el.appendChild(num);
  } else {
    const launch = document.createElement('div');
    launch.className = 'book-launch';
    launch.textContent = '▶';
    launch.title = 'Open in AI Mode';
    launch.addEventListener('click', e => { e.stopPropagation(); openAiMode(s); });

    const heat = document.createElement('div');
    heat.className = 'book-heat';
    heat.style.height = heatHeight(s.use_count) + 'px';
    heat.title = `${s.use_count || 0} conversations`;

    const spine = document.createElement('div');
    spine.className = 'book-spine-text';
    spine.textContent = s.persona || s.model.split('/').pop();

    const badge = document.createElement('div');
    badge.className = 'book-badge';
    badge.textContent = (s.provider_meta?.label || s.provider || '').toUpperCase();

    el.appendChild(launch);
    el.appendChild(heat);
    el.appendChild(spine);
    el.appendChild(badge);
    el.addEventListener('click', () => openCover(s));
  }
  return el;
}

function updateStats() {
  const occupied = shelfData.filter(s => !s.empty);
  const totalMins = occupied.reduce((a, s) => a + (s.training_minutes || 0), 0);
  document.getElementById('stat-occupied').textContent = occupied.length + ' on shelf';
  document.getElementById('stat-empty').textContent = (shelfData.length - occupied.length) + ' empty';
  document.getElementById('stat-hours').textContent = (totalMins / 60).toFixed(1) + ' training hrs';
}

function openCover(s) {
  activeSlot = s;
  document.getElementById('cc-name').textContent = s.persona || s.model.split('/').pop();
  document.getElementById('cc-meta').textContent = s.model + ' · slot ' + s.slot;
  document.getElementById('cc-prov').textContent = s.provider_meta?.label || s.provider;
  document.getElementById('cc-uses').textContent = (s.use_count || 0).toLocaleString();
  const mins = s.training_minutes || 0;
  const hrs = mins >= 60 ? (mins / 60).toFixed(1) + ' hrs' : Math.round(mins) + ' min';
  document.getElementById('cc-time').textContent = hrs;
  const sinceDate = s.placed ? new Date(s.placed).toLocaleDateString() : '—';
  document.getElementById('cc-since').textContent = sinceDate;
  const pct = Math.min(100, Math.round((s.use_count || 0) / 2));
  document.getElementById('cc-train-bar').style.width = pct + '%';
  document.getElementById('cc-train-pct').textContent = pct + '%';
  document.getElementById('cover-overlay').classList.add('open');
}

function openAiMode(s) {
  const model = encodeURIComponent(s.model);
  const prov = encodeURIComponent(s.provider);
  const persona = encodeURIComponent(s.persona || '');
  window.location.href = `/dr-jekyll.html?model=${model}&provider=${prov}&persona=${persona}&slot=${s.slot}`;
}

document.getElementById('cover-close').addEventListener('click', () => {
  document.getElementById('cover-overlay').classList.remove('open');
  activeSlot = null;
});
document.getElementById('cover-overlay').addEventListener('click', e => {
  if (e.target === document.getElementById('cover-overlay')) {
    document.getElementById('cover-overlay').classList.remove('open');
    activeSlot = null;
  }
});
document.getElementById('cc-launch').addEventListener('click', () => {
  if (activeSlot) openAiMode(activeSlot);
});
document.getElementById('cc-remove').addEventListener('click', async () => {
  if (!activeSlot) return;
  if (!confirm(`Remove ${activeSlot.persona || activeSlot.model} from slot ${activeSlot.slot}?`)) return;
  await fetch('/api/library/' + activeSlot.slot, { method: 'DELETE' });
  document.getElementById('cover-overlay').classList.remove('open');
  activeSlot = null;
  loadShelf();
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('cover-overlay').classList.remove('open');
    activeSlot = null;
  }
});

loadShelf();
