/* The Art Director and the Stylist share one reference library (2026-11-30 CST). Both read the same retrieved set, cite
   refs by id, and the Director receives only what they cited. Sources stay on disk: lens recipes, the lens inventory,
   the lens context lake and the Highclere standard. Plain word-overlap ranking, no outside service. */
import fs from 'node:fs';
import path from 'node:path';

const STOP = new Set('a an and are as at be by for from has in is it its of on or that the this to was were with into over under very just no not'.split(' '));
const words = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ies|es|s)$/, ''));
const json = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

export function library(root) {
  const docs = [];
  const add = (id, kind, title, text) => { const body = String(text || '').replace(/\s+/g, ' ').trim(); if (body) docs.push({ id, kind, title, text: body, bag: new Set(words(`${title} ${body}`)) }); };

  const recipes = json(path.join(root, 'web', 'kv-lens-recipes.json'))?.recipes || {};
  for (const [id, r] of Object.entries(recipes)) add(`recipe:${id}`, 'recipe', `${id} recipe`, Object.entries(r).map(([k, v]) => `${k}: ${v}`).join('; '));

  for (const l of json(path.join(root, 'web', 'kv-lens-inventory.json'))?.lenses || []) {
    add(`lens:${l.id}`, 'lens', l.name, [l.use_when, `not for: ${l.do_not_use_when}`, l.character, l.skin_rendering, l.bokeh_character, l.grade_match, l.light_match, (l.prompt_words || []).join('; ')].filter(Boolean).join(' · '));
  }

  const lakeDir = path.join(root, 'docs', 'training', 'lake');
  for (const e of json(path.join(lakeDir, 'lake-index.json'))?.entries || []) {
    const d = json(path.join(lakeDir, e.file));
    if (d) add(`lake:${d.lens_id}`, 'lake', d.lake_key, [d.context_summary, d.light_match, d.grade_match, d.dp_voice?.philosophy].filter(Boolean).join(' · '));
  }

  try {
    const std = fs.readFileSync(path.join(root, 'beryl-vanity', 'director', 'STANDARD.md'), 'utf8');
    std.split(/\n(?=#+ )/).forEach((part, i) => { const title = part.match(/^#+\s*(.+)/)?.[1] || `standard ${i + 1}`; add(`standard:${i + 1}`, 'standard', title, part.replace(/^#+.*\n/, '')); });
  } catch {}

  function search(query, k = 6) {
    const q = words(query);
    if (!q.length) return [];
    return docs.map((d) => ({ d, s: q.reduce((n, w) => n + (d.bag.has(w) ? 1 : 0), 0) / Math.sqrt(d.bag.size || 1) }))
      .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, k)
      .map(({ d }) => ({ id: d.id, kind: d.kind, title: d.title, text: d.text.slice(0, 700) }));
  }
  const get = (id) => docs.find((d) => d.id === id) || null;
  return { size: docs.length, search, get };
}

export const refsText = (refs) => refs.map((r) => `[${r.id}] ${r.title}: ${r.text}`).join('\n');
