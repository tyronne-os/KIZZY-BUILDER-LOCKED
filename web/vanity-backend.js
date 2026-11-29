/* Kizzy Highclere backend canvas, built from the owner's design handoff (2000×1250 artboard).
   Same layout, colours and motion; the stage, timings, frames and scores come from the real pipeline. */
'use strict';
(() => {
  const h = React.createElement;
  const { useState, useEffect, useRef } = React;
  const A = '/assets/kv/';
  const N = 346, G = 50, BX = 50, BY = 560, RS = 1170, RX = BX + 3 * N + 2 * G + 50, W = RX + RS + 50, H = BY + RS + 60; // TJ, 2026-11-29: Render +33%, then each node +33%
  const CRIMSON = 'linear-gradient(100deg,#3d0610 0%,#9b1230 16%,#ff7a8e 30%,#c0143c 46%,#ffd0d8 56%,#8a0f2a 70%,#e0395c 86%,#4a0712 100%)';
  const GOLD = 'linear-gradient(100deg,#7a5a12 0%,#f6d77a 18%,#fffbe6 32%,#d4a017 48%,#8a6410 62%,#f9e08f 78%,#fff6cf 88%,#b8860b 100%)';
  const CHROME = 'linear-gradient(100deg,#9a9aa3 0%,#f4f4f7 18%,#c3c3ca 38%,#fafafc 55%,#a8a8b0 78%,#e6e6ea 100%)';
  /* name, description, column, row, stage, frame, position, transform */
  const DEFS = [
    ['Text Encoder', 'Embedding & retrieval', 0, 0, 1, 'F', '50% 30%', 'scale(1.25) rotate(-3deg)'],
    ['Orchestrator', 'Plug-in lenses onto the core', 1, 0, 3, 'F', '50% 55%', 'scale(1.15) rotate(-1deg)'],
    ['Realism Spec', 'Settings from prompt & reference', 2, 0, 2, 'F', '50% 45%', 'scale(1.05)'],
    ['Ingestion', 'Keeps the lens kit · takes your shot', 0, 1, 0],
    ['Jev Governance', 'Eight checks before the GPU', 1, 1, 3, 'F', '60% 40%', 'scale(1.6) rotate(4deg)'],
    ['Director', 'DP & Senior DI Colorist', 2, 1, 2, 'C', '50% 22%', 'scale(1.8) rotate(-2deg)'],
    ['Safety Gate', 'Prompt screen', 0, 2, 1, 'F', '35% 45%', 'scale(1.4) rotate(2deg) scaleX(-1)'],
    ['Post-Process', 'Last frame & realness score', 1, 2, 5, 'C', '48% 30%', 'scale(1.15) rotate(-1deg) scaleX(-1)'],
    ['Kizzy Highclere', 'Parent model · optics engine', 2, 2, 4, 'C', '50% 28%', 'scale(1.35) rotate(1.5deg)'],
  ];
  const RENDER = ['Render', 'Final generation', 0, 0, 6, 'C', '50% 30%', 'none'];
  const PAIRS = [['Safety Gate', 'Ingestion'], ['Ingestion', 'Text Encoder'], ['Text Encoder', 'Realism Spec'], ['Realism Spec', 'Director'], ['Director', 'Jev Governance'], ['Jev Governance', 'Orchestrator'], ['Orchestrator', 'Kizzy Highclere'], ['Kizzy Highclere', 'Post-Process'], ['Kizzy Highclere', 'Render'], ['Post-Process', 'Render']];
  const pos = Object.fromEntries([...DEFS.map((d) => [d[0], { x: BX + d[2] * (N + G), y: BY + d[3] * (N + G), w: N }]), ['Render', { x: RX, y: BY, w: RS }]]);
  const centre = (k) => [pos[k].x + pos[k].w / 2, pos[k].y + pos[k].w / 2];
  const time = (ms) => (ms == null ? '—' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`);

  function Edges({ status }) {
    const colors = ['#c9a5ff', '#a78bfa', '#e879f9', '#7dd3fc'];
    return h('svg', { width: W, height: H, style: { position: 'absolute', inset: 0, pointerEvents: 'none' } }, PAIRS.map(([a, b], i) => {
      const [x1, y1] = centre(a), [x2, y2] = centre(b);
      const k = a === 'Post-Process' && b === 'Render' ? 0.15 : a === 'Kizzy Highclere' && b === 'Post-Process' ? 0.15 : 0.08;
      const d = `M${x1} ${y1} Q${(x1 + x2) / 2 - (y2 - y1) * k} ${(y1 + y2) / 2 + (x2 - x1) * k} ${x2} ${y2}`;
      const c = a === 'Ingestion' || b === 'Ingestion' ? '#f6d77a' : colors[i % 4];
      const dur = `${2.4 + (i % 4) * 0.5}s`;
      return h('g', { key: i }, h('title', null, status),
        h('path', { d, fill: 'none', stroke: c, strokeOpacity: 0.25, strokeWidth: 7, style: { filter: 'blur(4px)' } }),
        h('path', { d, fill: 'none', stroke: c, strokeOpacity: 0.8, strokeWidth: 1.5 }),
        h('circle', { r: 3.5, fill: '#fff' }, h('animateMotion', { dur, repeatCount: 'indefinite', path: d })),
        h('circle', { r: 2.5, fill: c }, h('animateMotion', { dur, begin: '-1.3s', repeatCount: 'indefinite', path: d })));
    }));
  }

  function Node({ d, stage, info, big, onOpen, running, intake, lensName }) {
    const [name, desc, , , st, face, bgpos, tf] = d;
    const p = pos[name], isIn = name === 'Ingestion', gold = name === 'Render', crimson = name === 'Jev Governance';
    const reached = stage >= st && !(info && info.running);
    const blur = stage < st ? 16 : info?.running ? 5 : 0;
    const video = info?.frameUrl;
    const stat = isIn ? (running ? 'LIVE' : 'CLICK') : gold && !video && !running ? 'CLICK' : info?.score ? `${info.score}/10 · ${time(info.ms)}` : time(info?.ms);
    const shadow = gold ? 'inset 0 0 0 2px #fff3b0,0 0 90px rgba(255,200,70,.6),0 20px 50px rgba(0,0,0,.6)' : crimson ? 'inset 0 0 0 1px #ffd0d8,0 0 50px rgba(224,57,92,.65),0 12px 28px rgba(0,0,0,.55)' : 'inset 0 0 0 1px #fff,0 0 26px rgba(150,100,255,.3),0 12px 28px rgba(0,0,0,.55)';
    const empty = gold && !video && !info?.snap && !intake;
    const media = { position: 'absolute', transition: 'filter 1s', filter: `blur(${blur}px) saturate(${stage < st ? 0.2 : 1}) brightness(${stage < st ? 0.55 : 1})` };
    return h('div', { style: { position: 'absolute', left: p.x, top: p.y, width: p.w, height: p.w, cursor: isIn || gold ? 'pointer' : 'default' }, onClick: isIn || (gold && !video) ? onOpen : undefined, role: isIn || gold ? 'button' : undefined, tabIndex: isIn || gold ? 0 : undefined, onKeyDown: isIn || gold ? (e) => { if (e.key === 'Enter') onOpen(); } : undefined, title: info?.say || desc },
      h('div', { className: gold || crimson ? 'kvGoldAnim' : '', style: { boxSizing: 'border-box', width: '100%', height: '100%', padding: big ? 14 : 10, borderRadius: big ? 26 : 14, display: 'flex', flexDirection: 'column', background: gold ? GOLD : crimson ? CRIMSON : CHROME, backgroundSize: gold || crimson ? '220% 100%' : 'auto', border: `1px solid ${gold ? '#fff3b0' : crimson ? '#ffb0be' : '#fff'}`, boxShadow: shadow } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px 6px', color: crimson ? '#fff' : '#2a2a30', textShadow: crimson ? '0 1px 3px rgba(0,0,0,.6)' : 'none' } },
          h('div', { style: { fontSize: big ? 26 : 16, fontWeight: 700, letterSpacing: '.02em', whiteSpace: 'nowrap' } }, LABEL[name] || name),
          h('div', { className: 'kvMono', style: { fontSize: 11, whiteSpace: 'nowrap' } }, stat)),
        h('div', { style: { position: 'relative', flex: 1, borderRadius: big ? 16 : 8, overflow: 'hidden', background: '#12061f', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.6)' } },
          isIn && !intake || empty
            ? h('div', { style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: gold ? 30 : 12, background: gold ? 'radial-gradient(circle at 50% 40%,#3a2208,#0d0618 75%)' : 'transparent', transform: 'none' } },
              h('div', { style: { position: 'relative', zoom: gold ? 2.6 : 1, width: 74, height: 74, display: 'flex', alignItems: 'center', justifyContent: 'center' } },
                gold ? h('div', { className: 'kvRing' }) : null, h('div', { style: { fontSize: gold ? 54 : 40, fontWeight: 300, color: gold ? '#f6d77a' : '#c9a5ff', lineHeight: 1 } }, gold ? '+' : '◎')),
              h('div', { className: 'kvMono', style: { fontSize: gold ? 34 : 12, letterSpacing: '.16em', color: gold ? '#f6d77a' : '#c9a5ff', textAlign: 'center', padding: '0 8px' } }, running ? 'RUNNING' : gold ? 'PROMPT · VOICE · PICTURE · LOOK' : `LENS · ${(lensName || 'AUTO').toUpperCase()}`))
            : [
              !video && info?.snap
                ? h('img', { key: 'n', src: info.snap, alt: info.snapLabel || '', style: { ...media, filter: 'none', inset: 0, width: '100%', height: '100%', objectFit: 'cover' } })
              : video
                ? h('video', { key: 'v', src: video, muted: true, loop: true, autoPlay: true, playsInline: true, controls: big, style: { ...media, inset: 0, width: '100%', height: '100%', objectFit: big ? 'contain' : 'cover' } })
                : intake
                  ? h('img', { key: 'i', src: intake, alt: '', style: { ...media, inset: 0, width: '100%', height: '100%', objectFit: big ? 'contain' : 'cover' } })
                  : h('div', { key: 'i', style: { position: 'absolute', inset: 0, background: 'transparent' } }), // clear until there is something real to show
              video || intake ? h('div', { key: 's', className: 'kvScan' }) : null,
              /* Health check: each node shows what it really decided, over the developing picture. */
              info?.settings || info?.verdict || info?.prompt ? h('div', { key: 'x', style: { position: 'absolute', left: 6, right: 6, top: 6, bottom: 34, overflow: 'hidden', display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: 4, padding: 6, borderRadius: 8, background: 'rgba(8,3,18,.72)', backdropFilter: 'blur(2px)' } },
                info.verdict?.items ? Object.entries(info.verdict.items).map(([k, v]) => h('span', { key: k, className: 'kvMono', title: v.note, style: { fontSize: 10, padding: '2px 6px', borderRadius: 99, color: '#0d0618', background: v.pass ? '#34d399' : '#f87171' } }, k.replace('_', ' ')))
                  : info.settings ? [info.settings.location, info.settings.time_of_day, info.settings.light?.fill_ratio && `fill ${info.settings.light.fill_ratio}`, info.settings.lens && String(info.settings.lens).slice(0, 28), info.settings.lens_mm && `${info.settings.lens_mm} mm`, info.settings.t_stop, info.settings.light?.white_balance_k && `${info.settings.light.white_balance_k} K`, ...(info.settings.conflicts || []).slice(0, 1).map((c) => `⚠ ${String(c).slice(0, 60)}`)].filter(Boolean).map((t, i) => h('span', { key: i, className: 'kvMono', style: { fontSize: 10, padding: '2px 6px', borderRadius: 99, color: String(t).startsWith('⚠') ? '#2a1a02' : '#f4ecff', background: String(t).startsWith('⚠') ? '#f6d77a' : 'rgba(201,165,255,.25)' } }, t))
                    : h('div', { style: { fontSize: 11, lineHeight: 1.35, color: '#efe6ff' } }, String(info.prompt).slice(0, 260))) : null,
              h('div', { key: 'b', className: 'kvMono', style: { position: 'absolute', left: 8, bottom: 18, fontSize: 11, color: '#eafff3', background: 'rgba(0,0,0,.6)', padding: '3px 8px', borderRadius: 99 } },
                info?.running ? (info.snapLabel ? `● ${info.snapLabel.toUpperCase()}` : 'RUNNING') : info ? '✓ DONE' : stage >= st ? 'IDLE' : 'QUEUED'),
              h('div', { key: 'p', style: { position: 'absolute', left: 8, right: 8, bottom: 8, height: 4, background: 'rgba(255,255,255,.25)', borderRadius: 9 } },
                h('div', { style: { height: '100%', width: info?.running ? `${info.percent || 55}%` : info && reached ? '100%' : 0, transition: 'width 1s', background: info && !info.running ? '#34d399' : '#c9a5ff', borderRadius: 9 } })),
            ]),
        h('div', { style: { fontSize: 12, color: crimson ? '#fff' : '#3b3b44', padding: '6px 4px 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, info?.say || desc)));
  }

  /* On a film crew the 1st Assistant Camera maintains the camera and lenses: the intake node is that role now. */
  const LABEL = { Ingestion: '1st AC · Lens Bay', Orchestrator: 'Lens Mount', 'Kizzy Highclere': 'Highclere Core' };
  const MANUAL = {
    key: ['Light', ['book light through unbleached muslin', 'oversized octabox at 45 degrees', 'overhead silk with bounce', 'window light', 'open shade', 'warm practicals']],
    fill_ratio: ['Fill ratio', ['2:1', '3:1', '4:1']],
    lens_mm: ['Focal length (mm)', ['35', '50', '65', '85', '110']],
    t_stop: ['T-stop', ['T2.0', 'T2.2', 'T2.8']],
    white_balance_k: ['White balance (K)', ['2700', '3200', '4300', '5000', '5600', '6500']],
    time_of_day: ['Time of day', ['morning', 'midday overcast', 'late afternoon', 'golden hour', 'blue hour', 'night']],
    grade: ['Grade', ['35 mm print emulation, fine grain', 'warm print, soft halation', 'cool restrained, deep shadows']],
    skin: ['Skin', ['matte natural skin, visible pores, no oil sheen', 'soft natural sheen, visible pores']],
  };
  const lookTip = (l) => `${l.location}, ${l.time_of_day}: ${l.key}; fill ${l.fill_ratio}; ${l.lens_mm} mm ${l.t_stop}; ${l.white_balance_k} K`;
  const SEQUENCE = ['Ingestion', 'Safety Gate', 'Text Encoder', 'Realism Spec', 'Director', 'Jev Governance', 'Orchestrator', 'Render', 'Post-Process'];
  const secs = (ms) => (ms == null ? '' : `${(ms / 1000).toFixed(1)} s`);
  /* The estate picked in the studio (same page origin). */
  const estate = () => { try { return localStorage.getItem('kv.estate'); } catch { return null; } };

  /* The launch sequence: where the run is, how long each step took, what it is doing and what to learn from it. */
  function Progress({ info, running, elapsed, percent, log, learn, tab, setTab, focus }) {
    const rendering = ['Kizzy Loft', 'Kizzy Château', 'Kizzy Highclere'].map((n) => info[n]).find(Boolean);
    const stepInfo = (n) => (n === 'Render' ? rendering || info.Render : info[n]);
    const done = SEQUENCE.filter((n) => { const i = stepInfo(n); return i && !i.running; }).length;
    const pct = !Object.keys(info).length ? 0 : Math.round(((done + (rendering?.running ? (rendering.percent || 30) / 100 : 0)) / SEQUENCE.length) * 100);
    const current = focus || SEQUENCE.map((n) => (n === 'Render' ? ['Kizzy Loft', 'Kizzy Château', 'Kizzy Highclere'].find((m) => info[m]) || 'Render' : n)).filter((n) => info[n]).pop() || 'Ingestion';
    const stage = learn?.stages?.[current];
    const tabs = [['now', 'Launch sequence'], ['log', 'Live log'], ['learned', 'What we have learned']];
    return h('div', { className: 'kvPanel', style: { position: 'absolute', left: BX, top: 182, width: W - 2 * BX, height: BY - 182 - 18, boxSizing: 'border-box', zIndex: 7 } },
      h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
        tabs.map(([k, label]) => h('button', { key: k, className: `kvTab${tab === k ? ' on' : ''}`, onClick: () => setTab(k) }, label)),
        h('span', { className: 'kvMono', style: { marginLeft: 'auto', color: '#f6d77a', fontSize: 14 } }, running ? `${secs(elapsed)} · ${pct}%` : pct === 100 ? `complete in ${secs(elapsed)}` : 'ready')),
      h('div', { className: 'kvBar', role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: `${pct}%` } })),
      tab === 'now' ? h(React.Fragment, null,
        h('div', { style: { display: 'flex', gap: 10 } }, SEQUENCE.map((n) => {
          const i = stepInfo(n), state = !i ? 'wait' : i.running ? 'run' : 'ok';
          return h('div', { key: n, className: `kvStep ${state}` }, h('b', null, `${state === 'ok' ? '✓' : state === 'run' ? '▶' : '○'} ${LABEL[n] || n}`), h('span', null, i ? (i.running ? (i.say || 'working').replace('Rendering · ', '') : secs(i.ms)) : 'waiting'));
        })),
        h('div', { className: 'kvExplain' },
          h('div', null, h('b', null, `${current}: `), stage?.what || ''),
          h('div', { style: { color: '#f6d77a' } }, stage?.learn ? `Learn: ${stage.learn}` : ''),
          info[current]?.say ? h('div', { className: 'kvMono', style: { color: '#a7f3d0' } }, info[current].say) : null))
        : tab === 'log' ? h('div', { className: 'kvScroll kvMono' }, log.length ? log.map((l, i) => h('div', { key: i }, `${secs(l.elapsed).padStart(8)}  ${l.node.padEnd(13)} ${l.say || ''}`)) : 'Start a run to see each step here.')
          : h('div', { className: 'kvScroll' }, !learn?.total ? 'No finished runs yet. Every run you make teaches this panel: timing per tier, realness, your best shots and the reviewer’s notes.' : [
            h('div', { key: 't', className: 'kvMono' }, Object.entries(learn.tiers).map(([t, s]) => `${t.toUpperCase()}: ${s.runs} runs, about ${s.renderSeconds} s, realness ${s.realness ?? '—'}`).join('   |   ')),
            ...learn.best.map((b, i) => h('div', { key: `b${i}` }, h('b', { style: { color: '#34d399' } }, `${b.score}/10 `), b.prompt)),
            ...learn.notes.filter((n) => n.note).map((n, i) => h('div', { key: `n${i}`, style: { color: '#b9a8dd' } }, `Reviewer (${n.score}/10): ${n.note}`)),
          ]));
  }

  function App() {
    const [scale, setScale] = useState(0.5);
    const [left, setLeft] = useState(0);
    const [top, setTop] = useState(0);
    const [open, setOpen] = useState(false);
    const [stage, setStage] = useState(6);
    const [info, setInfo] = useState({});
    const [running, setRunning] = useState(false);
    const [line, setLine] = useState('BACKEND · AWAITING INPUT');
    const [prompt, setPrompt] = useState('');
    const [image, setImage] = useState(null);
    const [file, setFile] = useState('');
    const [privateRun, setPrivateRun] = useState(false);
    const [override, setOverride] = useState(false);
    const [gallery, setGallery] = useState([]);
    const [picked, setPicked] = useState(null);
    const abort = useRef(null);
    const [log, setLog] = useState([]);
    const [elapsed, setElapsed] = useState(0);
    const [learn, setLearn] = useState(null);
    const [tab, setTab] = useState('now');
    const [focus, setFocus] = useState(null);
    const [outside, setOutside] = useState(null);
    const [consent, setConsent] = useState(false);
    const box = useRef(null);
    const [fromKizzy, setFromKizzy] = useState(null);
    const [mic, setMic] = useState(null);
    const seenDraft = useRef(Date.now());
    const [savedName, setSavedName] = useState('');
    const [shot, setShot] = useState({ seconds: 5, ratio: '16:9', mode: 'chain', seed: -1 });
    const [preset, setPreset] = useState('');
    const [lens, setLens] = useState('');
    const [library, setLibrary] = useState(null);
    const [mount, setMount] = useState(null);
    useEffect(() => { if (typeof fetch === 'function') fetch('/kv-mount.json').then((r) => r.json()).then(setMount).catch(() => {}); }, []);
    useEffect(() => { if (typeof fetch === 'function') fetch('/kv-lenses.json').then((r) => r.json()).then(setLibrary).catch(() => {}); }, []);
    const [manual, setManual] = useState({});
    const chooseLook = () => { const p = ((typeof window !== 'undefined' && window.KV_LOOKS) || []).find((l) => l.id === preset); const m = Object.fromEntries(Object.entries(manual).filter(([, v]) => v)); const { id, name, note, ...base } = p || {}; const l = library?.lenses.find((x) => x.id === lens); return { ...base, ...(l ? { lens: l.words, lens_mm: l.mm, t_stop: l.stop } : {}), ...m }; };
    async function keep(name) {
      try {
        const d = await (await fetch('/api/beryl/gallery/keep', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) })).json();
        if (!d.ok) throw new Error(d.error);
        setSavedName(name); setLine('BACKEND · SAVED TO SESSION AND PORTFOLIO'); load(); front({ kept: name });
      } catch (e) { setLine(`BACKEND · NOT SAVED: ${e.message}`.toUpperCase()); }
    }
    const runStarted = useRef(0);
    /* While Highclere renders, its server posts snapshots (reference, 480p pass, 1080p, last frame) and the step. */
    useEffect(() => {
      if (!running) return undefined;
      const t = setInterval(async () => {
        try {
          const p = (await (await fetch('/api/kv/previews')).json()).preview;
          if (!p || p.at * 1000 < runStarted.current || !p.shots) return;
          const last = p.shots[p.shots.length - 1];
          setInfo((i) => (i['Kizzy Highclere'] && !i['Kizzy Highclere'].running ? i : { ...i, 'Kizzy Highclere': { ...(i['Kizzy Highclere'] || {}), running: true,
            snap: last ? `data:image/jpeg;base64,${last.jpg}` : i['Kizzy Highclere']?.snap, snapLabel: last?.label, shots: p.shots.length,
            percent: Math.round((Math.min(p.step || 0, p.steps || 10) / (p.steps || 10)) * 80 + (p.shots.length > 2 ? 15 : 0)), say: p.phase } }));
        } catch {}
      }, 3000);
      return () => clearInterval(t);
    }, [running]);
    /* Kizzy can hand over a prompt she wrote in conversation (her floating panel, or "send that to the cluster"). */
    useEffect(() => {
      const t = setInterval(async () => {
        if (document.hidden) return;
        try {
          const d = (await (await fetch('/api/kv/draft')).json()).draft;
          if (d && d.at > seenDraft.current) { seenDraft.current = d.at; setPrompt(d.prompt); setFromKizzy(d.from || 'Kizzy'); setOpen(true); setLine('BACKEND · KIZZY SENT A PROMPT'); }
        } catch {}
      }, 2000);
      return () => clearInterval(t);
    }, []);
    /* Speak the prompt: recorded here, written down by her ears on this computer (/api/stt). */
    async function talk() {
      if (mic) { mic.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        const ctx = new AudioContext(), src = ctx.createMediaStreamSource(stream), node = ctx.createScriptProcessor(4096, 1, 1), chunks = [];
        node.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        src.connect(node); node.connect(ctx.destination);
        setMic({ stop: async () => {
          node.disconnect(); src.disconnect(); stream.getTracks().forEach((x) => x.stop()); setMic(null); setLine('BACKEND · WRITING DOWN WHAT YOU SAID');
          const n = chunks.reduce((a, c) => a + c.length, 0), ratio = ctx.sampleRate / 16000, out = Math.floor(n / ratio), all = new Float32Array(n);
          let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
          const b = new ArrayBuffer(44 + out * 2), v = new DataView(b), w = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
          w(0, 'RIFF'); v.setUint32(4, 36 + out * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
          v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, out * 2, true);
          for (let i = 0; i < out; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, all[Math.floor(i * ratio)])) * 32767, true);
          ctx.close();
          try { const d = await (await fetch('/api/stt', { method: 'POST', body: b })).json(); const said = (d.text || '').trim(); if (said) setPrompt((p) => (p ? `${p} ${said}` : said)); setLine(said ? 'BACKEND · ADDED WHAT YOU SAID' : 'BACKEND · HEARD NOTHING'); }
          catch { setLine('BACKEND · HER EARS ARE OFF'); }
        } });
        setLine('BACKEND · LISTENING: PRESS THE MIC AGAIN TO FINISH');
      } catch { setLine('BACKEND · MICROPHONE BLOCKED'); }
    }
    const paste = (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); take(f); } };
    /* The front screen of the studio shows what the cluster is given and what it makes. */
    const front = (what) => { if (window.parent !== window) window.parent.postMessage({ ...{ kv: 'stage' }, ...what }, location.origin); };
    /* The front studio and this lab mirror each other: what is there appears here, and the other way round. */
    useEffect(() => {
      if (window.parent === window) return undefined;
      const hear = (ev) => {
        if (ev.origin !== location.origin || ev.source !== window.parent || ev.data?.kv !== 'mirror') return;
        const d = ev.data;
        setImage(/^data:image\//.test(d.image || '') ? d.image : null);
        setFile(d.image ? 'from the studio' : '');
        setPrompt(String(d.prompt || ''));
        setConsent(!!d.ok);
        if (/^\/api\/diffusion\/view\//.test(d.clip || '')) setInfo((o) => ({ ...o, Render: { say: 'From the studio', frameUrl: d.clip } }));
      };
      addEventListener('message', hear);
      front({ kv: 'ready' });
      return () => removeEventListener('message', hear);
    }, []);
    const take = (f) => {
      if (!f || !f.type.startsWith('image/')) return;
      const fr = new FileReader();
      fr.onload = () => { setImage(fr.result); setFile(f.name || 'pasted picture'); setInfo({}); setConsent(false); front({ image: fr.result }); };
      fr.readAsDataURL(f);
    };
    useEffect(() => {
      if (!open) return undefined;
      box.current?.focus();
      const paste = (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) { e.preventDefault(); take(f); } };
      addEventListener('paste', paste);
      return () => removeEventListener('paste', paste);
    }, [open]);
    const embed = typeof location !== 'undefined' && /embed=1/.test(location.search);
    const teach = () => fetch('/api/kv/learn').then((r) => r.json()).then(setLearn).catch(() => {});
    useEffect(() => { teach(); }, []);
    /* Follow renders started in the studio or by voice, so the cluster never sits silent while work happens. */
    useEffect(() => {
      if (running) return undefined;
      const look = () => fetch('/api/kv/live').then((r) => r.json()).then((d) => {
        const job = (d.jobs || []).filter((j) => j.status === 'rendering').pop();
        setOutside((was) => {
          if (job) { setStage(4); setLine(`RENDERING FROM THE STUDIO · ${job.engine.toUpperCase()} · SHOT ${job.done} OF ${job.total}`); return job.id; }
          if (was) {
            const ended = (d.jobs || []).find((j) => j.id === was);
            setStage(6); setLine(ended?.status === 'done' ? 'BACKEND · STUDIO RENDER COMPLETE' : 'BACKEND · STUDIO RENDER STOPPED');
            if (ended?.file) setInfo((o) => ({ ...o, Render: { say: 'Rendered in the studio', frameUrl: `/api/diffusion/view/${ended.file}` } }));
          }
          return null;
        });
      }).catch(() => {});
      const t = setInterval(look, 5000);
      return () => clearInterval(t);
    }, [running]);
    useEffect(() => {
      if (!running) return undefined;
      const began = Date.now() - elapsed;
      const t = setInterval(() => setElapsed(Date.now() - began), 500);
      return () => clearInterval(t);
    }, [running]);
    /* Drag a finished clip onto the gold node: its last frame becomes the next starting picture. */
    function reseed(item) {
      const v = document.createElement('video');
      v.muted = true; v.preload = 'auto'; v.src = `/api/diffusion/view/${item.file}`;
      v.onloadedmetadata = () => { v.currentTime = Math.max(0, v.duration - 0.05); };
      v.onseeked = () => {
        const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
        c.getContext('2d').drawImage(v, 0, 0);
        setImage(c.toDataURL('image/jpeg', 0.94)); setFile(`last frame of ${item.file}`); setPrompt(item.prompt); setOpen(true);
      };
    }

    useEffect(() => {
      let raf;
      const fit = () => { const w = innerWidth, ht = innerHeight; if (!w || !ht) { raf = requestAnimationFrame(fit); return; } const k = Math.max(0.1, Math.min(w / W, ht / H)); setScale(k); setLeft(Math.max(0, (w - W * k) / 2)); setTop(Math.max(0, (ht - H * k) / 2)); };
      fit(); addEventListener('resize', fit);
      const ro = new ResizeObserver(fit); ro.observe(document.documentElement);
      return () => { removeEventListener('resize', fit); ro.disconnect(); cancelAnimationFrame(raf); };
    }, []);
    const load = () => fetch('/api/kv/session').then((r) => r.json()).then((d) => setGallery(d.items || [])).catch(() => {});
    useEffect(() => { load(); }, []);
    useEffect(() => { const esc = (e) => { if (e.key === 'Escape') { setOpen(false); setPicked(null); } }; addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, []);

    async function start() {
      if (running) return;
      if (!prompt.trim()) { setOpen(true); return; }
      if (image && !consent) { setOpen(true); setLine('BACKEND · TICK THE BOX UNDER THE PICTURE'); return; }
      const confirm = true; // Highclere only; it runs only on the server Hi Bebe already rented
      setOpen(false); setInfo({}); setLog([]); setElapsed(0); setFocus(null); setTab('now'); setStage(0); runStarted.current = Date.now(); setRunning(true); setLine('BACKEND · PIPELINE RUNNING');
      abort.current = new AbortController();
      try {
        const r = await fetch('/api/kv/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt, image, tier: 'top', confirm, own: true, consent, privateRun, override, shot, look: chooseLook() }), signal: abort.current.signal });
        if (!r.ok) throw new Error((await r.json()).error);
        const reader = r.body.getReader(), dec = new TextDecoder();
        let buf = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const parts = buf.split('\n'); buf = parts.pop();
          for (const part of parts.filter(Boolean)) {
            const ev = JSON.parse(part);
            if (ev.error) throw new Error(ev.error);
            setStage(ev.stage);
            setInfo((old) => ({ ...old, [ev.node]: ev.heartbeat ? { ...old[ev.node], ...ev, percent: ev.percent ?? old[ev.node]?.percent } : ev }));
            if (ev.elapsed != null) setElapsed(ev.elapsed);
            if (!ev.heartbeat && ev.say) setLog((old) => [...old, { node: ev.node, say: ev.say, elapsed: ev.elapsed }]);
            if (ev.say) setLine(ev.say.toUpperCase().slice(0, 90));
            if (ev.stage === 6) { load(); teach(); if (ev.record?.file) front({ file: ev.record.file }); }
          }
        }
        setLine('BACKEND · RENDER COMPLETE');
      } catch (e) { setLine(`BACKEND · ${String(e.message).toUpperCase().slice(0, 100)}`); }
      setRunning(false);
    }
    const pick = (e) => { take(e.target.files[0]); e.target.value = ''; };
    const [ix, iy] = centre('Render');

    return h('div', { style: { width: '100vw', height: '100vh', overflow: 'hidden', background: `#07030f url(${A}canvas.jpg) center/cover`, color: '#eee' } },
      h('div', { style: { position: 'relative', width: W, height: H, transformOrigin: '0 0', transform: `scale(${scale})`, marginLeft: left, marginTop: top } },
        h('div', { style: { position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(190,150,255,.18) 1px,transparent 1px)', backgroundSize: '32px 32px' } }),
        h('div', { style: { position: 'absolute', left: 32, top: 14, display: 'flex', alignItems: 'center', gap: 12, zIndex: 5 } },
          h('div', { className: 'kvK' }, 'K'),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            h('div', { className: 'kvName' }, 'KIZZY HIGHCLERE'),
            h('div', { style: { height: 2, background: 'linear-gradient(90deg,#f6d77a,rgba(246,215,122,0))' } }),
            h('div', { className: 'kvMono', role: 'status', style: { display: 'flex', gap: 10, alignItems: 'center', fontSize: 13, color: '#d9c8ff', whiteSpace: 'nowrap' } }, line, h('div', { className: 'kvDot' }))),
          h('img', { src: `${A}woman.png`, alt: '', style: { height: 150, width: 'auto', marginLeft: -6, filter: 'drop-shadow(0 0 14px rgba(255,200,70,.35)) drop-shadow(0 8px 12px rgba(0,0,0,.6))' } })),
        h('h1', { className: 'kvTitle', style: { position: 'absolute', left: 760, width: W - 1060, top: 58, margin: 0, textAlign: 'center', pointerEvents: 'none', zIndex: 4 } }, 'WELCOME TO KIZZY HIGHCLERE'),
        h('div', { style: { position: 'absolute', right: 40, top: 30, display: 'flex', gap: 12, zIndex: 6 } },
          running ? h('button', { className: 'kvBtn', title: 'No more shots start; the one on the GPU finishes', onClick: () => abort.current?.abort() }, 'Stop') : null,
          embed ? null : h('a', { className: 'kvBtn', href: '/studio.html' }, 'Studio'),
          embed ? null : h('a', { className: 'kvBtn', href: '/' }, '⌂ Home')),
        h(Progress, { info, running, elapsed, log, learn, tab, setTab, focus }),
        h(Edges, { status: line }),
        DEFS.map((d) => h('div', { key: d[0], onClick: d[0] === 'Ingestion' ? undefined : () => { setFocus(d[0]); setTab('now'); } },
          h(Node, { d, stage, info: info[d[0]], running, intake: d[0] === 'Ingestion' ? null : image, lensName: library?.lenses.find((x) => x.id === lens)?.name, onOpen: () => { setOpen(true); setTimeout(() => document.getElementById('kvLensBay')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 750); } }))),
        h('div', { onClick: () => { setFocus('Render'); setTab('now'); }, onDragOver: (e) => e.preventDefault(), onDrop: (e) => { e.preventDefault(); const item = gallery.find((g) => g.file === e.dataTransfer.getData('text/plain')); if (item) reseed(item); } }, h(Node, { d: RENDER, stage, info: info.Render, big: true, running, intake: image, onOpen: () => setOpen(true) })),
        /^\/api\/diffusion\/view\//.test(info.Render?.frameUrl || '') ? (() => { const name = decodeURIComponent(info.Render.frameUrl.split('/').pop()); const done = savedName === name;
          return h('button', { onClick: () => keep(name), style: { position: 'absolute', left: RX + RS - 260, top: BY + RS - 110, zIndex: 9, cursor: 'pointer', border: 0, padding: '18px 34px', borderRadius: 14, fontSize: 30, fontWeight: 800, color: done ? '#06210f' : '#2a1a02', background: done ? '#34d399' : 'linear-gradient(100deg,#b8860b,#f6d77a 40%,#fff6cf 60%,#d4a017)', boxShadow: '0 8px 30px rgba(0,0,0,.5)' } }, done ? '✓ Saved' : '★ Save'); })() : null,
        h('div', { style: { position: 'absolute', left: 50, right: 60, bottom: 8, height: 66, display: 'flex', gap: 10, alignItems: 'center', overflowX: 'auto' } },
          h('div', { className: 'kvMono', style: { fontSize: 13, color: '#d9c8ff', whiteSpace: 'nowrap' } }, `SESSION GALLERY · ${gallery.length}`),
          gallery.map((g) => h('button', { key: g.file, className: 'kvThumb', title: `${g.prompt} (drag onto the gold node to continue it)`, onClick: () => setPicked(g), draggable: true, onDragStart: (e) => e.dataTransfer.setData('text/plain', g.file) },
            h('video', { src: `/api/diffusion/view/${g.file}#t=0.5`, muted: true, preload: 'metadata' }), g.score ? h('span', { className: 'kvMono' }, `${g.score}/10`) : null))),
        picked ? h('div', { className: 'kvVeil', onClick: () => setPicked(null) },
          h('div', { className: 'kvCard', onClick: (e) => e.stopPropagation() },
            h('video', { src: `/api/diffusion/view/${picked.file}`, controls: true, autoPlay: true, loop: true, style: { width: '100%', borderRadius: 12 } }),
            h('div', { className: 'kvMono', style: { fontSize: 15, color: '#d9c8ff' } }, `${picked.tier.toUpperCase()} · ${picked.engine} · ${picked.score ? `realness ${picked.score}/10` : 'not scored'} · ${picked.seconds} s`),
            h('div', null, picked.prompt),
            picked.note ? h('div', { style: { color: '#b9a8dd', fontSize: 14 } }, picked.note) : null)) : null,
        h('div', { style: { position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(5,2,12,.78)', backdropFilter: 'blur(6px)', transition: 'clip-path .7s cubic-bezier(.2,.8,.2,1), visibility .7s', clipPath: `circle(${open ? 2200 : 0}px at ${ix}px ${iy}px)`, pointerEvents: open ? 'auto' : 'none', visibility: open ? 'visible' : 'hidden' } },
          h('div', { style: { width: 2330, height: H - 50, boxSizing: 'border-box', borderRadius: 30, padding: 16, background: 'linear-gradient(100deg,#8a6410,#f6d77a 20%,#fff6cf 38%,#d4a017 56%,#8a6410 74%,#f9e08f)', boxShadow: '0 0 90px rgba(255,200,70,.4),0 30px 80px rgba(0,0,0,.7)' } },
            h('div', { onWheel: (e) => e.stopPropagation(), style: { height: '100%', boxSizing: 'border-box', overflowY: 'auto', borderRadius: 20, background: '#0d0618', padding: 40, display: 'flex', flexDirection: 'column', gap: 24 } },
              h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
                h('div', { style: { fontSize: 38, fontWeight: 800, color: '#f6d77a', letterSpacing: '.06em' } }, 'HIGHCLERE · NEW SHOT'),
                fromKizzy ? h('div', { className: 'kvMono', style: { fontSize: 18, color: '#2a1a02', background: '#f6d77a', borderRadius: 99, padding: '6px 16px' } }, `FROM ${fromKizzy.toUpperCase()}`) : null,
                h('button', { onClick: () => { setOpen(false); setFromKizzy(null); }, 'aria-label': 'Close', style: { cursor: 'pointer', fontSize: 52, color: '#d9c8ff', background: 'none', border: 0 } }, '×')),
              h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 360px', gap: 24 } },
                h('div', { style: { position: 'relative' } },
                  h('textarea', { ref: box, placeholder: 'Type, paste or speak the shot. Paste a picture too. Enter starts, Shift+Enter is a new line.', value: prompt, onPaste: paste, onChange: (e) => { setPrompt(e.target.value); setFromKizzy(null); front({ prompt: e.target.value }); }, onKeyDown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); start(); } }, style: { width: '100%', boxSizing: 'border-box', height: 280, minHeight: 280, resize: 'none', borderRadius: 16, border: '1px solid rgba(246,215,122,.4)', background: '#160b2a', color: '#fff', padding: 22, font: "26px/1.45 'Geist',system-ui,sans-serif" } }),
                  h('button', { onClick: talk, title: mic ? 'Finish' : 'Speak the prompt', style: { position: 'absolute', right: 18, bottom: 18, width: 84, height: 84, borderRadius: '50%', border: 0, cursor: 'pointer', fontSize: 38, color: mic ? '#fff' : '#2a1a02', background: mic ? '#e0453a' : 'linear-gradient(135deg,#f6d77a,#d4a017)', boxShadow: mic ? '0 0 0 10px rgba(224,69,58,.25)' : '0 6px 20px rgba(0,0,0,.5)' } }, mic ? '■' : '🎙'),
                  h('div', { className: 'kvMono', style: { position: 'absolute', left: 20, bottom: 14, fontSize: 16, color: '#8f7cb8' } }, `${prompt.length} characters`)),
                h('label', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', height: 280, borderRadius: 16, border: '2px dashed rgba(246,215,122,.6)', color: '#d9c8ff', cursor: 'pointer', fontSize: 22, textAlign: 'center', overflow: 'hidden', background: image ? `#000 url(${image}) center/cover` : 'transparent' } },
                  image ? h('span', { style: { background: 'rgba(0,0,0,.6)', padding: '6px 12px', borderRadius: 99, fontSize: 16 } }, 'Change picture') : 'Drop, paste or choose a reference picture (optional)',
                  h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', onChange: pick, style: { display: 'none' } }))),
              h('div', { style: { display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 28 } },
                h('div', null,
                  h('div', { className: 'kvSecTitle' }, 'REALISM PRESETS'),
                  h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 } },
                    ((typeof window !== 'undefined' && window.KV_LOOKS) || []).map((l) => h('button', { key: l.id, type: 'button', className: `kvLook${preset === l.id ? ' on' : ''}`, onClick: () => setPreset(preset === l.id ? '' : l.id), title: lookTip(l) }, h('b', null, l.name), h('span', null, l.note)))),
                  h('div', { id: 'kvLensBay', className: 'kvSecTitle', style: { marginTop: 26 } }, 'LENS BAY · 1st AC (Auto lets the Director choose by the shot)'),
                  h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 } },
                    h('button', { type: 'button', className: `kvLook${lens === '' ? ' on' : ''}`, onClick: () => setLens('') }, h('b', null, 'Auto'), h('span', null, 'Director decides and says why')),
                    (library?.lenses || []).map((l) => h('button', { key: l.id, type: 'button', className: `kvLook${lens === l.id ? ' on' : ''}`, onClick: () => setLens(l.id), title: `${l.words}\n\nBasis: ${l.confirmed}` }, h('b', null, l.name), h('span', null, `${l.note} · ${l.mm} mm ${l.stop}`)))),
                  h('div', { className: 'kvSecTitle', style: { marginTop: 26 } }, 'MANUAL (overrides the preset and lens)'),
                  h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 } },
                    Object.entries(MANUAL).map(([k, [label, options]]) => h('label', { key: k, className: 'kvField' }, label,
                      h('select', { value: manual[k] || '', onChange: (e) => setManual({ ...manual, [k]: e.target.value }) }, h('option', { value: '' }, 'Auto'), options.map((o) => h('option', { key: o, value: o }, o))))))),
                h('div', null,
                  h('div', { className: 'kvSecTitle' }, 'SHOT'),
                  h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 } },
                    h('label', { className: 'kvField' }, 'Length', h('select', { value: shot.seconds, onChange: (e) => setShot({ ...shot, seconds: Number(e.target.value) }) }, [5, 10, 15, 30, 60].map((n) => h('option', { key: n, value: n }, n === 60 ? '1 min' : `${n} s`)))),
                    h('label', { className: 'kvField' }, 'Shape', h('select', { value: shot.ratio, onChange: (e) => setShot({ ...shot, ratio: e.target.value }) }, ['16:9', '9:16', '1:1'].map((r) => h('option', { key: r, value: r }, r)))),
                    h('label', { className: 'kvField' }, 'Long clips', h('select', { value: shot.mode, onChange: (e) => setShot({ ...shot, mode: e.target.value }) }, h('option', { value: 'chain' }, 'Continue each shot'), h('option', { value: 'cut' }, 'Separate shots'))),
                    h('label', { className: 'kvField' }, 'Seed (-1 new)', h('input', { type: 'number', min: -1, value: shot.seed, onChange: (e) => setShot({ ...shot, seed: e.target.value === '' ? -1 : Number(e.target.value) }) }))),
                  h('div', { style: { color: '#b9a8dd', fontSize: 20, marginTop: 14, lineHeight: 1.4 } }, `${shot.seconds / 5} shot${shot.seconds > 5 ? 's' : ''} of 5 s each; the paid time grows with the length. Quality is fixed by Highclere (10 steps, upscaled to 1080p).`))),
              mount ? h('div', null,
                h('div', { className: 'kvSecTitle' }, `LENS MOUNT · ${mount.core.name.toUpperCase()}`),
                h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 } }, mount.lenses.map((l) => h('div', { key: l.id, className: 'kvLook', title: `${l.what}${l.needs ? `\nNeeds: ${l.needs}` : ''}`, style: { cursor: 'default', opacity: l.state === 'built' ? 1 : 0.6 } }, h('b', null, `${l.state === 'built' ? '●' : '○'} ${l.name}`), h('span', null, `${l.type} · ${l.state}`))))) : null,
              image ? h('label', { style: { color: '#d9c8ff', fontSize: 20, display: 'flex', gap: 10, alignItems: 'center' } },
                h('input', { type: 'checkbox', checked: consent, onChange: (e) => { setConsent(e.target.checked); front({ ok: e.target.checked }); } }), 'This picture is a synthetic character I made, or an adult who agreed to explicit use.') : null,
              h('div', { style: { color: '#b9a8dd', fontSize: 18 } }, 'Renders only on your own estate server: press Hi Bebe in the studio first.'),
              h('label', { style: { color: '#d9c8ff', fontSize: 20, display: 'flex', gap: 10, alignItems: 'center' } },
                h('input', { type: 'checkbox', checked: privateRun, onChange: (e) => setPrivateRun(e.target.checked) }), 'Private run: skip the Director, Jev, memory and scoring (your words still go to the NVIDIA safety gate)'),
              h('label', { style: { color: '#d9c8ff', fontSize: 20, display: 'flex', gap: 10, alignItems: 'center' } },
                h('input', { type: 'checkbox', checked: override, onChange: (e) => setOverride(e.target.checked) }), 'Render even if Jev says no'),
              h('button', { onClick: start, style: { cursor: 'pointer', border: 0, padding: 24, borderRadius: 16, fontWeight: 800, fontSize: 26, letterSpacing: '.14em', color: '#2a1a02', background: 'linear-gradient(100deg,#b8860b,#f6d77a 30%,#fff6cf 50%,#d4a017 75%,#b8860b)' } }, 'START DIFFUSION PIPELINE'))))));
  }
  ReactDOM.createRoot(document.getElementById('root')).render(h(App));
})();
