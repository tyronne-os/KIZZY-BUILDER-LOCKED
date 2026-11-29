/* ✕ Clear TJ (TJ, 2026-11-29): takes TJ mode talk off the screen and out of the saved chats, for project privacy. */
(() => {
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'kzClearTj'; b.textContent = '✕ Clear TJ';
  b.title = 'Delete TJ mode messages from the screen and saved chats';
  b.style.cssText = 'position:fixed;right:126px;bottom:16px;z-index:2147483000;border:1px solid #ff7a8e;border-radius:99px;background:#160b2a;color:#ff7a8e;padding:8px 14px;font:700 14px system-ui,sans-serif;cursor:pointer';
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
  document.body.appendChild(b);
})();
