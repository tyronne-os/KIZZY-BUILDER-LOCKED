/* Dr. Jekyll overrides — gallery isolation, lab panel, VPN/timer/burn session controls
   Runs AFTER all studio scripts. window.JEKYLL_MODE = true is set in the HTML. */
(function () {
  'use strict';

  /* ── 0. Move the estate composer UP to right below the nav tabs ── */
  (function repositionComposer() {
    const s = document.createElement('style');
    s.textContent = `
      body.jekyll .center { display:flex; flex-direction:column; overflow:hidden; }
      body.jekyll .estate { order:-1; border-bottom:1px solid #1a1a1a; border-top:none; padding:10px 14px; flex-shrink:0; }
      body.jekyll .ctitle { order:0; flex-shrink:0; }
      body.jekyll #v-create { order:1; flex:1 1 0; min-height:0; display:flex; flex-direction:column; }
      body.jekyll .stage { flex:1 1 0; min-height:0; }
    `;
    document.head.append(s);
    document.body.classList.add('jekyll');
  })();

  /* ── 1. Gallery isolation: patch fetch so gallery.js hits /api/jekyll/gallery.
        If the server hasn't reloaded yet (404), return an empty-items response so
        the gallery shows "No renders yet" instead of an HTTP error.               ── */
  const _origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    let url = typeof input === 'string' ? input : (input instanceof Request ? input.url : '');
    if (url.includes('/api/beryl/gallery')) {
      const newUrl = url.replace('/api/beryl/gallery', '/api/jekyll/gallery');
      input = typeof input === 'string' ? newUrl : new Request(newUrl, input);
    }
    const p = _origFetch(input, init);
    // If jekyll gallery returns 404 (server not yet reloaded), fake empty response
    if (typeof input === 'string' && input.includes('/api/jekyll/gallery')) {
      return p.then(r => {
        if (r.status === 404) {
          return new Response(JSON.stringify({ ok: true, items: [], page: 1, pages: 1, total: 0, backup: {} }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        return r;
      });
    }
    return p;
  };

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
    // HuggingFace: https://huggingface.co/{org}/{repo}
    const hfM = raw.match(/huggingface\.co\/([^/\s]+\/[^/\s]+)/i);
    if (hfM) {
      const slug = hfM[1];
      return { name: slug, source: 'HuggingFace', slug, vram: estimateVram(slug) };
    }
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
  }

  /* ── 9. Gallery note ── */
  const gNote = document.getElementById('gNote');
  if (gNote && !gNote.textContent.trim()) {
    gNote.textContent = 'Jekyll gallery is isolated — your experiments never appear in the main Highclere portfolio.';
  }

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
        // Local model is running — ask it
        try {
          const r = await fetch(`http://${instanceIp}:8000/completion`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ prompt: transcript, n_predict: 200, temperature: 0.6, stream: false }),
          });
          const d = await r.json();
          reply = (d.content || d.text || '').trim().slice(0, 400);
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
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ prompt, n_predict: 512, temperature: 0.7, stream: false }),
        });
        if (!res.ok) throw new Error(`Model returned ${res.status}`);
        const data = await res.json();
        const reply = data.content || data.text || JSON.stringify(data);
        // display in eMsg area (plain text, no voice — Jekyll chat is text-only)
        if (eMsg) eMsg.textContent = reply;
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
