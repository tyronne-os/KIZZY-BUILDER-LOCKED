/* The Shelf — front-facing cover view (2026-11-30 CST) */
const PAGE_EMPTY = 50; // empty slots shown per "load more"
let shelfData = [];
let activeSlot = null;
let emptyShown = PAGE_EMPTY;

/* SVG silhouette for a human figure (front-facing portrait) */
function portraitSVG(color) {
  return `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="40" cy="26" r="14" fill="${color}" opacity=".45"/>
    <ellipse cx="40" cy="62" rx="22" ry="14" fill="${color}" opacity=".3"/>
  </svg>`;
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

function provColor(pc) {
  return { 'prov-nvidia': '#76b900', 'prov-ollama': '#4080e0', 'prov-openrouter': '#9050d0', 'prov-vultr': '#0090d0' }[pc] || '#8a7060';
}

async function loadShelf() {
  const r = await fetch('/api/library');
  if (!r.ok) return;
  shelfData = await r.json();
  renderAll();
  updateStats();
}

function filterData() {
  const q = document.getElementById('lib-search').value.toLowerCase().trim();
  if (!q) return shelfData;
  return shelfData.filter(s => !s.empty && (
    (s.persona || '').toLowerCase().includes(q) ||
    (s.model || '').toLowerCase().includes(q) ||
    (s.provider || '').toLowerCase().includes(q)
  ));
}

function renderAll() {
  const wrap = document.getElementById('shelves');
  wrap.innerHTML = '';
  const data = filterData();
  const occupied = data.filter(s => !s.empty);
  const empty = data.filter(s => s.empty);

  if (occupied.length) {
    const sec = document.createElement('div');
    sec.className = 'shelf-section';
    const lbl = document.createElement('div');
    lbl.className = 'shelf-section-label';
    lbl.textContent = `${occupied.length} staff member${occupied.length !== 1 ? 's' : ''} on the shelf`;
    sec.appendChild(lbl);
    const grid = document.createElement('div');
    grid.className = 'cover-grid';
    occupied.forEach(s => grid.appendChild(makeCard(s)));
    sec.appendChild(grid);
    wrap.appendChild(sec);
  }

  if (empty.length && !document.getElementById('lib-search').value.trim()) {
    const sec = document.createElement('div');
    sec.className = 'shelf-section';
    const lbl = document.createElement('div');
    lbl.className = 'shelf-section-label';
    lbl.textContent = `${empty.length} open slots`;
    sec.appendChild(lbl);
    const grid = document.createElement('div');
    grid.className = 'cover-grid';
    empty.slice(0, emptyShown).forEach(s => grid.appendChild(makeCard(s)));
    sec.appendChild(grid);
    wrap.appendChild(sec);
    document.getElementById('load-more').style.display = emptyShown < empty.length ? '' : 'none';
  } else {
    document.getElementById('load-more').style.display = 'none';
  }
}

function makeCard(s) {
  const el = document.createElement('div');
  const pc = provClass(s.provider);
  el.className = 'book' + (s.empty ? ' empty' : ' ' + pc + (s.use_count ? ' has-heat' : ''));
  el.dataset.slot = s.slot;

  if (s.empty) {
    const portrait = document.createElement('div');
    portrait.className = 'book-portrait';
    portrait.style.flex = '1';
    portrait.style.display = 'flex';
    portrait.style.alignItems = 'center';
    portrait.style.justifyContent = 'center';
    const num = document.createElement('div');
    num.className = 'slot-num';
    num.textContent = s.slot;
    portrait.appendChild(num);
    el.appendChild(portrait);
  } else {
    const color = provColor(pc);

    const heat = document.createElement('div');
    heat.className = 'book-heat-strip';
    el.appendChild(heat);

    const portrait = document.createElement('div');
    portrait.className = 'book-portrait';
    portrait.innerHTML = portraitSVG(color);

    const glow = document.createElement('div');
    glow.className = 'book-glow';
    portrait.appendChild(glow);

    const launch = document.createElement('div');
    launch.className = 'book-launch';
    launch.textContent = '▶';
    launch.title = 'Open in AI Mode';
    launch.addEventListener('click', e => { e.stopPropagation(); openAiMode(s); });
    portrait.appendChild(launch);

    el.appendChild(portrait);

    const band = document.createElement('div');
    band.className = 'book-name-band';
    const name = document.createElement('div');
    name.className = 'book-name';
    name.textContent = s.persona || s.model.split('/').pop();
    const prov = document.createElement('div');
    prov.className = 'book-provider';
    prov.textContent = (s.provider_meta?.label || s.provider || '').toUpperCase();
    band.appendChild(name);
    band.appendChild(prov);
    el.appendChild(band);

    el.addEventListener('click', () => openCover(s));
  }
  return el;
}

function updateStats() {
  const occupied = shelfData.filter(s => !s.empty);
  const totalMins = occupied.reduce((a, s) => a + (s.training_minutes || 0), 0);
  document.getElementById('stat-occupied').textContent = occupied.length + ' on shelf';
  document.getElementById('stat-hours').textContent = (totalMins / 60).toFixed(1) + ' training hrs';
}

function openCover(s) {
  activeSlot = s;
  const pc = provClass(s.provider);
  const color = provColor(pc);
  document.getElementById('cover-hero').style.background = `linear-gradient(165deg, ${color}18, ${color}08)`;
  document.getElementById('cover-hero').querySelector('svg circle').setAttribute('fill', color);
  document.getElementById('cover-hero').querySelector('svg ellipse').setAttribute('fill', color);
  document.getElementById('cc-name').textContent = s.persona || s.model.split('/').pop();
  document.getElementById('cc-meta').textContent = s.model + ' · slot ' + s.slot;
  document.getElementById('cc-prov').textContent = s.provider_meta?.label || s.provider;
  document.getElementById('cc-uses').textContent = (s.use_count || 0).toLocaleString();
  const mins = s.training_minutes || 0;
  document.getElementById('cc-time').textContent = mins >= 60 ? (mins / 60).toFixed(1) + ' hrs' : Math.round(mins) + ' min';
  document.getElementById('cc-since').textContent = s.placed ? new Date(s.placed).toLocaleDateString() : '—';
  const pct = Math.min(100, Math.round((s.use_count || 0) * 1.5));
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
  }
});
document.getElementById('cc-launch').addEventListener('click', () => { if (activeSlot) openAiMode(activeSlot); });
document.getElementById('cc-remove').addEventListener('click', async () => {
  if (!activeSlot) return;
  if (!confirm(`Remove ${activeSlot.persona || activeSlot.model} from slot ${activeSlot.slot}?`)) return;
  await fetch('/api/library/' + activeSlot.slot, { method: 'DELETE' });
  document.getElementById('cover-overlay').classList.remove('open');
  activeSlot = null;
  loadShelf();
});
document.getElementById('load-more-btn').addEventListener('click', () => {
  emptyShown += PAGE_EMPTY;
  renderAll();
});
document.getElementById('lib-search').addEventListener('input', () => renderAll());
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.getElementById('cover-overlay').classList.remove('open');
});

loadShelf();
