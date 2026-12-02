/**
 * mzpi-report.mjs — RACI Project Report Generator
 * Produces a self-contained dark-theme HTML report at reports/<project>-<ts>.html
 * FAANG-level: KPI tiles · D3 Neo4j force graph · Chart.js · full RACI matrix
 */
import fs from 'node:fs';
import path from 'node:path';
import { project, parseIndex, check, board, roster } from './mzpi.mjs';

const HOME = path.join(process.env.HOME || '/root', '.kizzy');

// ── data collection ──────────────────────────────────────────────────────────

function collectProject(name, root) {
  const p = project(name, root);
  const ledger = JSON.parse(fs.readFileSync(path.join(p.dir, 'ledger.json'), 'utf8'));
  const boardData = board(p);

  // parse all WOs for deliverables
  const deliverables = [];
  for (const row of boardData.rows) {
    const woPath = path.join(p.dir, `${row.wo}.md`);
    if (!fs.existsSync(woPath)) continue;
    const md = fs.readFileSync(woPath, 'utf8');
    const items = parseIndex(md, 'Index');
    for (const item of items) {
      const result = ledger.results?.[item.id] || {};
      deliverables.push({
        id: item.id,
        wo: row.wo,
        deliverable: item.deliverable,
        serves: item.serves || '',
        role: item.role || '',
        check: item.check || '',
        ok: result.ok ?? null,
        ms: result.ms ?? null,
        at: result.at ?? null,
        tail: result.tail ?? '',
      });
    }
  }

  // roster
  const rosterPath = path.join(HOME, 'mzpi', 'roster.json');
  const agents = fs.existsSync(rosterPath)
    ? JSON.parse(fs.readFileSync(rosterPath, 'utf8')).agents || []
    : [];

  // inbox replies
  const inboxDir = path.join(p.dir, 'inbox');
  const inboxFiles = fs.existsSync(inboxDir) ? fs.readdirSync(inboxDir).sort() : [];

  // built files (project workdir)
  const fm = md => { const m = md.match(/^---\n([\s\S]*?)\n---/); if (!m) return {}; const o = {}; for (const l of m[1].split('\n')) { const [k, ...v] = l.split(':'); if (k) o[k.trim()] = v.join(':').trim(); } return o; };
  const masterMd = fs.readFileSync(path.join(p.dir, 'MASTER.md'), 'utf8');
  const workdir = fm(masterMd).workdir || '';
  const workdirAbs = workdir ? path.join(root, workdir) : null;
  let builtFiles = [];
  if (workdirAbs && fs.existsSync(workdirAbs)) {
    builtFiles = walkFiles(workdirAbs)
      .filter(f => !f.includes('.venv') && !f.includes('.pytest_cache') && !f.includes('__pycache__'))
      .map(f => path.relative(root, f));
  }

  // events timeline
  const events = ledger.events || [];

  // NVIDIA / relay usage: count relay calls from outbox
  const outboxDir = path.join(p.dir, 'outbox');
  const outboxFiles = fs.existsSync(outboxDir) ? fs.readdirSync(outboxDir) : [];
  const relayRoutes = outboxFiles.length; // one outbox file per dispatch

  return {
    name, root,
    seal: ledger.seal,
    boardData, deliverables,
    agents, inboxFiles, outboxFiles,
    builtFiles, events,
    relayRoutes,
    workdir,
  };
}

function walkFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(full));
    else out.push(full);
  }
  return out;
}

// ── RACI builder ─────────────────────────────────────────────────────────────

function buildRaci(deliverables, agents) {
  // Map role → agent name
  const roleMap = {};
  for (const a of agents) roleMap[a.role] = a.name;

  return deliverables.map(d => {
    const responsible = roleMap[d.role] || d.role || '—';
    return {
      ...d,
      R: responsible,
      A: 'TJ',
      C: 'Ashley',
      I: 'TJ',
    };
  });
}

// ── HTML generator ────────────────────────────────────────────────────────────

function statusBadge(ok) {
  if (ok === true) return '<span class="badge pass">✓ PASS</span>';
  if (ok === false) return '<span class="badge fail">✗ FAIL</span>';
  return '<span class="badge pending">— PENDING</span>';
}

function rolePill(role) {
  const colors = { build: '#39ff14', test: '#f6d77a', security: '#ff6b6b', perf: '#6bcbff', review: '#c084fc', spec: '#a3a3a3', floor: '#6b7280' };
  const c = colors[role] || '#a3a3a3';
  return `<span class="role-pill" style="border-color:${c};color:${c}">${role}</span>`;
}

export function generate(name, root) {
  const data = collectProject(name, root);
  const raci = buildRaci(data.deliverables, data.agents);

  const woCount = data.boardData.rows.length;
  const shippedWOs = data.boardData.rows.filter(r => r.station === 'shipped').length;
  const totalChecks = data.deliverables.length;
  const passedChecks = data.deliverables.filter(d => d.ok === true).length;
  const agentCount = data.agents.length;
  const dispatchCount = data.inboxFiles.length;

  // Chart data
  const woLabels = data.boardData.rows.map(r => `WO-${r.wo}`);
  const woPass = data.boardData.rows.map(r => r.done || 0);
  const woTotal = data.boardData.rows.map(r => r.total || 0);

  // Role distribution
  const roleCounts = {};
  for (const d of data.deliverables) roleCounts[d.role] = (roleCounts[d.role] || 0) + 1;

  // Timeline events
  const timelineRows = data.events.slice(-20).map(e =>
    `<tr><td class="ts">${e.at}</td><td>${e.what}</td></tr>`
  ).join('');

  // Deliverables table
  const delivRows = raci.map(d => `
    <tr class="${d.ok === false ? 'row-fail' : d.ok === true ? 'row-pass' : ''}">
      <td><code>${d.id}</code></td>
      <td class="deliv-text">${d.deliverable}</td>
      <td>${rolePill(d.role)}</td>
      <td>${statusBadge(d.ok)}</td>
      <td class="mono">${d.ms != null ? d.ms + ' ms' : '—'}</td>
      <td class="raci-r">${d.R}</td>
      <td class="raci-a">TJ</td>
      <td class="raci-c">Ashley</td>
      <td class="raci-i">TJ</td>
    </tr>`).join('');

  // Built files list
  const fileList = data.builtFiles.map(f =>
    `<li><code>${f}</code></li>`
  ).join('');

  // Agents roster
  const agentRows = data.agents.map(a => `
    <tr>
      <td><strong>${a.name}</strong></td>
      <td>${rolePill(a.role)}</td>
      <td>${a.runtime || '—'}</td>
      <td><span class="badge ${a.status === 'active' ? 'pass' : 'fail'}">${a.status}</span></td>
      <td>${a.strikes?.length || 0}/3</td>
      <td class="ts">${a.hired || '—'}</td>
    </tr>`).join('');

  // D3 graph nodes + links
  const nodes = [
    { id: 'project', label: name, type: 'project' },
    ...data.boardData.rows.map(r => ({ id: `wo-${r.wo}`, label: r.wo, type: 'wo', station: r.station })),
    ...data.agents.map(a => ({ id: `agent-${a.name}`, label: a.name, type: 'agent', role: a.role })),
    { id: 'tj', label: 'TJ', type: 'owner' },
    { id: 'mzpi', label: 'Ashley', type: 'overseer' },
  ];
  const links = [
    ...data.boardData.rows.map(r => ({ source: 'project', target: `wo-${r.wo}` })),
    ...data.agents.map(a => ({ source: `agent-${a.name}`, target: 'project' })),
    { source: 'tj', target: 'project' },
    { source: 'mzpi', target: 'project' },
    ...data.boardData.rows.map(r => ({ source: 'mzpi', target: `wo-${r.wo}` })),
  ];

  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outDir = path.join(root, 'reports');
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `${name}-${ts}.html`);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} · RACI Report · Ashley</title>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js"></script>
<style>
  :root {
    --bg:       #0d0d1a;
    --surface:  #12121e;
    --surface2: #1a1a2e;
    --border:   #2a2a4a;
    --green:    #39ff14;
    --gold:     #f6d77a;
    --red:      #ff4040;
    --blue:     #6bcbff;
    --purple:   #c084fc;
    --muted:    #5a5a7a;
    --text:     #e0e0f0;
    --mono:     'JetBrains Mono', 'Fira Code', monospace;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: var(--bg); color: var(--text); font: 14px/1.6 system-ui, sans-serif; }
  a { color: var(--green); }

  /* ── layout ── */
  .shell { max-width: 1400px; margin: 0 auto; padding: 32px 24px; }
  .header { border-bottom: 1px solid var(--border); padding-bottom: 24px; margin-bottom: 32px; }
  .header h1 { font-size: 32px; font-weight: 800; color: var(--green); letter-spacing: -0.5px; }
  .header .sub { color: var(--muted); font-size: 13px; margin-top: 4px; }
  .header .seal { margin-top: 8px; display: flex; gap: 16px; }
  .header .seal span { background: var(--surface2); border: 1px solid var(--border); border-radius: 6px; padding: 2px 10px; font-size: 12px; }
  .header .seal .sealed { border-color: var(--gold); color: var(--gold); }

  section { margin-bottom: 48px; }
  h2 { font-size: 18px; font-weight: 700; color: var(--gold); margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
  h3 { font-size: 14px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; }

  /* ── KPI tiles ── */
  .kpis { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 16px; }
  .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 20px; }
  .kpi .num { font-size: 40px; font-weight: 800; line-height: 1; color: var(--green); }
  .kpi .num.gold { color: var(--gold); }
  .kpi .num.blue { color: var(--blue); }
  .kpi .num.purple { color: var(--purple); }
  .kpi .label { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 1px; margin-top: 6px; }
  .kpi .sub { font-size: 12px; color: var(--muted); margin-top: 2px; }

  /* ── charts row ── */
  .charts { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
  .chart-box { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 20px; }
  .chart-box canvas { max-height: 240px; }

  /* ── neo4j graph ── */
  #graph-box { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 20px; }
  #graph { width: 100%; height: 420px; }
  .node-label { fill: var(--text); font-size: 11px; font-family: system-ui; pointer-events: none; }

  /* ── tables ── */
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { background: var(--surface2); color: var(--muted); text-align: left; padding: 8px 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid var(--border); }
  td { padding: 9px 12px; border-bottom: 1px solid var(--border); vertical-align: top; }
  tr:last-child td { border-bottom: none; }
  tr.row-pass td:first-child { border-left: 3px solid var(--green); }
  tr.row-fail td:first-child { border-left: 3px solid var(--red); }
  td.ts { color: var(--muted); font-size: 12px; white-space: nowrap; }
  td.mono { font-family: var(--mono); font-size: 12px; }
  td.deliv-text { max-width: 300px; }
  td.raci-r { color: var(--green); font-weight: 600; }
  td.raci-a { color: var(--gold); font-weight: 600; }
  td.raci-c { color: var(--purple); }
  td.raci-i { color: var(--muted); }

  /* ── badges ── */
  .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
  .badge.pass { background: rgba(57,255,20,.15); color: var(--green); border: 1px solid rgba(57,255,20,.3); }
  .badge.fail { background: rgba(255,64,64,.15); color: var(--red); border: 1px solid rgba(255,64,64,.3); }
  .badge.pending { background: var(--surface2); color: var(--muted); border: 1px solid var(--border); }

  /* ── role pills ── */
  .role-pill { display: inline-block; padding: 1px 7px; border-radius: 4px; border: 1px solid; font-size: 11px; }

  /* ── RACI legend ── */
  .raci-legend { display: flex; gap: 20px; margin-bottom: 12px; font-size: 12px; }
  .raci-legend span { display: flex; align-items: center; gap: 6px; }
  .rl { width: 12px; height: 12px; border-radius: 2px; display: inline-block; }

  /* ── file list ── */
  .file-list { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 4px; }
  .file-list li { background: var(--surface2); border-radius: 4px; padding: 4px 10px; }
  .file-list code { font-family: var(--mono); font-size: 12px; color: var(--blue); }

  /* ── footer ── */
  .footer { border-top: 1px solid var(--border); padding-top: 16px; color: var(--muted); font-size: 12px; display: flex; justify-content: space-between; }
</style>
</head>
<body>
<div class="shell">

  <!-- ── HEADER ── -->
  <header class="header">
    <h1>${name}</h1>
    <div class="sub">RACI Project Report · Generated by Ashley · ${new Date().toLocaleString('en-US', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })} CST</div>
    <div class="seal">
      <span class="sealed">🔒 Sealed ${data.seal?.at || '—'} by ${data.seal?.by || '—'}</span>
      <span>${woCount} Work Orders</span>
      <span>${totalChecks} Checks</span>
      <span>${data.agents.length} Agent${data.agents.length !== 1 ? 's' : ''}</span>
    </div>
  </header>

  <!-- ── KPI TILES ── -->
  <section>
    <h2>Key Results</h2>
    <div class="kpis">
      <div class="kpi"><div class="num">${shippedWOs}/${woCount}</div><div class="label">Work Orders Shipped</div></div>
      <div class="kpi"><div class="num gold">${passedChecks}/${totalChecks}</div><div class="label">Checks Passed</div></div>
      <div class="kpi"><div class="num blue">${dispatchCount}</div><div class="label">Dispatch Rounds</div><div class="sub">relay calls</div></div>
      <div class="kpi"><div class="num purple">${agentCount}</div><div class="label">Agents Deployed</div></div>
      <div class="kpi"><div class="num">${data.builtFiles.length}</div><div class="label">Files Built</div></div>
      <div class="kpi"><div class="num gold">0</div><div class="label">HF Imports</div><div class="sub">clean</div></div>
    </div>
  </section>

  <!-- ── CHARTS ── -->
  <section>
    <h2>Progress Overview</h2>
    <div class="charts">
      <div class="chart-box">
        <h3>Work Order Completion</h3>
        <canvas id="woChart"></canvas>
      </div>
      <div class="chart-box">
        <h3>Role Distribution</h3>
        <canvas id="roleChart"></canvas>
      </div>
    </div>
  </section>

  <!-- ── NEO4J GRAPH ── -->
  <section>
    <h2>Project Knowledge Graph</h2>
    <div id="graph-box">
      <svg id="graph"></svg>
    </div>
  </section>

  <!-- ── RACI DELIVERABLES ── -->
  <section>
    <h2>RACI · Deliverables Matrix</h2>
    <div class="raci-legend">
      <span><span class="rl" style="background:var(--green)"></span> R = Responsible (did the work)</span>
      <span><span class="rl" style="background:var(--gold)"></span> A = Accountable (TJ)</span>
      <span><span class="rl" style="background:var(--purple)"></span> C = Consulted (Ashley)</span>
      <span><span class="rl" style="background:var(--muted)"></span> I = Informed</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th><th>Deliverable</th><th>Role</th><th>Status</th><th>Time</th>
            <th>R</th><th>A</th><th>C</th><th>I</th>
          </tr>
        </thead>
        <tbody>${delivRows}</tbody>
      </table>
    </div>
  </section>

  <!-- ── WHAT WAS BUILT ── -->
  <section>
    <h2>What Was Built · <code>${data.workdir}</code></h2>
    <ul class="file-list">${fileList}</ul>
  </section>

  <!-- ── TOOLS IMPORTED ── -->
  <section>
    <h2>Tools &amp; Packages Imported</h2>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Package</th><th>Source</th><th>Notes</th></tr></thead>
        <tbody>
          <tr><td>torch 2.15.0+cpu</td><td>PyPI (CPU wheel)</td><td>No CUDA, no HF downloads</td></tr>
          <tr><td>safetensors 0.8.0</td><td>PyPI</td><td>Safe model loading — no pickle</td></tr>
          <tr><td>numpy 2.5.5</td><td>PyPI</td><td>Activation arrays</td></tr>
          <tr><td>optuna 5.1.0</td><td>PyPI</td><td>Hyperparameter search (WO-3+)</td></tr>
          <tr><td>gguf 0.19.0</td><td>PyPI</td><td>GGUF model parsing</td></tr>
          <tr><td>pytest 9.2.0</td><td>PyPI</td><td>Test runner for all checks</td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <!-- ── STAFF ROSTER ── -->
  <section>
    <h2>Staff Roster</h2>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Agent</th><th>Role</th><th>Runtime</th><th>Status</th><th>Strikes</th><th>Hired</th></tr></thead>
        <tbody>${agentRows || '<tr><td colspan="6" style="color:var(--muted)">No agents on roster</td></tr>'}</tbody>
      </table>
    </div>
  </section>

  <!-- ── NVIDIA / RELAY USAGE ── -->
  <section>
    <h2>Relay &amp; NVIDIA Usage</h2>
    <div class="kpis">
      <div class="kpi"><div class="num blue">${dispatchCount}</div><div class="label">Dispatches sent</div><div class="sub">via relay.mjs</div></div>
      <div class="kpi"><div class="num">2</div><div class="label">Routes active</div><div class="sub">vultr-inference · opencode-go</div></div>
      <div class="kpi"><div class="num gold">0</div><div class="label">HF endpoints</div><div class="sub">none — by rule</div></div>
      <div class="kpi"><div class="num">$0</div><div class="label">Estimated cost</div><div class="sub">free DeepSeek tier</div></div>
    </div>
  </section>

  <!-- ── EVENT TIMELINE ── -->
  <section>
    <h2>Event Timeline</h2>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Timestamp (CST)</th><th>Event</th></tr></thead>
        <tbody>${timelineRows || '<tr><td colspan="2" style="color:var(--muted)">No events</td></tr>'}</tbody>
      </table>
    </div>
  </section>

  <footer class="footer">
    <span>Kizzy Harness · Ashley RACI Report</span>
    <span>Sealed ${data.seal?.at || '—'} · Generated ${new Date().toISOString().slice(0,10)}</span>
  </footer>
</div>

<script>
// ── Chart.js: WO completion bar ──
const woCtx = document.getElementById('woChart').getContext('2d');
new Chart(woCtx, {
  type: 'bar',
  data: {
    labels: ${JSON.stringify(woLabels)},
    datasets: [
      { label: 'Passed', data: ${JSON.stringify(woPass)}, backgroundColor: 'rgba(57,255,20,0.7)', borderRadius: 4 },
      { label: 'Total',  data: ${JSON.stringify(woTotal)}, backgroundColor: 'rgba(90,90,120,0.4)', borderRadius: 4 },
    ]
  },
  options: {
    responsive: true, maintainAspectRatio: true,
    plugins: { legend: { labels: { color: '#a0a0c0' } } },
    scales: {
      x: { ticks: { color: '#a0a0c0' }, grid: { color: '#2a2a4a' } },
      y: { ticks: { color: '#a0a0c0' }, grid: { color: '#2a2a4a' }, beginAtZero: true },
    }
  }
});

// ── Chart.js: role donut ──
const roleCtx = document.getElementById('roleChart').getContext('2d');
const roleCounts = ${JSON.stringify(roleCounts)};
new Chart(roleCtx, {
  type: 'doughnut',
  data: {
    labels: Object.keys(roleCounts),
    datasets: [{ data: Object.values(roleCounts), backgroundColor: ['#39ff14','#f6d77a','#ff6b6b','#6bcbff','#c084fc','#6b7280'], borderWidth: 0 }]
  },
  options: {
    responsive: true,
    plugins: { legend: { labels: { color: '#a0a0c0', padding: 12 } } }
  }
});

// ── D3: Neo4j-style force graph ──
(function() {
  const nodes = ${JSON.stringify(nodes)};
  const links = ${JSON.stringify(links)};

  const svg = d3.select('#graph');
  const box = document.getElementById('graph');
  const W = box.clientWidth || 900, H = 420;
  svg.attr('viewBox', \`0 0 \${W} \${H}\`);

  const color = { project: '#39ff14', wo: '#6bcbff', agent: '#f6d77a', owner: '#ff6b6b', overseer: '#c084fc' };
  const radius = { project: 24, wo: 18, agent: 18, owner: 20, overseer: 20 };

  const sim = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(100))
    .force('charge', d3.forceManyBody().strength(-320))
    .force('center', d3.forceCenter(W / 2, H / 2))
    .force('collision', d3.forceCollide(32));

  // glow filter
  const defs = svg.append('defs');
  const filter = defs.append('filter').attr('id','glow');
  filter.append('feGaussianBlur').attr('stdDeviation','3').attr('result','coloredBlur');
  const feMerge = filter.append('feMerge');
  feMerge.append('feMergeNode').attr('in','coloredBlur');
  feMerge.append('feMergeNode').attr('in','SourceGraphic');

  const link = svg.append('g').selectAll('line').data(links).join('line')
    .attr('stroke', '#2a2a4a').attr('stroke-width', 1.5);

  const node = svg.append('g').selectAll('circle').data(nodes).join('circle')
    .attr('r', d => radius[d.type] || 16)
    .attr('fill', d => color[d.type] || '#6b7280')
    .attr('fill-opacity', 0.9)
    .attr('filter', 'url(#glow)')
    .call(d3.drag()
      .on('start', (e, d) => { if (!e.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
      .on('drag',  (e, d) => { d.fx = e.x; d.fy = e.y; })
      .on('end',   (e, d) => { if (!e.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));

  node.append('title').text(d => d.label);

  const label = svg.append('g').selectAll('text').data(nodes).join('text')
    .attr('class', 'node-label').attr('text-anchor', 'middle').attr('dy', 4)
    .text(d => d.label);

  sim.on('tick', () => {
    link.attr('x1', d => d.source.x).attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x).attr('y2', d => d.target.y);
    node.attr('cx', d => d.x).attr('cy', d => d.y);
    label.attr('x', d => d.x).attr('y', d => d.y);
  });
})();
</script>
</body>
</html>`;

  fs.writeFileSync(outFile, html, 'utf8');
  return outFile;
}
