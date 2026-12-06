/* Kizzy Graph Conditioning (2026-11-30 CST).
   Reads web/kv-graph-conditioning.json + web/kv-master-index.json and formats them as typed
   query blocks for injection into the system prompts of mastergen, director, consensus, and thebar.
   Every pipeline node gets the same graph so models can query each other by item_no. */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..');

function readJson(root, rel) {
  try { return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')); } catch { return null; }
}

/* Returns the full GRAPH_CONDITIONING block to inject into any system prompt. */
export function graphConditioningBlock(root = ROOT) {
  const graph = readJson(root, 'web/kv-graph-conditioning.json');
  const index = readJson(root, 'web/kv-master-index.json');
  if (!graph && !index) return '';

  const lines = ['\nGRAPH_CONDITIONING — LOCKED (symbolic graph, item numbers, invariants; do not override):'];

  if (graph) {
    lines.push(`query ROUTING_POLICY {
  cardinality: "${graph.routing_policy?.cardinality || 'EXACTLY_ONE_OF_NINE'}"
  fallback_allowed: ${graph.routing_policy?.fallback_allowed ?? false}
  conditioning_mode: "${graph.conditioning_mode || 'SYMBOLIC_GRAPH_ONLY'}"
  natural_language_prompting: ${graph.natural_language_prompting ?? false}
}`);
  }

  if (index?.items) {
    const lenses = index.items.filter(i => i.category === 'LENS');
    const lanes  = index.items.filter(i => i.category === 'LANE');
    const invs   = index.items.filter(i => i.category === 'INVARIANT');

    lines.push(`query ITEM_CATALOG {
  lenses: [${lenses.map(l => `{ item_no: "${l.item_no}", name: "${l.name}", generation_type: "${l.generation_type}" }`).join(', ')}]
  lanes: [${lanes.map(l => `{ item_no: "${l.item_no}", lane_id: ${l.lane_id}, domain: "${l.id}" }`).join(', ')}]
  invariants: [${invs.map(i => `{ item_no: "${i.item_no}", id: "${i.id}", sd: 0 }`).join(', ')}]
}`);
  }

  if (graph?.graph_definition?.edges) {
    lines.push(`query GRAPH_EDGES {
  edges: [${graph.graph_definition.edges.map(e => `{ from: "${e.from}", rel: "${e.rel}", to: "${e.to}" }`).join(', ')}]
}`);
  }

  return lines.join('\n\n');
}

/* Item number lookup — given item_no returns the item record from kv-master-index.json. */
export function getItem(item_no, root = ROOT) {
  const index = readJson(root, 'web/kv-master-index.json');
  return index?.items?.find(i => i.item_no === item_no) || null;
}

/* All items for a category ('LENS' | 'LANE' | 'INVARIANT'). */
export function getItems(category, root = ROOT) {
  const index = readJson(root, 'web/kv-master-index.json');
  return (index?.items || []).filter(i => i.category === category);
}
