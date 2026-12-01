/* Kizzy Flow Canvas — React Flow 11 node graph (2026-12-01)
   Lazy-loaded from index.html when the Flow tab is first clicked.
   Pattern: same as krewe.js — React.createElement, no JSX, no bundler.

   DEEPSEEK HANDOFF: Complete the following:
   1. Add mini sparkline history to each node (last 10 data points array)
   2. Animate edges when their source node is "active" (request in flight)
   3. Add click handler: clicking a node opens a detail panel overlay
   4. Add a "Baton" node that reads /api/baton and shows the next build target
   5. Tune node positions for a visually balanced layout
   Prompt: "dark theme, gold accent #f6d77a, green #39ff14, no build tools, React.createElement only"
*/
(function() {
  'use strict';
  if (!window.ReactFlow || !document.getElementById('kizzy-flow-root')) return;
  const { ReactFlowProvider, ReactFlow, Background, Controls, MiniMap, useNodesState, useEdgesState } = window.ReactFlow;
  const { createElement: h, useState, useEffect, useCallback } = React;

  /* ── CSS injection ── */
  if (!document.getElementById('kf-css')) {
    const link = document.createElement('link');
    link.id = 'kf-css'; link.rel = 'stylesheet'; link.href = '/flow.css';
    document.head.appendChild(link);
  }

  /* ── Node template ── */
  function KizzyNode({ data }) {
    const sirenClass = data.ready ? 'on' : data.up ? 'warn' : data.error ? 'fault' : 'off';
    const nodeClass = `kf-node${data.ready ? ' active' : data.up ? ' warn' : data.error ? ' fault' : ''}`;
    return h('div', { className: nodeClass },
      h('div', { className: 'kf-node-head' },
        h('span', { className: `kf-siren ${sirenClass}` }),
        h('span', { className: 'kf-title' }, data.label),
        data.badge ? h('span', { className: `kf-badge ${data.badgeClass || ''}` }, data.badge) : null,
      ),
      (data.stats || []).map((s, i) =>
        h('div', { className: 'kf-stat', key: i },
          h('span', null, s.label),
          h('span', { className: 'kf-stat-val' }, s.value),
        )
      ),
      data.action ? h('button', { className: 'kf-action', onClick: data.onAction }, data.action) : null,
    );
  }

  const nodeTypes = { kizzy: KizzyNode };

  /* ── Initial node positions (DeepSeek: tune these for balance) ── */
  const INIT_NODES = [
    { id: 'kizzy',     type: 'kizzy', position: { x: 320, y: 200 }, data: { label: 'Kizzy',      badge: 'Orch',   badgeClass: 'orch',   stats: [{ label: 'relay', value: '—' }, { label: 'model', value: '—' }], ready: false } },
    { id: 'nvidia',    type: 'kizzy', position: { x: 540, y: 100 }, data: { label: 'NVIDIA NIM',  badge: 'NIM',    badgeClass: 'nvidia', stats: [{ label: 'active', value: '—' }], ready: false } },
    { id: 'loft',      type: 'kizzy', position: { x: 540, y: 280 }, data: { label: 'Loft GPU',    badge: 'A16',    badgeClass: 'gpu',    stats: [{ label: 'status', value: 'off' }, { label: 'spent', value: '$0.00' }], ready: false } },
    { id: 'highclere', type: 'kizzy', position: { x: 540, y: 420 }, data: { label: 'Highclere',   badge: 'A100',   badgeClass: 'gpu',    stats: [{ label: 'status', value: 'off' }, { label: 'spent', value: '$0.00' }], ready: false } },
    { id: 'diffusion', type: 'kizzy', position: { x: 760, y: 340 }, data: { label: 'Diffusion',   badge: 'ComfyUI',badgeClass: 'diff',   stats: [{ label: 'queue', value: '0' }], ready: false } },
    { id: 'jekyll',    type: 'kizzy', position: { x: 760, y: 100 }, data: { label: 'Jekyll Chat', badge: 'Chat',   badgeClass: 'nvidia', stats: [{ label: 'model', value: '—' }], ready: true  } },
    { id: 'shelf',     type: 'kizzy', position: { x:  80, y: 100 }, data: { label: 'The Shelf',   badge: 'Staff',  badgeClass: 'shelf',  stats: [{ label: 'on duty', value: '—' }, { label: 'training hrs', value: '—' }], ready: false, action: 'Open Shelf', onAction: () => window.open('/shelf.html','_blank') } },
    { id: 'krewe',     type: 'kizzy', position: { x:  80, y: 300 }, data: { label: 'Krewe',       badge: 'Ops',    badgeClass: 'shelf',  stats: [{ label: 'containers', value: '—' }, { label: 'mission', value: 'idle' }], ready: false } },
  ];

  const INIT_EDGES = [
    { id: 'e-kizzy-nvidia',    source: 'kizzy',     target: 'nvidia',    className: 'nvidia',   animated: false, label: 'inference' },
    { id: 'e-kizzy-loft',      source: 'kizzy',     target: 'loft',      className: 'gpu',      animated: false, label: 'render' },
    { id: 'e-kizzy-highclere', source: 'kizzy',     target: 'highclere', className: 'gpu',      animated: false, label: 'render' },
    { id: 'e-jekyll-nvidia',   source: 'jekyll',    target: 'nvidia',    className: 'nvidia',   animated: true,  label: 'chat' },
    { id: 'e-loft-diffusion',  source: 'loft',      target: 'diffusion', className: 'diffusion',animated: false },
    { id: 'e-high-diffusion',  source: 'highclere', target: 'diffusion', className: 'diffusion',animated: false },
    { id: 'e-shelf-kizzy',     source: 'shelf',     target: 'kizzy',     className: 'shelf',    animated: false, label: 'models' },
    { id: 'e-krewe-kizzy',     source: 'krewe',     target: 'kizzy',     className: 'shelf',    animated: false, label: 'status' },
  ];

  /* ── Live data poll ── */
  async function fetchLive() {
    const results = {};
    await Promise.allSettled([
      fetch('/api/krewe').then(r=>r.json()).then(d => { results.krewe = d; }),
      fetch('/api/loft-gpu').then(r=>r.json()).then(d => { results.loft = d; }),
      fetch('/api/highclere-gpu').then(r=>r.json()).then(d => { results.highclere = d; }),
      fetch('/api/library').then(r=>r.json()).then(d => { results.library = d; }),
    ]);
    return results;
  }

  function applyLiveData(nodes, live) {
    return nodes.map(n => {
      const d = { ...n.data };
      if (n.id === 'krewe' && live.krewe) {
        const containers = live.krewe.deployments?.length || 0;
        const mission = live.krewe.mission?.running ? live.krewe.mission.name || 'running' : 'idle';
        d.stats = [{ label: 'containers', value: String(containers) }, { label: 'mission', value: mission }];
        d.ready = containers > 0;
        d.up = live.krewe.mission?.running;
      }
      if (n.id === 'loft' && live.loft) {
        const s = live.loft;
        d.stats = [{ label: 'status', value: s.ready ? 'ready' : s.up ? 'starting' : 'off' }, { label: 'spent', value: `$${(s.spentUsd||0).toFixed(2)}` }];
        d.ready = !!s.ready; d.up = !!s.up && !s.ready; d.error = !!s.error;
      }
      if (n.id === 'highclere' && live.highclere) {
        const s = live.highclere;
        d.stats = [{ label: 'status', value: s.ready ? 'ready' : s.up ? 'starting' : 'off' }, { label: 'spent', value: `$${(s.spentUsd||0).toFixed(2)}` }];
        d.ready = !!s.ready; d.up = !!s.up && !s.ready; d.error = !!s.error;
      }
      if (n.id === 'shelf' && live.library) {
        const occupied = Array.isArray(live.library) ? live.library.filter(s=>!s.empty).length : 0;
        const totalHrs = Array.isArray(live.library) ? Math.floor(live.library.filter(s=>!s.empty).reduce((a,m)=>a+(m.training_minutes||0),0)/60) : 0;
        d.stats = [{ label: 'on duty', value: String(occupied) }, { label: 'training hrs', value: String(totalHrs) }];
        d.ready = occupied > 0;
      }
      if (n.id === 'jekyll') {
        const model = window.jkNvidiaModel || '—';
        d.stats = [{ label: 'model', value: model.split('/').pop() }];
        d.ready = true;
      }
      if (n.id === 'kizzy') {
        d.ready = true;
        d.stats = [{ label: 'relay', value: window.kizzyRelayActive ? 'active' : 'standby' }, { label: 'version', value: 'v1.0.123' }];
      }
      return { ...n, data: d };
    });
  }

  /* ── App component ── */
  function FlowApp() {
    const [nodes, setNodes, onNodesChange] = useNodesState(INIT_NODES);
    const [edges, setEdges, onEdgesChange] = useEdgesState(INIT_EDGES);

    useEffect(() => {
      let alive = true;
      async function poll() {
        if (!alive) return;
        try {
          const live = await fetchLive();
          setNodes(prev => applyLiveData(prev, live));
        } catch {}
        if (alive) setTimeout(poll, 8000);
      }
      poll();
      return () => { alive = false; };
    }, []);

    return h(ReactFlow, {
      nodes, edges, onNodesChange, onEdgesChange,
      nodeTypes,
      fitView: true,
      fitViewOptions: { padding: 0.2 },
      minZoom: 0.3,
      maxZoom: 2.5,
      style: { width: '100%', height: '100%' },
    },
      h(Background, { variant: 'dots', gap: 20, size: 1, color: '#1c1c2a' }),
      h(Controls, { showInteractive: false }),
      h(MiniMap, { nodeColor: n => n.data.ready ? '#39ff14' : n.data.up ? '#f59e0b' : '#1a1a2a', maskColor: 'rgba(0,0,0,0.6)' }),
    );
  }

  /* ── Mount ── */
  const root = document.getElementById('kizzy-flow-root');
  if (root && !root._kfMounted) {
    root._kfMounted = true;
    ReactDOM.render(
      h(ReactFlowProvider, null, h(FlowApp)),
      root
    );
  }
})();
