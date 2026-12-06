/* ✕ Clear TJ (TJ, 2026-11-29): takes TJ mode talk off the screen and out of the saved chats, for project privacy. */
(() => {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'kzClearTj'; b.textContent = '✕ TJ';
  b.title = 'Delete TJ mode messages from the screen and saved chats';
  b.style.cssText = 'border:1px solid #ff7a8e;border-radius:99px;background:#160b2a;color:#ff7a8e;padding:1px 8px;font:700 11px/1.6 system-ui,sans-serif;white-space:nowrap;cursor:pointer';
  const mine = (m) => m.lane === 'tj' || /^♥ TJ mode\./.test(m.content || '');
  b.addEventListener('click', async () => {
    if (!window.confirm('Delete all TJ mode messages from the screen and your saved chats? This cannot be undone.')) return;
    try {
      S.messages = S.messages.filter((m) => !mine(m));
      document.getElementById('vcTranscript')?.replaceChildren();
      window.dispatchEvent(new Event('kizzy-clear-tj'));
      renderMessages();
      const r = await fetch('/api/chats/clear-tj', { method: 'POST' });
      const d = await r.json().catch(() => ({}));
      if (!d.ok) throw new Error('Cleared from the screen only. Restart Kizzy, then press it again.');
      toast(`TJ chat cleared: ${d.removed} saved message${d.removed === 1 ? '' : 's'} deleted`, 'ok');
    } catch (e) { toast(e.message, 'err'); }
  });
  /* Inside her bar, never floating over her face. */
  for (const ev of ['pointerdown', 'pointerup']) b.addEventListener(ev, (e) => e.stopPropagation());
  document.querySelector('#kzAgent .kzBar')?.appendChild(b);
})();
