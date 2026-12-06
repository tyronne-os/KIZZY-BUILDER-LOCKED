/* Model Library — 100-slot staff registry (2026-11-30 CST).
   The shelf is the training: the moment a staff member is assigned a slot, their profile begins.
   Each slot tracks provider, persona, training hours, use count, and last conversation. */
import fs from 'node:fs';
import path from 'node:path';
import { initPipeline } from './model-pipeline.mjs';

const DATA = path.resolve('data/model-library.json');

const PROVIDERS = {
  nvidia: { label: 'NVIDIA', color: '#76b900' },
  ollama: { label: 'Local', color: '#3b82f6' },
  openrouter: { label: 'OpenRouter', color: '#8b5cf6' },
  vultr: { label: 'Vultr', color: '#009bde' },
};

function load() {
  if (!fs.existsSync(DATA)) return { slots: {}, updated: null };
  try { return JSON.parse(fs.readFileSync(DATA, 'utf8')); }
  catch { return { slots: {}, updated: null }; }
}

function save(db) {
  fs.mkdirSync(path.dirname(DATA), { recursive: true });
  db.updated = new Date().toISOString();
  fs.writeFileSync(DATA, JSON.stringify(db, null, 2));
}

/* Return all 100 slots; unoccupied slots are null. */
export function getShelf() {
  const db = load();
  const shelf = [];
  for (let i = 1; i <= 1000; i++) {
    const s = db.slots[i] || null;
    shelf.push(s ? { slot: i, ...s, provider_meta: PROVIDERS[s.provider] || { label: s.provider, color: '#888' } } : { slot: i, empty: true });
  }
  return shelf;
}

/* Assign a model to a slot (1–100). Existing data is preserved (training continues). */
export function assign(slot, { model, provider, persona, notes } = {}) {
  slot = parseInt(slot);
  if (slot < 1 || slot > 100) throw new Error('slot must be 1–100');
  const db = load();
  const existing = db.slots[slot] || {};
  db.slots[slot] = {
    model,
    provider: provider || 'nvidia',
    persona: persona || model.split('/').pop().replace(/[-_]/g, ' '),
    notes: notes || '',
    placed: existing.placed || new Date().toISOString(),
    training_minutes: existing.training_minutes || 0,
    use_count: existing.use_count || 0,
    last_used: existing.last_used || null,
    pipeline: existing.pipeline || null,
  };
  if (!db.slots[slot].pipeline) initPipeline(slot, db);
  save(db);
  return db.slots[slot];
}

/* Remove a model from a slot (slot goes empty; training profile is lost). */
export function remove(slot) {
  slot = parseInt(slot);
  const db = load();
  const had = db.slots[slot];
  delete db.slots[slot];
  save(db);
  return had || null;
}

/* Log a conversation turn — increments use_count, accrues training_minutes. */
export function logUse(slot, durationMs = 0) {
  slot = parseInt(slot);
  const db = load();
  if (!db.slots[slot]) return;
  db.slots[slot].use_count = (db.slots[slot].use_count || 0) + 1;
  db.slots[slot].training_minutes = (db.slots[slot].training_minutes || 0) + durationMs / 60000;
  db.slots[slot].last_used = new Date().toISOString();
  save(db);
}

export { PROVIDERS };
