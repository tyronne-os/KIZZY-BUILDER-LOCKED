/* Dr. Jekyll overrides — gallery isolation, lab panel, VPN/timer/burn session controls
   Runs AFTER all studio scripts. window.JEKYLL_MODE = true is set in the HTML. */
(function () {
  'use strict';

  /* jekyll body class for scoped styles + auto-collapse right history panel */
  document.body.classList.add('jekyll');
  (function collapseHistory() {
    // Wait for studio.js to init then click the hide button
    const tryHide = () => {
      const btn = document.getElementById('hideHist');
      if (btn) { btn.click(); return; }
      requestAnimationFrame(tryHide);
    };
    requestAnimationFrame(tryHide);
  })();

  /* ── 1. Gallery: the same full gallery as Highclere (TJ, 2026-11-30). Jekyll renders are saved with Highclere's, so
        a separate Jekyll folder never had anything in it. ── */

  /* ── 2. Lab panel toggle ── */
  const labBtn = document.getElementById('labBtn');
  const overlay = document.getElementById('jkLabOverlay');
  if (labBtn && overlay) {
    labBtn.addEventListener('click', () => overlay.classList.toggle('open'));
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('open'); });
  }

  /* ── 3. GPU plans (static fallback matching server) ── */
  const PLANS = [
    { id: 'vcg-a16-1c-6g',       name: 'A16 × 1',     gpu: 'NVIDIA A16',   vram: 16, vcpu: 2,  ram: 16, price: 0.15, per2h: 0.30 },
    { id: 'vcg-a40-1c-6g',       name: 'A40 × 1',     gpu: 'NVIDIA A40',   vram: 48, vcpu: 4,  ram: 32, price: 0.73, per2h: 1.46 },
    { id: 'vcg-a100-1c-6g-40gb', name: 'A100 40GB',   gpu: 'NVIDIA A100',  vram: 40, vcpu: 6,  ram: 48, price: 1.68, per2h: 3.36 },
    { id: 'vcg-a100-1c-6g-80gb', name: 'A100 80GB',   gpu: 'NVIDIA A100',  vram: 80, vcpu: 8,  ram: 56, price: 3.11, per2h: 6.22 },
    { id: 'vcg-h100-1c-6g',      name: 'H100 80GB',   gpu: 'NVIDIA H100',  vram: 80, vcpu: 12, ram: 96, price: 4.90, per2h: 9.80 },
    { id: 'vcg-bm-2a100',        name: 'BM 2× A100',  gpu: '2× A100 80GB', vram: 160,vcpu: 32, ram:256, price: 7.20, per2h:14.40 },
  ];

  /* ── 4. URL parser ── */
  let _parsedModel = null;
  let _selectedPlan = null;

  function estimateVram(slug) {
    const s = slug.toLowerCase();
    if (s.includes('70b') || s.includes('72b')) return 48;
    if (s.includes('34b') || s.includes('32b')) return 24;
    if (s.includes('13b') || s.includes('14b') || s.includes('22b') || s.includes('qwen3.5-9b')) return 10;
    if (s.includes('9b') || s.includes('8b') || s.includes('7b')) return 8;
    if (s.includes('flux') || s.includes('diffusion')) return 10;
    return 8;
  }

  function parseModelUrl(raw) {
    raw = raw.trim();
    if (!raw) return null;
    // Model hub links are refused: TJ, 2026-11-29, nothing points at Hugging Face (first wall audit 2026-12-01 CST).
    if (/huggingface\.co|hf\.co\/|\.hf\.space/i.test(raw)) return null;
    // Ollama: https://ollama.com/library/{model}:{tag}
    const ollamaM = raw.match(/ollama\.com\/(?:library\/)?([^/\s?#]+)/i);
    if (ollamaM) {
      const slug = ollamaM[1];
      return { name: slug, source: 'Ollama', slug, vram: estimateVram(slug) };
    }
    // bare model name
    return { name: raw, source: 'Manual', slug: raw, vram: estimateVram(raw) };
  }

  function renderPlans(requiredVram) {
    const list = document.getElementById('jkPlansList');
    const wrap = document.getElementById('jkPlansWrap');
    if (!list || !wrap) return;
    list.innerHTML = '';
    const sorted = [...PLANS].sort((a, b) => a.price - b.price);
    sorted.forEach(p => {
      const fits = p.vram >= requiredVram;
      const tight = p.vram >= requiredVram * 0.85 && !fits;
      const el = document.createElement('div');
      el.className = 'jk-plan' + (p === _selectedPlan ? ' sel' : '');
      el.dataset.id = p.id;
      el.innerHTML = `
        <div>
          <div class="jk-plan-name">${p.name}</div>
          <div class="jk-plan-spec">${p.gpu} · ${p.vram}GB VRAM · ${p.vcpu}vCPU · ${p.ram}GB RAM</div>
        </div>
        <div style="text-align:right">
          <div class="jk-plan-price">$${p.price.toFixed(2)}/hr</div>
          <div class="jk-plan-est">$${p.per2h.toFixed(2)} est. 2 h</div>
          <div class="jk-plan-fit ${fits ? 'ok' : (tight ? 'tight' : 'no')}">${fits ? '✓ fits' : (tight ? '~ tight' : '✗ low VRAM')}</div>
        </div>`;
      el.addEventListener('click', () => {
        _selectedPlan = p;
        list.querySelectorAll('.jk-plan').forEach(x => x.classList.remove('sel'));
        el.classList.add('sel');
        const btn = document.getElementById('jkLaunchBtn');
        if (btn) btn.classList.add('on');
      });
      list.append(el);
    });
    wrap.style.display = 'flex';
  }

  const parseBtn = document.getElementById('jkParseBtn');
  if (parseBtn) {
    parseBtn.addEventListener('click', () => {
      const raw = document.getElementById('jkUrlInput')?.value || '';
      _parsedModel = parseModelUrl(raw);
      const info = document.getElementById('jkModelInfo');
      if (!_parsedModel && raw.trim()) jkLog('Hugging Face is switched off in Kizzy. Use an Ollama library name.', 'err');
      if (!_parsedModel || !info) return;
      document.getElementById('jkMiName').textContent = _parsedModel.name;
      document.getElementById('jkMiVram').textContent = `~${_parsedModel.vram} GB`;
      document.getElementById('jkMiSource').textContent = _parsedModel.source;
      info.classList.add('on');
      renderPlans(_parsedModel.vram);
    });
  }

  /* ── 5. Launch ── */
  function jkLog(msg, type = '') {
    const log = document.getElementById('jkLog');
    if (!log) return;
    log.classList.add('on');
    const line = document.createElement('div');
    line.className = 'jk-log-line';
    const t = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    line.innerHTML = `<span class="jk-log-time">${t}</span><span class="jk-log-${type || 'ok'}">${msg}</span>`;
    log.append(line);
    log.scrollTop = log.scrollHeight;
  }

  const launchBtn = document.getElementById('jkLaunchBtn');
  if (launchBtn) {
    launchBtn.addEventListener('click', async () => {
      if (!_parsedModel || !_selectedPlan) return;
      launchBtn.disabled = true;
      jkLog(`Launching ${_parsedModel.name} on ${_selectedPlan.name}…`);
      try {
        const storage = document.getElementById('jkStorage')?.value || 'vultr';
        const res = await fetch('/api/jekyll/launch', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ model_url: document.getElementById('jkUrlInput').value.trim(), plan_id: _selectedPlan.id, storage }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || res.statusText);
        jkLog(`Instance ${data.instance_id} — spinning up`);
        window._jkInstanceId = data.instance_id;
        window._jkInstanceIp = data.ip || '127.0.0.1';
        // start session timer
        startSession();
        document.getElementById('jkLabOverlay')?.classList.remove('open');
      } catch (err) {
        jkLog(err.message, 'err');
      } finally {
        launchBtn.disabled = false;
      }
    });
  }

  /* ── 6. Session timer + burn ── */
  let _sessionTimer = null;
  let _sessionSeconds = 0;

  function startSession() {
    const timer = document.getElementById('jkTimer');
    const burn = document.getElementById('jkBurn');
    if (timer) timer.classList.remove('idle');
    if (burn) burn.classList.add('on');
    _sessionSeconds = 0;
    clearInterval(_sessionTimer);
    _sessionTimer = setInterval(() => {
      _sessionSeconds++;
      const h = Math.floor(_sessionSeconds / 3600);
      const m = Math.floor((_sessionSeconds % 3600) / 60);
      const s = _sessionSeconds % 60;
      if (timer) timer.textContent = h > 0
        ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
        : `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
      // auto-warn at 1h50m
      if (_sessionSeconds === 6600 && timer) timer.style.color = '#f6d77a';
    }, 1000);
  }

  const burnBtn = document.getElementById('jkBurn');
  if (burnBtn) {
    burnBtn.addEventListener('click', async () => {
      const instanceId = window._jkInstanceId;
      if (!instanceId) {
        // burn local session only
        clearInterval(_sessionTimer);
        const timer = document.getElementById('jkTimer');
        if (timer) { timer.textContent = '--:--'; timer.classList.add('idle'); timer.style.color = ''; }
        burnBtn.classList.remove('on');
        // wipe jekyll-outputs via server
        await fetch('/api/jekyll/burn', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
        return;
      }
      if (!confirm(`Burn Vultr instance ${instanceId} and wipe all Jekyll renders?\nThis cannot be undone.`)) return;
      burnBtn.disabled = true;
      try {
        const res = await fetch('/api/jekyll/burn', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ instance_id: instanceId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || res.statusText);
        clearInterval(_sessionTimer);
        const timer = document.getElementById('jkTimer');
        if (timer) { timer.textContent = '--:--'; timer.classList.add('idle'); timer.style.color = ''; }
        burnBtn.classList.remove('on');
        window._jkInstanceId = null;
        alert('Session burned. Instance destroyed and renders wiped.');
      } catch (err) {
        alert('Burn failed: ' + err.message);
      } finally {
        burnBtn.disabled = false;
      }
    });
  }

  /* ── 7. VPN pill (UI-only indicator — actual VPN is OS-level) ── */
  const vpnBtn = document.getElementById('jkVpn');
  const vpnLabel = document.getElementById('jkVpnLabel');
  if (vpnBtn) {
    // Auto-detect: try to read a VPN-only internal endpoint; if it fails, show OFF.
    // For now: manual toggle with a warning.
    vpnBtn.addEventListener('click', () => {
      const isOn = vpnBtn.classList.contains('on');
      vpnBtn.classList.toggle('on', !isOn);
      vpnBtn.classList.toggle('off', isOn);
      if (vpnLabel) vpnLabel.textContent = isOn ? 'VPN OFF' : 'VPN ON';
    });
  }

  /* ── 8. Jekyll model selector status update ── */
  const jkModelSelect = document.getElementById('jkModelSelect');
  const jkModelStatus = document.getElementById('jkModelStatus');
  if (jkModelSelect && jkModelStatus) {
    jkModelSelect.addEventListener('change', () => {
      const opt = jkModelSelect.selectedOptions[0];
      if (!opt?.dataset.vram) { jkModelStatus.textContent = ''; return; }
      jkModelStatus.textContent = `~${opt.dataset.vram} GB VRAM`;
    });

    /* Local only: the menu shows the models actually on this machine (Ollama). TJ, 2026-12-05. */
    (async function hydrateLocalModels() {
      try {
        const r = await fetch('/api/models');
        const d = await r.json();
        const local = Array.isArray(d.models) ? d.models.filter(Boolean) : [];
        if (!local.length) return;
        const keep = jkModelSelect.value;
        const none = jkModelSelect.querySelector('option[value=""]');
        jkModelSelect.innerHTML = '';
        if (none) jkModelSelect.appendChild(none);
        for (const id of local) {
          const o = document.createElement('option');
          o.value = id; o.textContent = id; o.dataset.local = '1';
          jkModelSelect.appendChild(o);
        }
        if (keep && local.includes(keep)) jkModelSelect.value = keep;
        jkModelStatus.textContent = `${local.length} local`;
      } catch { /* offline: leave the menu as-is */ }
    })();
  }

  /* ── 9. GPU Speed Meter — tokens/sec after first warmup token ── */
  (function buildSpeedMeter() {
    const css = document.createElement('style');
    css.textContent = `
      .jk-meter {
        position:fixed; bottom:18px; right:14px; z-index:4000;
        width:200px; background:#080808; border:1px solid #1e1e1e;
        border-radius:14px; padding:12px 14px; display:none;
        font:11px/1 monospace;
      }
      .jk-meter.on { display:block; }
      .jk-meter-title { font:700 9px/1 monospace; letter-spacing:.14em; color:#444; text-transform:uppercase; margin-bottom:10px; }
      .jk-meter-tps { font:900 28px/1 monospace; color:#fff; margin-bottom:2px; }
      .jk-meter-unit { font:600 10px/1 monospace; color:#444; margin-bottom:10px; }
      .jk-meter-bar { height:6px; background:#111; border-radius:99px; overflow:hidden; margin-bottom:10px; }
      .jk-meter-fill { height:100%; border-radius:99px; width:0%; transition:width .4s ease, background .4s ease; }
      .jk-meter-label { font:700 11px/1 monospace; letter-spacing:.06em; }
      .jk-meter-ttft { font:10px/1 monospace; color:#333; margin-top:8px; }

      /* rating colors */
      .jk-r1 .jk-meter-fill  { background:#333; }
      .jk-r1 .jk-meter-label { color:#555; }
      .jk-r2 .jk-meter-fill  { background:#663300; }
      .jk-r2 .jk-meter-label { color:#c0601a; }
      .jk-r3 .jk-meter-fill  { background:#2a4a2a; }
      .jk-r3 .jk-meter-label { color:#6abf6a; }
      .jk-r4 .jk-meter-fill  { background:#1a3a5c; }
      .jk-r4 .jk-meter-label { color:#5ba3f5; }
      .jk-r5 .jk-meter-fill  { background:var(--jk-acid,#39ff14); }
      .jk-r5 .jk-meter-label { color:var(--jk-acid,#39ff14); text-shadow:0 0 10px rgba(57,255,20,.5); }
    `;
    document.head.append(css);

    const el = document.createElement('div');
    el.className = 'jk-meter';
    el.id = 'jkMeter';
    el.innerHTML = `
      <div class="jk-meter-title">GPU Speed</div>
      <div class="jk-meter-tps" id="jkMtrTps">—</div>
      <div class="jk-meter-unit">tok / sec</div>
      <div class="jk-meter-bar"><div class="jk-meter-fill" id="jkMtrFill"></div></div>
      <div class="jk-meter-label" id="jkMtrLabel">waiting…</div>
      <div class="jk-meter-ttft" id="jkMtrTtft"></div>
    `;
    document.body.append(el);

    // thresholds (tok/s): <3, <8, <20, <40, 40+
    const TIERS = [
      { max:3,   cls:'jk-r1', pct:8,   label:'⚰️ FUNERAL HOME' },
      { max:8,   cls:'jk-r2', pct:22,  label:'🚽 GO PISS'       },
      { max:20,  cls:'jk-r3', pct:52,  label:'😐 NOT BAD'        },
      { max:40,  cls:'jk-r4', pct:78,  label:'⚡ FAST'            },
      { max:Infinity, cls:'jk-r5', pct:100, label:'🔥 HOT PUSSY ENJOY' },
    ];

    function rate(tps) {
      return TIERS.find(t => tps < t.max) || TIERS[TIERS.length - 1];
    }

    window.jkMeterStart = function () {
      const m = document.getElementById('jkMeter');
      if (!m) return;
      m.className = 'jk-meter on';
      document.getElementById('jkMtrTps').textContent = '—';
      document.getElementById('jkMtrLabel').textContent = 'warming up…';
      document.getElementById('jkMtrFill').style.width = '0%';
      document.getElementById('jkMtrTtft').textContent = '';
    };

    window.jkMeterUpdate = function (tps, ttftMs) {
      const m = document.getElementById('jkMeter');
      if (!m) return;
      const tier = rate(tps);
      m.className = 'jk-meter on ' + tier.cls;
      document.getElementById('jkMtrTps').textContent = tps.toFixed(1);
      document.getElementById('jkMtrFill').style.width = tier.pct + '%';
      document.getElementById('jkMtrLabel').textContent = tier.label;
      if (ttftMs != null) document.getElementById('jkMtrTtft').textContent = `First token: ${ttftMs}ms`;
    };

    window.jkMeterDone = function () {
      setTimeout(() => {
        const m = document.getElementById('jkMeter');
        if (m) m.classList.remove('on');
      }, 6000); // linger 6s then fade
    };
  })();

  /* ── 9b. Jekyll Chat panel — full history, localStorage, model routing ── */
  (function buildJekyllChat() {
    const STORE_KEY = 'jk_chat_history_v1';
    let history = [];

    function saveHistory() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(history.slice(-200))); } catch {}
    }
    function loadHistory() {
      try { history = JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch { history = []; }
    }

    function ts() {
      return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    }

    function appendMsg(role, text, streaming) {
      const msgs = document.getElementById('jkMsgs');
      if (!msgs) return null;
      const div = document.createElement('div');
      div.className = `jk-msg ${role}${streaming ? ' streaming' : ''}`;
      div.textContent = text;
      const meta = document.createElement('div');
      meta.className = 'jk-msg-meta';
      meta.textContent = ts();
      div.append(meta);
      msgs.append(div);
      msgs.scrollTop = msgs.scrollHeight;
      return div;
    }

    function renderHistory() {
      const msgs = document.getElementById('jkMsgs');
      if (!msgs) return;
      msgs.innerHTML = '';
      history.forEach(m => appendMsg(m.role, m.text));
    }

    function updateModelLabel() {
      const lbl = document.getElementById('jkChatModelLabel');
      if (!lbl) return;
      const sel = document.getElementById('jkModelSelect');
      const modelName = sel?.selectedOptions[0]?.textContent;
      const ip = window._jkInstanceIp;
      if (ip && sel?.value) lbl.textContent = `Model: ${modelName} @ ${ip}:8000`;
      else lbl.textContent = 'No model running — using Kizzy relay';
    }

    async function sendChat(text) {
      if (!text.trim()) return;
      const input = document.getElementById('jkChatInput');
      const sendBtn = document.getElementById('jkChatSend');
      if (input) input.value = '';
      if (sendBtn) sendBtn.disabled = true;

      history.push({ role: 'you', text });
      appendMsg('you', text);
      saveHistory();

      const ip = window._jkInstanceIp;
      const sel = document.getElementById('jkModelSelect');
      const hasModel = ip && sel?.value;

      // placeholder bubble for streaming reply
      const msgs = document.getElementById('jkMsgs');
      let bubble = null;
      let msgTextNode = null;
      let full = '';

      // appendChunk: add only new text (delta) — avoids O(n²) DOM updates on long DeepSeek R1 responses
      const appendChunk = (delta) => {
        full += delta;
        if (!bubble) {
          bubble = appendMsg('kiz', delta, true);
          msgTextNode = Array.from(bubble.childNodes).find(n => n.nodeType === Node.TEXT_NODE) || null;
        } else if (msgTextNode) {
          msgTextNode.appendData(delta);
        } else {
          msgTextNode = document.createTextNode(delta);
          bubble.insertBefore(msgTextNode, bubble.firstChild);
        }
        if (msgs && !msgs._sp) {
          msgs._sp = true;
          requestAnimationFrame(() => { msgs.scrollTop = msgs.scrollHeight; msgs._sp = false; });
        }
      };

      const replaceMsg = (text) => {
        full = text;
        if (msgTextNode) { msgTextNode.textContent = text; }
        else if (!bubble) {
          bubble = appendMsg('kiz', text, false);
          msgTextNode = Array.from(bubble.childNodes).find(n => n.nodeType === Node.TEXT_NODE) || null;
        }
      };

      try {
        if (hasModel) {
          // local model path: jkStreamCompletion passes full accumulated text; convert to deltas
          let prev = '';
          await jkStreamCompletion(ip, text, 1024, (t) => {
            const delta = t.slice(prev.length);
            if (delta) appendChunk(delta);
            else if (!bubble) appendChunk(t);
            prev = t;
          });
        } else {
          // NVIDIA NIM via /api/chat — streams SSE delta events
          appendChunk('…');
          full = ''; if (msgTextNode) msgTextNode.textContent = '';
          const nvModel = window.jkNvidiaModel || 'nvidia-nim/deepseek-ai/deepseek-r1';
          const r = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              model: nvModel,
              messages: [
                { role: 'system', content: 'You are a sharp lab assistant inside Dr. Jekyll, TJ\'s private uncensored model lab. Answer directly and technically. No moralizing.' },
                ...history.slice(-20).map(m => ({ role: m.role === 'you' ? 'user' : 'assistant', content: m.text })),
                { role: 'user', content: text },
              ],
            }),
          });
          if (!r.ok) {
            const errText = await r.text().catch(() => '');
            throw new Error(r.status === 429
              ? '⏳ Rate limited — NVIDIA NIM is throttling. Wait ~60s or switch models.'
              : `HTTP ${r.status}: ${errText.slice(0, 200)}`);
          }
          const reader = r.body.getReader();
          const dec = new TextDecoder();
          let buf = '';
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buf += dec.decode(value, { stream: true });
              const lines = buf.split('\n');
              buf = lines.pop() || '';
              for (const line of lines) {
                if (!line.startsWith('data: ')) continue;
                const raw = line.slice(6).trim();
                if (raw === '[DONE]') continue;
                let d; try { d = JSON.parse(raw); } catch { continue; }
                if (d.type === 'error') { replaceMsg(`⚠ ${d.message || 'Provider error'}`); continue; }
                const chunk = d.text || d.delta?.text || d.choices?.[0]?.delta?.content || '';
                if (chunk) appendChunk(chunk);
              }
            }
          } finally {
            reader.cancel().catch(() => {});
          }
          if (!full) replaceMsg('(no response)');
        }
      } catch (e) {
        replaceMsg(`⚠ ${e.message}`);
      }

      if (bubble) bubble.classList.remove('streaming');
      history.push({ role: 'kiz', text: full });
      saveHistory();
      if (sendBtn) sendBtn.disabled = false;
      if (input) input.focus();
    }

    // wire up after DOM is ready
    function init() {
      loadHistory();
      renderHistory();
      updateModelLabel();

      const input = document.getElementById('jkChatInput');
      const sendBtn = document.getElementById('jkChatSend');
      const clearBtn = document.getElementById('jkChatClear');

      if (input) {
        input.addEventListener('keydown', e => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendChat(input.value);
          }
          // auto-grow
          input.style.height = 'auto';
          input.style.height = Math.min(input.scrollHeight, 140) + 'px';
        });
        input.addEventListener('input', () => {
          input.style.height = 'auto';
          input.style.height = Math.min(input.scrollHeight, 140) + 'px';
        });
      }
      if (sendBtn) sendBtn.addEventListener('click', () => sendChat(input?.value || ''));
      if (clearBtn) clearBtn.addEventListener('click', () => {
        if (!confirm('Clear all Jekyll chat history?')) return;
        history = [];
        saveHistory();
        const msgs = document.getElementById('jkMsgs');
        if (msgs) msgs.innerHTML = '';
      });

      // switch to Chat tab handler — hook into studio.js show() if available
      const chatTab = document.getElementById('jkChatTab');
      if (chatTab) {
        chatTab.addEventListener('click', () => {
          // studio.js handles data-view switching; we just need to scroll to bottom
          setTimeout(() => {
            const msgs = document.getElementById('jkMsgs');
            if (msgs) msgs.scrollTop = msgs.scrollHeight;
            if (input) input.focus();
          }, 50);
        });
      }

      /* ── ✨ Enhance: REAL, no placeholder. Pulls the Kizzy design system from /api/design-md
            and injects a short, grounded directive in front of what you typed. TJ, 2026-12-05. ── */
      const enhanceBtn = document.getElementById('jkEnhanceBtn');
      if (enhanceBtn) {
        enhanceBtn.addEventListener('click', async () => {
          const box = document.getElementById('jkChatInput');
          if (!box) return;
          enhanceBtn.disabled = true;
          const was = enhanceBtn.textContent;
          try {
            const r = await fetch('/api/design-md');
            const d = await r.json();
            if (!r.ok || !d.inject) throw new Error(d.error || 'no design context');
            const guide = d.inject.replace(/\s+/g, ' ').slice(0, 900);
            const typed = box.value.trim();
            box.value = `Using this design system as authoritative context: ${guide}\n\n${typed}`;
            box.dispatchEvent(new Event('input', { bubbles: true }));
            box.focus();
            enhanceBtn.textContent = '✓';
          } catch (e) {
            enhanceBtn.textContent = '✕';
            console.warn('[Enhance]', e.message);
          } finally {
            setTimeout(() => { enhanceBtn.textContent = was; enhanceBtn.disabled = false; }, 1200);
          }
        });
      }

      // update model label when local model selection changes
      const modelSel = document.getElementById('jkModelSelect');
      if (modelSel) modelSel.addEventListener('change', updateModelLabel);

      // NVIDIA model picker
      const nvPick = document.getElementById('jkNvidiaModelPick');
      if (nvPick) {
        window.jkNvidiaModel = nvPick.value;
        nvPick.addEventListener('change', () => { window.jkNvidiaModel = nvPick.value; });
        /* The list comes from the connected providers (NGC, Enterprise, OpenRouter free); the fixed options stay if that fails. */
        /* DeepSeek is always pinned at the top — it stays even when the live catalog loads. */
        const dsGroup = document.createElement('optgroup'); dsGroup.label = 'DeepSeek';
        for (const [v, l] of [
          ['nvidia-nim/deepseek-ai/deepseek-r1', 'DeepSeek R1 🧠'],
          ['nvidia-nim/deepseek-ai/deepseek-r1-0528', 'DeepSeek R1 0528 🧠'],
          ['nvidia-nim/deepseek-ai/deepseek-v3-0324', 'DeepSeek V3'],
        ]) dsGroup.append(new Option(l, v));
        nvPick.prepend(dsGroup);
        nvPick.value = window.jkNvidiaModel = dsGroup.firstChild.value;
        fetch('/api/models/catalog').then((r) => r.json()).then((c) => {
          const want = [['nvidia-nim', 'NVIDIA NGC'], ['nvidia-enterprise', 'NVIDIA Enterprise'], ['openrouter', 'OpenRouter free']];
          const groups = want.map(([id, label]) => {
            const g = document.createElement('optgroup'); g.label = label;
            for (const m of c.models || []) if (m.id.startsWith(`prov/${id}/`)) g.append(new Option(m.label, m.id));
            return g;
          }).filter((g) => g.children.length);
          if (!groups.length) return;
          nvPick.replaceChildren(dsGroup, ...groups);  // keep DeepSeek at top
          nvPick.value = window.jkNvidiaModel = dsGroup.firstChild.value;
          applyTutorParams(nvPick);  // apply after catalog loads
        }).catch(() => {});
        applyTutorParams(nvPick);  // apply immediately from fixed options too
      }

      function applyTutorParams(nvPick) {
        const sp = new URLSearchParams(location.search);
        const rawModel = sp.get('model');
        const isTutor  = sp.get('tutor') === '1';
        const slot     = sp.get('slot');
        if (rawModel && nvPick) {
          // try exact match first, then nvidia-nim/ prefix
          const tryVals = [rawModel, `nvidia-nim/${rawModel}`];
          for (const v of tryVals) {
            const opt = Array.from(nvPick.options).find(o => o.value === v);
            if (opt) { nvPick.value = window.jkNvidiaModel = opt.value; break; }
          }
          // if no option exists, inject one so the selection holds
          if (!nvPick.value || (nvPick.value !== rawModel && nvPick.value !== `nvidia-nim/${rawModel}`)) {
            const name = rawModel.split('/').pop().replace(/[-_]/g,' ');
            const opt = new Option(`★ ${name}`, rawModel, true, true);
            nvPick.prepend(opt);
            nvPick.value = window.jkNvidiaModel = rawModel;
          }
        }
        if (isTutor) {
          const label = document.getElementById('jkChatModelLabel');
          if (label && !document.getElementById('tutorBanner')) {
            const banner = document.createElement('div');
            banner.id = 'tutorBanner';
            banner.style.cssText = 'margin-top:8px;padding:7px 12px;background:#1a1a0a;border:1px solid rgba(246,215,122,.3);border-radius:6px;font:700 10px/1.4 monospace;color:#f6d77a;letter-spacing:.06em';
            const modelName = (rawModel || '').split('/').pop().replace(/[-_]/g,' ').toUpperCase();
            banner.textContent = `1-ON-1 TUTOR · ${modelName || 'STAFF MEMBER'} · SLOT ${slot || '?'} — Confirm capability before deployment.`;
            label.closest('.jk-chat-model').after(banner);
          }
        }
      }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  })();


  /* ── 10. Jekyll Voice Agent (separate from Kizzy UI voice)
        - Smaller floating orb, bottom-left corner
        - Uses Web Speech API (SpeechRecognition → SpeechSynthesis) + jekyll model or Kizzy relay
        - Can help with lab questions without touching Kizzy's conversation
        - Push-to-talk: hold the orb button ── */
  (function buildJekyllVoice() {
    const style = document.createElement('style');
    style.textContent = `
      /* Voice orb — top-right corner, far from all other controls */
      .jk-voice-btn {
        position:fixed; top:52px; right:14px; z-index:4000;
        width:40px; height:40px; border-radius:50%;
        background:#0d0d0d; border:1.5px solid #2a2a2a;
        display:flex; align-items:center; justify-content:center;
        cursor:pointer; transition:all .18s; user-select:none;
        font-size:16px; color:#555;
      }
      .jk-voice-btn:hover { border-color:var(--jk-acid,#39ff14); color:var(--jk-acid,#39ff14); }
      .jk-voice-btn.listening { border-color:var(--jk-acid,#39ff14); background:rgba(57,255,20,.14); color:var(--jk-acid,#39ff14); animation:jk-pulse 1s ease-in-out infinite; }
      .jk-voice-btn.speaking  { border-color:#a78bfa; color:#a78bfa; }
      @keyframes jk-pulse { 0%,100%{box-shadow:0 0 0 0 rgba(57,255,20,.35)} 50%{box-shadow:0 0 0 10px rgba(57,255,20,0)} }

      /* Voice bubble — far away land: center of screen, large */
      .jk-voice-bubble {
        position:fixed; top:50%; left:50%; transform:translate(-50%,-50%);
        z-index:5000; width:460px; max-width:90vw;
        padding:20px 22px; background:#080808;
        border:1px solid #2a2a2a; border-radius:18px;
        font:13px/1.7 monospace; color:#ccc; display:none;
        word-break:break-word; box-shadow:0 24px 80px rgba(0,0,0,.8);
      }
      .jk-voice-bubble.on { display:block; }
      .jk-voice-label { font:700 10px/1 monospace; letter-spacing:.14em; color:var(--jk-acid,#39ff14); margin-bottom:8px; text-transform:uppercase; display:flex; justify-content:space-between; align-items:center; }
      .jk-voice-close { cursor:pointer; color:#333; font-size:14px; line-height:1; }
      .jk-voice-close:hover { color:#ccc; }
    `;
    document.head.append(style);

    const btn = document.createElement('button');
    btn.className = 'jk-voice-btn'; btn.title = 'Jekyll lab assistant (hold to talk)';
    btn.textContent = '🎙';

    const bubble = document.createElement('div');
    bubble.className = 'jk-voice-bubble';
    bubble.innerHTML = '<div class="jk-voice-label">LAB ASSISTANT <span class="jk-voice-close" id="jkVoiceClose">✕</span></div><div id="jkVoiceText">Hold the orb and ask a lab question…</div>';
    document.getElementById('jkVoiceClose')?.addEventListener('click', () => bubble.classList.remove('on'));

    document.body.append(btn, bubble);

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { btn.title = 'SpeechRecognition not available in this browser'; return; }

    const rec = new SR();
    rec.lang = 'en-US'; rec.interimResults = false; rec.maxAlternatives = 1;

    let holding = false;

    function speak(text) {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.rate = 1.05; utt.pitch = 1.05;
      // prefer a female voice
      const voices = window.speechSynthesis.getVoices();
      const fem = voices.find(v => /female|zira|aria|samantha|victoria|karen/i.test(v.name));
      if (fem) utt.voice = fem;
      btn.classList.add('speaking');
      utt.onend = () => btn.classList.remove('speaking');
      window.speechSynthesis.speak(utt);
    }

    async function askModel(transcript) {
      const jkSel = document.getElementById('jkModelSelect');
      const instanceIp = window._jkInstanceIp || null;
      const jkVoiceText = document.getElementById('jkVoiceText');
      if (jkVoiceText) jkVoiceText.textContent = `You: ${transcript}`;
      bubble.classList.add('on');

      let reply = '';
      if (instanceIp && jkSel?.value) {
        // Local model — stream so the speed meter gets live data
        try {
          reply = await jkStreamCompletion(instanceIp, transcript, 200, t => {
            if (jkVoiceText) jkVoiceText.textContent = t;
          });
        } catch (e) { reply = 'Model unreachable: ' + e.message; }
      } else {
        // Fall back to Kizzy relay (TJ-only task channel, no voice agent in front)
        try {
          const r = await fetch('/api/tj', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ message: `[Jekyll lab] ${transcript}`, mode: 'task' }),
          });
          const d = await r.json();
          reply = (d.reply || d.text || d.content || '').trim().slice(0, 400);
        } catch (e) { reply = 'Relay unavailable.'; }
      }

      if (jkVoiceText) jkVoiceText.textContent = reply || '(no reply)';
      if (reply) speak(reply);
    }

    rec.onresult = e => {
      const t = e.results[0][0].transcript;
      askModel(t);
    };
    rec.onerror = e => {
      btn.classList.remove('listening');
      const jkVoiceText = document.getElementById('jkVoiceText');
      if (jkVoiceText) jkVoiceText.textContent = 'Mic error: ' + e.error;
    };
    rec.onend = () => btn.classList.remove('listening');

    btn.addEventListener('mousedown', () => { holding = true; rec.start(); btn.classList.add('listening'); });
    btn.addEventListener('mouseup',   () => { holding = false; rec.stop(); });
    btn.addEventListener('mouseleave',() => { if (holding) { holding = false; rec.stop(); } });
    btn.addEventListener('touchstart', e => { e.preventDefault(); holding = true; rec.start(); btn.classList.add('listening'); }, { passive: false });
    btn.addEventListener('touchend',   e => { e.preventDefault(); holding = false; rec.stop(); }, { passive: false });
  })();

  /* ── 11. jkStreamCompletion — stream from llama.cpp, drive the speed meter ── */
  async function jkStreamCompletion(ip, prompt, nPredict, onChunk) {
    const url = `http://${ip}:8000/completion`;
    if (window.jkMeterStart) window.jkMeterStart();

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt, n_predict: nPredict || 512, temperature: 0.7, stream: true }),
    });
    if (!res.ok) throw new Error(`Model ${res.status}`);

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let full = '';
    let tokenCount = 0;
    let startMs = null;      // set after first token (warmup excluded)
    let ttftMs = null;
    const reqStart = Date.now();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = dec.decode(value, { stream: true }).split('\n');
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        let d;
        try { d = JSON.parse(line.slice(6)); } catch { continue; }
        if (!d || d.stop) {
          // final token or stop — compute final TPS
          if (startMs && tokenCount > 1) {
            const tps = (tokenCount - 1) / ((Date.now() - startMs) / 1000);
            if (window.jkMeterUpdate) window.jkMeterUpdate(tps, ttftMs);
          }
          if (window.jkMeterDone) window.jkMeterDone();
          break;
        }
        const chunk = d.content || '';
        if (!chunk) continue;

        if (ttftMs === null) {
          ttftMs = Date.now() - reqStart; // time-to-first-token
          startMs = Date.now();           // TPS clock starts AFTER warmup
        } else {
          tokenCount++;
          // update meter every 5 tokens
          if (tokenCount % 5 === 0 && startMs) {
            const tps = tokenCount / ((Date.now() - startMs) / 1000);
            if (window.jkMeterUpdate) window.jkMeterUpdate(tps, ttftMs);
          }
        }
        full += chunk;
        if (onChunk) onChunk(full);
      }
    }
    return full;
  }

  /* ── 12. Jekyll chat: when a local model is selected, route eText → localhost:8000
            Container runs air-gapped (--network none); only 127.0.0.1:8000 reachable.
            Falls back to normal Kizzy pipeline when no Jekyll model is chosen.       ── */
  const eSend = document.getElementById('eSend');
  const eText = document.getElementById('eText');

  if (eSend && eText) {
    eSend.addEventListener('click', async (e) => {
      const sel = document.getElementById('jkModelSelect');
      const modelVal = sel?.value;
      if (!modelVal) return; // no jekyll model → let estate-bar.js handle it normally

      e.stopImmediatePropagation(); // intercept before estate-bar.js
      const prompt = eText.value.trim();
      if (!prompt) return;

      const instanceIp = window._jkInstanceIp || '127.0.0.1';
      const url = `http://${instanceIp}:8000/completion`;
      eText.value = '';
      eText.disabled = true;
      eSend.disabled = true;

      const eMsg = document.getElementById('eMsg');
      if (eMsg) eMsg.textContent = 'Sending to Jekyll model…';

      try {
        if (eMsg) eMsg.textContent = '…';
        await jkStreamCompletion(instanceIp, prompt, 512, t => {
          if (eMsg) eMsg.textContent = t;
        });
      } catch (err) {
        if (eMsg) eMsg.textContent = `Jekyll model error: ${err.message}`;
      } finally {
        eText.disabled = false;
        eSend.disabled = false;
        eText.focus();
      }
    }, true); // capture phase so we intercept before estate-bar
  }
})();

/* TJ, 2026-11-30: the center is for renders. The render composer and the lab chat live in the right-hand panel, with
   this session's renders below. The nodes are moved, not copied, so every button keeps its wiring. */
(() => {
  const side = document.querySelector('aside.history'), estate = document.getElementById('estate'), chat = document.querySelector('#v-jkchat .jk-chat');
  if (!side || !estate || !chat) return;
  const css = document.createElement('style');
  css.textContent = `
body.jekyll aside.history.jkside{display:flex!important;flex-direction:column;position:absolute;top:0;right:0;height:100vh;box-sizing:border-box;width:min(25vw,400px);z-index:2500;background:#07070a;border-left:1px solid rgba(57,255,20,.25);padding:6px 8px;gap:6px;overflow:hidden}
body.jekyll aside.history.jkside.closed{display:none!important}
.jksiren{border-bottom:1px solid #1c1c22;padding-bottom:6px}
main.center>.jktitle{flex:none;font:900 clamp(26px,3.4vw,52px)/1.1 Georgia,serif;letter-spacing:.14em;text-align:center;color:#39ff14;text-shadow:0 0 22px rgba(57,255,20,.45);padding:10px 0 4px}
.jksiren .erow{justify-content:center;align-items:center}
body.jekyll header.topbar[hidden]{display:none!important}
.jksiren .erow{flex-wrap:wrap;row-gap:6px}
.jksiren .erow>*{flex:0 0 auto}
.jksiren #eHint{flex:1 1 100%;white-space:normal}
body.jk-sideon .jk-voice-btn{right:calc(min(25vw,400px) + 14px)!important}
.jkside .estate{flex:none;display:flex;flex-direction:column;gap:6px;border:0;padding:0;margin:0;background:none}
.jkside .estate .erow{flex-wrap:wrap;gap:6px}
.jkside .estate textarea{flex:1 1 100%;min-height:62px}
.jkside .estate select{max-width:100%;min-width:0}
.jkside .estate #eHint{flex:1 1 100%}
.jkside .jk-chat{flex:1;min-height:160px;display:flex;flex-direction:column;padding:0;border-top:1px solid #1c1c22;height:auto;max-width:none;width:auto;margin:0}
.jkside .jk-msgs{flex:1;min-height:0;overflow:auto}
.jkside .jk-chat-model select{max-width:100%}
.jkside #kzf{display:none!important}
.jkside.hers #kzf,.jkside.hers #kzf.docked{display:flex!important;flex-direction:column;position:static!important;width:auto!important;flex:1;min-height:0;margin:0;border:0;background:transparent;z-index:auto}
.jkside.hers .estate,.jkside.hers .jk-chat{display:none!important}
.jkside #kzf [data-a="drop"]{display:none}
.jktabs{display:flex;gap:6px;flex:none;align-items:center}
.jktabs span{flex:1}
.jktabs button{font:700 12px system-ui;padding:6px 12px;border-radius:99px;border:1px solid #2a2a32;background:none;color:#8a8a94;cursor:pointer}
.jktabs button[aria-pressed="true"]{border-color:#39ff14;color:#39ff14}
.jktabs button[data-v="clear"]:hover{border-color:#e57373;color:#ef9a9a}
.jktabs [hidden]{display:none}
.jkgal{display:none;flex:1;min-height:0;overflow:auto;flex-direction:column;gap:8px}
.jkside.gallery .jkgal{display:flex}
.jkside.gallery .estate,.jkside.gallery .jk-chat{display:none!important}
.jkgal .strip{grid-template-columns:repeat(auto-fill,minmax(110px,1fr));overflow:visible}
.jkgal .htools{display:flex;flex-wrap:wrap;gap:4px}
.jkside{transition:transform .23s ease-in,opacity .23s}
.jkside.dropping{transform:translateY(96%);opacity:.2}
.jkline{position:absolute;top:calc(100vh - 38px);right:0;width:min(25vw,400px);height:38px;z-index:2600;background:none;border:0;cursor:pointer;color:#8a8a94}
.jkline[hidden]{display:none}
.jkline i{position:absolute;left:0;right:0;bottom:6px;height:2px;background:linear-gradient(90deg,transparent,rgba(57,255,20,.6),transparent)}
.jkline:hover i{height:3px;background:#39ff14}
.jkline span{position:absolute;left:8px;right:56px;bottom:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:12px system-ui;opacity:0;transition:.2s}
.jkline:hover span{opacity:1}
.jkline b{position:absolute;right:10px;bottom:10px;font:700 12px system-ui;border:1px solid rgba(57,255,20,.4);border-radius:99px;padding:4px 10px;background:#07070a;color:#39ff14}
.jkopen{position:fixed;right:8px;top:96px;z-index:2500;padding:8px 10px;border-radius:10px;border:1px solid rgba(57,255,20,.4);background:#07070a;color:#39ff14;cursor:pointer}
body.jekyll .showHist{display:none!important}`;
  document.head.append(css);

  const renders = document.createElement('div');
  renders.className = 'jkgal';
  for (const el of [side.querySelector('.htools'), document.getElementById('strip'), document.getElementById('histEmpty')]) if (el) renders.append(el);
  side.classList.add('jkside');
  /* TJ 2026-12-01: siren strip goes far right (top of right panel); estate dropdown removed from it. */
  const siren = document.createElement('div'); siren.className = 'estate jksiren';
  const row = document.getElementById('eSiren')?.closest('.erow');
  if (row) {
    document.getElementById('eEstate')?.remove();  // drop the estate picker from the siren strip
    document.getElementById('eHint')?.remove();
    siren.append(row);
  }
  const home = document.getElementById('homeBtn');
  if (row && home) {
    row.prepend(home);
    const title = document.createElement('div'); title.className = 'jktitle'; title.textContent = 'DR. JEKYLL';
    document.querySelector('main.center')?.prepend(title);
    const top = document.querySelector('header.topbar'); if (top) top.hidden = true;
  }
  side.append(siren, estate, chat, renders);
  /* Two views of the right panel: the chat, or this session's history as a gallery. */
  const bar = document.createElement('div');
  bar.className = 'jktabs';
  bar.innerHTML = '<button type="button" data-v="kizzy">Kizzy</button><button type="button" data-v="chat">Chat</button><button type="button" data-v="gallery">Gallery</button><span></span><button type="button" data-v="clear" title="Empty the lab chat (asks first)">Clear chat</button>';
  side.querySelector('.hhead')?.after(bar);
  /* Kizzy lives here: she is the one TJ is training. The same widget, moved, with its own chat and Talk. */
  const kz = document.getElementById('kzf');
  if (kz) bar.after(kz);
  function view(v) {
    side.classList.toggle('gallery', v === 'gallery');
    side.classList.toggle('hers', v === 'kizzy');
    for (const b of bar.querySelectorAll('[data-v="kizzy"],[data-v="chat"],[data-v="gallery"]')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
    bar.querySelector('[data-v="clear"]').hidden = v !== 'chat';
    localStorage.setItem('jkView', v);
  }
  bar.addEventListener('click', (e) => {
    const v = e.target.dataset?.v;
    if (v === 'clear') document.getElementById('jkChatClear')?.click();
    else if (v) view(v);
  });
  /* Always opens on Kizzy, never on pictures. */
  view('kizzy');
  const tab = document.getElementById('jkChatTab'); if (tab) tab.hidden = true;

  const open = document.createElement('button');
  open.type = 'button'; open.className = 'jkopen'; open.textContent = '⇚ Compose'; open.title = 'Show the composer and chat';
  document.body.append(open);
  /* Drop to a flatline, the home page's way (Alt+C): the chat stays alive as a line at the bottom; click brings it back. */
  const drop = document.createElement('button');
  drop.type = 'button'; drop.className = 'iconbtn jkdrop'; drop.textContent = '▁'; drop.title = 'Drop the chat to a line (Alt+C)'; drop.setAttribute('aria-label', drop.title);
  side.querySelector('.hhead')?.append(drop);
  const line = document.createElement('button');
  line.type = 'button'; line.className = 'jkline'; line.title = 'Bring the chat back (click or Alt+C)';
  line.innerHTML = '<span></span><i></i><b>Chat</b>';
  line.hidden = true;
  document.body.append(line);
  const lastWords = () => { const m = [...document.querySelectorAll('#jkMsgs .jk-msg, #jkMsgs > *')].pop(); return (m?.innerText || '').replace(/\d\d:\d\d\s*$/, '').replace(/\s+/g, ' ').trim().slice(-90); };
  let flat = false;
  function setFlat(on) {
    if (on === flat) return;
    flat = on;
    localStorage.setItem('jkFlat', on ? '1' : '');
    if (on) {
      side.classList.add('dropping');
      setTimeout(() => { side.classList.add('closed'); side.classList.remove('dropping'); line.hidden = false; document.body.classList.remove('jk-sideon'); document.documentElement.classList.remove('jk-sideon'); }, 230);
    } else {
      line.hidden = true; set(true);
    }
  }
  drop.addEventListener('click', () => setFlat(true));
  line.addEventListener('click', () => setFlat(false));
  addEventListener('keydown', (e) => { if (e.altKey && (e.key === 'c' || e.key === 'C')) { e.preventDefault(); setFlat(!flat); } });
  setInterval(() => { if (flat) line.querySelector('span').textContent = lastWords(); }, 600);

  function set(on) {
    side.classList.toggle('closed', !on);
    open.hidden = on;
    document.body.classList.toggle('jk-sideon', on);
    document.documentElement.classList.toggle('jk-sideon', on);
    localStorage.setItem('jkSideOpen', on ? '1' : '0');
  }
  document.getElementById('hideHist')?.addEventListener('click', (e) => { e.stopImmediatePropagation(); if (e.isTrusted) set(false); }, true);
  open.addEventListener('click', () => set(true));
  addEventListener('resize', () => { if (!flat) set(!side.classList.contains('closed')); });
  set(localStorage.getItem('jkSideOpen') !== '0');
  if (localStorage.getItem('jkFlat')) setFlat(true);
})();

/* TJ, 2026-11-30: the full gallery is below the whole screen, so no picture shows unless he scrolls down. The same
   gallery as Highclere. Escape jumps back to the top. */
(() => {
  const dock = document.getElementById('dock'), work = document.getElementById('work');
  if (!dock || !work) return;
  const css = document.createElement('style');
  css.textContent = `
html,body.jekyll{height:auto!important;overflow-y:auto!important}
body.jekyll{min-height:100vh}
body.jekyll #work{flex:0 0 100vh!important;height:100vh;min-height:0}
body.jekyll.focus .dock,body.jekyll .dock,body.jekyll.dockClosed .dock{display:flex!important;flex:0 0 auto!important;min-height:100vh;height:auto}
body.jekyll .dock .dpanes{display:block!important;overflow:visible}
body.jekyll #dockToggle{display:none}`;
  document.head.append(css);
  history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') scrollTo(0, 0); });
})();

/* Dr. Jekyll: chat composer shows only models stored locally (2026-12-05). */
(() => {
  const localOnly = (sel) => {
    const el = document.getElementById(sel); if (!el) return;
    const prune = () => [...el.options].forEach((o) => {
      const v = (o.value || '').toLowerCase();
      const local = v === '' || v.startsWith('local/') || v.startsWith('local-kizzy/') || v.includes('127.0.0.1') || v.includes('localhost') || v.startsWith('ollama') || !v.includes('/') || /gguf|qwen|dolphin|miranda|llama|phi/i.test(v);
      const cloud = /nvidia|nim|enterprise|vultr|kaggle|opencode|byo|prov\//i.test(v);
      o.hidden = cloud || !local;
      if (o.hidden && o.selected) o.selected = false;
    });
    prune();
    new MutationObserver(prune).observe(el, { childList: true });
  };
  // hide the NVIDIA cloud picker entirely under Dr. Jekyll
  const nv = document.getElementById('jkNvidiaModelPick');
  if (nv) { nv.hidden = true; nv.disabled = true; (nv.closest('.brainSection') || nv.closest('label') || nv.parentElement)?.setAttribute('hidden', ''); }
  localOnly('modelSelect'); localOnly('jkModelSelect');
})();
