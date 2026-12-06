/* TJ, 2026-11-29: a Bye Bebe button should be able to turn Kizzy off, not only stop rented servers. */
addEventListener('click', (e) => {
  const b = e.target.closest?.('button');
  if (!b || !/^\s*bye bebe\s*$/i.test(b.textContent)) return;
  /* Let the button do its own job first (stop the call or the rented server), then ask. */
  setTimeout(async () => {
    if (!confirm('Turn Kizzy off completely?\n\nOK: stops rented servers, the app, voice and local models.\nCancel: Kizzy stays on.')) return;
    const r = await fetch('/api/off', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).then((x) => x.json()).catch((x) => ({ ok: false, error: x.message }));
    alert(r.ok ? 'Kizzy is turning off. A notice appears when it is done. You can close this page.' : `Could not turn off: ${r.error}. Use the Bye Bebe icon on the desktop.`);
  }, 600);
}, true);
