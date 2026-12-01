/* One menu for every page (TJ, 2026-11-29): same names, same order, Highclere first. Put <kz-nav></kz-nav> where it goes. */
(() => {
  if (window.customElements.get('kz-nav')) return;
  const ITEMS = [['Highclere', '/studio.html'], ['The Shelf', '/library.html'], ['Holla', '/holla.html'], ['Krewe', '/krewe.html'], ['Utilities', '/#utilities'], ['Home', '/']];
  const css = document.createElement('style');
  css.textContent = `kz-nav{display:inline-flex;gap:4px;align-items:center;white-space:nowrap;vertical-align:middle;position:relative;z-index:1000}
kz-nav .kzn-menu{position:relative;display:inline-block}
kz-nav .kzn-drop{display:none;position:absolute;left:0;top:100%;min-width:230px;padding:6px;border-radius:14px;background:#120a1f;border:1px solid rgba(246,215,122,.35);box-shadow:0 18px 50px rgba(0,0,0,.6);z-index:2000}
kz-nav .kzn-menu:hover .kzn-drop,kz-nav .kzn-menu:focus-within .kzn-drop,kz-nav .kzn-menu.open .kzn-drop{display:flex;flex-direction:column}
kz-nav .kzn-drop a{border-radius:10px;text-align:left}
kz-nav a{font:700 12px/1 system-ui,sans-serif!important;letter-spacing:.08em;text-transform:uppercase;text-decoration:none!important;color:#d9c8ff!important;padding:8px 11px!important;margin:0!important;border:1px solid transparent!important;border-radius:99px;background:none!important}
kz-nav a:hover{border-color:rgba(246,215,122,.45)!important;color:#f6d77a!important}
kz-nav a[aria-current="page"]{color:#f6d77a!important;border-color:rgba(246,215,122,.6)!important}`;
  document.head.append(css);
  window.customElements.define('kz-nav', class extends HTMLElement {
    connectedCallback() {
      if (this.childElementCount) return;
      this.setAttribute('role', 'navigation');
      this.setAttribute('aria-label', 'Kizzy');
      const here = location.pathname === '/index.html' ? '/' : location.pathname;
      for (const [name, href] of ITEMS) {
        const a = document.createElement('a');
        a.textContent = name; a.href = href; a.target = '_top';
        if (href === here || (name === 'Highclere' && here === '/vanity-backend.html')) a.setAttribute('aria-current', 'page');
        /* On the home page Utilities opens in place. */
        if (name === 'Utilities') a.addEventListener('click', (e) => { const b = document.getElementById('openUtilities'); if (b) { e.preventDefault(); b.click(); } });
        if (name !== 'Highclere') { this.append(a); continue; }
        /* Highclere drops down to the studio and to the backend cluster. A tap opens the list; hover does too. */
        const menu = document.createElement('span'), drop = document.createElement('span');
        menu.className = 'kzn-menu'; drop.className = 'kzn-drop';
        a.textContent = 'Highclere ▾'; a.setAttribute('aria-haspopup', 'true');
        a.addEventListener('click', (e) => { e.preventDefault(); menu.classList.toggle('open'); });
        for (const [label, to] of [['Diffusion studio', '/studio.html'], ['Backend cluster', '/vanity-backend.html'], ['Dr. Jekyll', '/dr-jekyll.html']]) {
          const d = document.createElement('a');
          d.textContent = label; d.href = to; d.target = '_top';
          if (to === here) d.setAttribute('aria-current', 'page');
          drop.append(d);
        }
        menu.append(a, drop);
        addEventListener('click', (e) => { if (!menu.contains(e.target)) menu.classList.remove('open'); });
        this.append(menu);
      }
    }
  });

  /* A rejected key shows on every page that has the menu (checked at most every ten minutes by the server). */
  if (window === window.top) fetch('/api/director/health').then((r) => r.json()).then((h) => {
    if (!h?.bad?.length || document.getElementById('kz-keywarn')) return;
    const bar = document.createElement('button');
    bar.id = 'kz-keywarn';
    bar.textContent = `Key problem: ${h.bad.map((b) => `${b.name} ${b.why}`).join(' · ')} — crew is on backups (click to hide)`;
    bar.style.cssText = 'position:fixed;left:50%;bottom:8px;transform:translateX(-50%);z-index:100000;max-width:94vw;padding:8px 14px;border-radius:99px;border:1px solid #e57373;background:#3a1114;color:#ffd7d7;font:600 12px system-ui,sans-serif;cursor:pointer';
    bar.onclick = () => bar.remove();
    document.body.append(bar);
  }).catch(() => {});
})();
