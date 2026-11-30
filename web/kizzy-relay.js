/* The Relay button above Kizzy: set the swap, then she asks 5 minutes before Claude is back (server/relayswap.mjs). */
(() => {
  if (window.parent !== window || window.kizzyRelayOn) return;
  window.kizzyRelayOn = true;
  const box = document.createElement('div');
  box.innerHTML = `<style>
#kzrPop{position:fixed;z-index:2147483000;overflow:auto;font:14px/1.4 system-ui,sans-serif}
#kzrBtn{border:1px solid #f6d77a;border-radius:99px;background:#160b2a;color:#f6d77a;padding:1px 8px;font:700 11px/1.6 system-ui,sans-serif;white-space:nowrap;cursor:pointer}
#kzrPop{width:330px;box-sizing:border-box;background:#0d0618;color:#eee;border:1px solid #f6d77a;border-radius:14px;padding:14px;box-shadow:0 12px 40px #000a}
#kzrPop[hidden]{display:none}#kzrPop input,#kzrPop textarea{width:100%;box-sizing:border-box;margin:4px 0 8px;padding:7px;border-radius:8px;border:1px solid #6a5390;background:#160b2a;color:#fff;font:inherit}
#kzrPop button{margin:4px 6px 0 0;padding:7px 12px;border-radius:8px;border:1px solid #f6d77a;background:#f6d77a;color:#2a1a02;font-weight:700;cursor:pointer}
#kzrPop pre{max-height:130px;overflow:auto;white-space:pre-wrap;font-size:11px;color:#b9a8dd}#kzrSay{color:#ffb0be}#kzrPop #kzrClose{position:absolute;top:4px;right:8px;margin:0;padding:0 6px;border:0;background:none;color:#f6d77a;font-size:22px;line-height:1.2}#kzrHead{padding-right:26px}</style>
<button type="button" id="kzrBtn">⇄ Relay</button>
<div id="kzrPop" hidden role="dialog" aria-label="Rate relay"><button type="button" id="kzrClose" aria-label="Close" title="Close (Esc)">×</button><div id="kzrHead"></div>
<div id="kzrSet"><label>Claude's limit resets at<input id="kzrReset" placeholder="4:30 pm"></label><label>Swap to DeepSeek at (empty: now)<input id="kzrSwap" placeholder="now"></label><button type="button" data-a="arm">Start relay</button></div>
<div id="kzrOn"><button type="button" data-a="tag">Tag in Claude</button><button type="button" data-a="keep">Keep DeepSeek</button><button type="button" data-a="cancel">Cancel</button>
<div id="kzrMore"><textarea id="kzrTask" rows="2" placeholder="Next task for DeepSeek"></textarea><button type="button" data-a="task">Send to DeepSeek</button></div><pre id="kzrLog"></pre></div>
<div id="kzrSay" role="status"></div></div>`;
  document.body.appendChild(box);
  const $ = (id) => box.querySelector(`#${id}`);
  /* The button lives inside her own panel and the popup opens above all of it: nothing ever covers her face. */
  const btn = $('kzrBtn');
  btn.remove();
  const her = () => document.getElementById('kzAgent') || document.getElementById('kzf');
  function place() {
    const home = document.querySelector('#kzAgent .kzBar') || document.querySelector('#kzf .head');
    if (home && btn.parentElement !== home) home.appendChild(btn);
    const pop = $('kzrPop'), r = her()?.getBoundingClientRect();
    if (!r) return;
    const room = r.top - 16;
    pop.style.bottom = `${innerHeight - r.top + 8}px`;
    pop.style.maxHeight = `${Math.max(120, room)}px`;
    pop.style.left = `${Math.max(8, Math.min(r.right - 330, innerWidth - 338))}px`;
  }
  for (const ev of ['pointerdown', 'pointerup']) btn.addEventListener(ev, (e) => e.stopPropagation());
  addEventListener('resize', place);
  let asked = false;
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  function draw(d) {
    place();
    const on = d.phase && d.phase !== 'off';
    $('kzrSet').hidden = on; $('kzrOn').hidden = !on; $('kzrMore').hidden = d.phase !== 'relay';
    box.querySelector('[data-a="keep"]').hidden = d.phase !== 'relay' || d.choice === 'keep';
    box.querySelector('[data-a="cancel"]').hidden = d.phase !== 'armed';
    box.querySelector('[data-a="tag"]').hidden = d.phase !== 'relay';
    $('kzrHead').textContent = d.ask ? `In ${Math.max(1, Math.ceil((d.resetAt - d.now) / 60000))} min the rate limit ends. Tag in Claude, or keep DeepSeek?`
      : d.phase === 'armed' ? `Swap at ${clock(d.swapAt)}. Claude resets at ${clock(d.resetAt)}.`
      : d.phase === 'relay' ? (d.choice === 'keep' ? 'Staying on DeepSeek until you tag in Claude.' : `DeepSeek has the work until ${clock(d.resetAt)}.`) + (d.running ? ' Working…' : ' Idle.')
      : d.said || 'Rate relay';
    $('kzrLog').textContent = [d.said, d.log].filter(Boolean).join('\n');
    btn.textContent = d.phase === 'armed' ? `⇄ Swap ${clock(d.swapAt)}` : d.phase === 'relay' ? '⇄ DeepSeek' : '⇄ Relay';
    if (d.ask && !asked) { $('kzrPop').hidden = false; window.speak?.('In 5 minutes the rate limit ends. Tag in Claude, or keep Deep Seek?'); }
    asked = !!d.ask;
  }
  async function call(body) {
    try {
      const r = await fetch('/api/relay-swap', body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || 'Restart Kizzy to load the relay.');
      if (body) $('kzrSay').textContent = body.action === 'task' ? 'Sent.' : '';
      if (body?.action === 'task') $('kzrTask').value = '';
      draw(d);
    } catch (e) { if (body) $('kzrSay').textContent = e.message; }
  }
  btn.addEventListener('click', () => { $('kzrPop').hidden = !$('kzrPop').hidden; place(); call(); });
  $('kzrPop').addEventListener('click', (e) => { const action = e.target.dataset?.a; if (action) call({ action, resetAt: $('kzrReset').value, swapAt: $('kzrSwap').value, text: $('kzrTask').value }); });
  draw({ phase: 'off' });
  call();
  $('kzrClose').addEventListener('click', () => { $('kzrPop').hidden = true; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') $('kzrPop').hidden = true; });
  setInterval(call, 10000);
})();
