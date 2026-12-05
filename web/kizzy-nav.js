/* kizzy-nav.js — BERYL nav bar, upper-center, every page (2026-12-01 CST)
   Auto-injects a fixed centered pill nav and defines <kz-nav> for backward compat. */
(() => {
  if (window !== window.top) return; // skip inside iframes

  /* ── Items ── */
  const ITEMS = [
    { label: 'Highclere', href: '/studio.html', children: [
      { label: 'Diffusion studio', href: '/studio.html' },
      { label: 'Backend cluster',  href: '/vanity-backend.html' },
      { label: 'Dr. Jekyll',       href: '/dr-jekyll.html' },
      { label: 'Kizzy Flash',      href: '/flash.html' },
      { label: 'The Ring',         href: '/ring.html' },
    ]},
    { label: 'Edu',       href: '/kizzy-edu.html' },
    { label: 'Classroom', href: '/classroom.html' },
    { label: 'On Site',   href: '/on-site.html' },
    { label: 'Krewe',     href: '/krewe.html' },
    { label: 'Holla',     href: '/holla.html' },
    { label: 'Home',      href: '/' },
  ];

  /* ── CSS ── */
  const css = document.createElement('style');
  css.textContent = `
#kz-bar{
  position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:99999;
  display:inline-flex;align-items:center;gap:0;
  margin-top:7px;padding:0 8px;height:34px;
  background:rgba(10,10,18,.82);backdrop-filter:blur(18px) saturate(140%);
  border:1px solid rgba(255,255,255,.10);border-radius:99px;
  box-shadow:0 4px 32px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.06);
  font-family:'JetBrains Mono','Courier New',monospace;
  pointer-events:auto;
}
#kz-beryl-drop{position:fixed;left:12px;bottom:12px;z-index:99999;font-family:'JetBrains Mono','Courier New',monospace}
#kz-beryl-drop .kzb-beryl-btn{background:rgba(10,10,18,.82);backdrop-filter:blur(18px) saturate(140%);border:1px solid rgba(255,255,255,.10);border-radius:99px;color:rgba(246,215,122,.9);padding:7px 12px;font-size:11px;font-weight:800;letter-spacing:.18em;cursor:pointer;box-shadow:0 4px 32px rgba(0,0,0,.55)}
#kz-beryl-drop .kzb-beryl-btn:hover{background:rgba(20,18,30,.95)}
#kz-beryl-drop .kzb-beryl-menu{position:absolute;left:0;bottom:42px;display:flex;flex-direction:column;gap:2px;min-width:170px;max-height:60vh;overflow:auto;padding:6px;border-radius:12px;background:rgba(10,10,18,.96);border:1px solid rgba(255,255,255,.12);box-shadow:0 8px 32px rgba(0,0,0,.55)}
#kz-beryl-drop .kzb-beryl-menu[hidden]{display:none}
#kz-beryl-drop .kzb-beryl-menu a{color:#ececec;text-decoration:none;padding:6px 9px;border-radius:7px;font-size:12px}
#kz-beryl-drop .kzb-beryl-menu a:hover{background:rgba(214,168,75,.12);color:#f6d77a}
#kz-bar::before{
  content:'BERYL';
  font-family:'Outfit','Georgia',system-ui,sans-serif;font-size:11px;font-weight:800;
  letter-spacing:.22em;color:rgba(246,215,122,.85);
  padding:0 10px 0 4px;margin-right:4px;
  border-right:1px solid rgba(255,255,255,.10);
  white-space:nowrap;
}
#kz-bar a,.kzbar-menu-btn{
  font:700 10px/1 'JetBrains Mono',monospace!important;
  letter-spacing:.08em;text-transform:uppercase;
  text-decoration:none!important;
  color:rgba(200,190,230,.75)!important;
  padding:5px 10px!important;margin:0!important;
  border:1px solid transparent!important;border-radius:99px;
  background:none!important;cursor:pointer;
  transition:color .15s,border-color .15s,background .15s;
  white-space:nowrap;
}
#kz-bar a:hover,.kzbar-menu-btn:hover{
  color:#f6d77a!important;border-color:rgba(246,215,122,.30)!important;
  background:rgba(246,215,122,.06)!important;
}
#kz-bar a[aria-current="page"],.kzbar-menu-btn[aria-current="page"]{
  color:#f6d77a!important;border-color:rgba(246,215,122,.50)!important;
  background:rgba(246,215,122,.08)!important;
}
.kzbar-menu{position:relative;display:inline-block}
.kzbar-drop{
  display:none;position:absolute;left:50%;transform:translateX(-50%);
  top:calc(100% + 6px);min-width:200px;padding:6px;
  border-radius:14px;
  background:rgba(10,10,22,.96);backdrop-filter:blur(20px);
  border:1px solid rgba(246,215,122,.30);
  box-shadow:0 18px 50px rgba(0,0,0,.7);z-index:100000;
}
.kzbar-menu:hover .kzbar-drop,
.kzbar-menu:focus-within .kzbar-drop,
.kzbar-menu.open .kzbar-drop{display:flex;flex-direction:column;gap:2px}
.kzbar-drop a{
  border-radius:9px;text-align:left;
  font:700 10px/1 'JetBrains Mono',monospace!important;
  letter-spacing:.07em;padding:8px 12px!important;
  color:rgba(200,190,230,.8)!important;
}
.kzbar-drop a:hover{
  color:#f6d77a!important;border-color:transparent!important;
  background:rgba(246,215,122,.08)!important;
}
/* nudge body so content isn't hidden under the bar */
body{padding-top:calc(var(--kzbar-height,48px) + 0px)!important}
`;
  document.head.append(css);

  /* ── Build bar ── */
  const bar = document.createElement('nav');
  bar.id = 'kz-bar';
  bar.setAttribute('aria-label', 'Beryl nav');

  const here = location.pathname === '/index.html' ? '/' : location.pathname;

  for (const item of ITEMS) {
    if (!item.children) {
      const a = document.createElement('a');
      a.textContent = item.label; a.href = item.href; a.target = '_top';
      if (item.href === here) a.setAttribute('aria-current', 'page');
      bar.append(a);
    } else {
      /* Dropdown */
      const wrap = document.createElement('span');
      wrap.className = 'kzbar-menu';
      const btn = document.createElement('button');
      btn.className = 'kzbar-menu-btn';
      btn.textContent = item.label + ' ▾';
      btn.setAttribute('aria-haspopup', 'true');
      btn.addEventListener('click', (e) => { e.stopPropagation(); wrap.classList.toggle('open'); });
      const drop = document.createElement('span');
      drop.className = 'kzbar-drop';
      let parentActive = false;
      for (const ch of item.children) {
        const a = document.createElement('a');
        a.textContent = ch.label; a.href = ch.href; a.target = '_top';
        if (ch.href === here) { a.setAttribute('aria-current', 'page'); parentActive = true; }
        drop.append(a);
      }
      if (parentActive) btn.setAttribute('aria-current', 'page');
      wrap.append(btn, drop);
      document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) wrap.classList.remove('open'); });
      bar.append(wrap);
    }
  }

  /* Insert bar when DOM is ready */
  function insertBar() {
    if (document.getElementById('kz-bar')) return;
    document.body.prepend(bar);
    insertBerylDrop();
  }
  /* BERYL drop-down at bottom-left (2026-12-05); nothing covers Kizzy. */
  const BERYL_LINKS = [{ label: 'BERYL', href: '/' },
    ...ITEMS.flatMap((i) => i.children ? [{ label: i.label, href: i.href }, ...i.children] : [{ label: i.label, href: i.href }])];
  function insertBerylDrop() {
    if (document.getElementById('kz-beryl-drop')) return;
    const d = document.createElement('div'); d.id = 'kz-beryl-drop';
    d.innerHTML = '<button type="button" class="kzb-beryl-btn" aria-haspopup="true" aria-expanded="false">BERYL ▾</button><span class="kzb-beryl-menu" hidden></span>';
    d.querySelector('.kzb-beryl-menu').innerHTML = BERYL_LINKS.map((x) => `<a href="${x.href}" target="_top">${x.label}</a>`).join('');
    const btn = d.querySelector('.kzb-beryl-btn'), menu = d.querySelector('.kzb-beryl-menu');
    btn.addEventListener('click', () => { const on = menu.hidden; menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); });
    document.body.appendChild(d);
  }
  if (document.body) insertBar();
  else document.addEventListener('DOMContentLoaded', insertBar);

  /* ── <kz-nav> stub for backward compat (renders nothing — bar is already in DOM) ── */
  if (!window.customElements.get('kz-nav')) {
    window.customElements.define('kz-nav', class extends HTMLElement {
      connectedCallback() { this.style.display = 'none'; }
    });
  }

  /* ── Bad-key warning ── */
  /* Bad-key warning is global; a dismissal is remembered across pages (the key itself is NOT hidden-fixed). */
  fetch('/api/director/health').then((r) => r.json()).then((h) => {
    if (!h?.bad?.length || document.getElementById('kz-keywarn')) return;
    try { if (localStorage.getItem('kz-keywarn-off') === '1') return; } catch {}
    const bar2 = document.createElement('button');
    bar2.id = 'kz-keywarn';
    bar2.textContent = `Key problem: ${h.bad.map((b) => `${b.name} ${b.why}`).join(' · ')} — not SSH; fix key, or click to hide everywhere`;
    bar2.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:100000;max-width:94vw;padding:8px 14px;border-radius:99px;border:1px solid #e57373;background:#3a1114;color:#ffd7d7;font:600 12px system-ui,sans-serif;cursor:pointer';
    bar2.onclick = () => { bar2.remove(); try { localStorage.setItem('kz-keywarn-off', '1'); } catch {} };
    document.body.append(bar2);
  }).catch(() => {});
})();
