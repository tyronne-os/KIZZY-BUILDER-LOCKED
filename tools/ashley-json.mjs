#!/usr/bin/env node
/* ashley-json.mjs — Ashley checks as JSON for the On-Site board (2026-12-01 21:50 CST)
   node tools/ashley-json.mjs check <project> [wo]   runs checks, prints {items, blocked}
   node tools/ashley-json.mjs status <project>...    last saved results from each ledger, runs nothing */
import fs from 'node:fs';
import path from 'node:path';
import { project, check, tampered, stateOf, LINE } from './mzpi.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const row = (name, r, title) => ({ project: name, id: r.id, wo: r.wo, pass: !!r.ok, time: `${(r.ms / 1000).toFixed(1)}s`, at: r.at, err: r.ok ? '' : (r.tail || '').trim().split('\n').slice(-4).join('\n') });

function status(name) {
  const p = project(name);
  const l = JSON.parse(fs.existsSync(p.ledgerFile) ? fs.readFileSync(p.ledgerFile, 'utf8') : '{"results":{}}');
  const bad = tampered(p);
  return { project: name, line: LINE, state: stateOf(p).map((r) => ({ wo: r.wo, station: r.station, reviews: r.reviews, closed: r.closed, ready: r.ready })), blocked: bad.length ? (bad[0] === 'not sealed' ? 'Not sealed by TJ' : `Scripture changed after the seal: ${bad.join(', ')}. TJ must reseal.`) : '',
    items: Object.values(l.results || {}).map((r) => row(name, r)) };
}

try {
  if (cmd === 'check') {
    const [name, wo] = rest;
    const p = project(name);
    let items = [], blocked = '';
    try { items = check(p, { only: wo ? Number(wo) : undefined }).map((r) => row(name, r)); }
    catch (e) { blocked = e.message; }
    console.log(JSON.stringify({ project: name, blocked, items }));
  } else if (cmd === 'status') {
    console.log(JSON.stringify(rest.map(status)));
  } else {
    console.error('use: check <project> [wo] | status <project>...'); process.exit(1);
  }
} catch (e) { console.log(JSON.stringify({ blocked: e.message, items: [] })); }
