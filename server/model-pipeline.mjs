/* model-pipeline.mjs — Shelf staff orientation & training pipeline (2026-12-01 CST)
   The shelf is the trainer. The moment a model is placed, a process starts.

   STAGES (in order):
     placed          → model on shelf, orientation not yet started
     orientation     → day-1 brief; fine-tune build test fires
     vaccination     → virus scan (seen + unseen); quarantine if dirty
     background_check→ identity + policy verification
     deployed        → branch: department | task_learning | powered_up

   DEPARTMENTS:
     highclere       → Kizzy Highclere custom models
     digital_human   → Custom digital-human models
     wealth          → Wealth-driven modeling (trading, sports)
     market          → Market penetration
*/

import fs from 'node:fs';
import path from 'node:path';

const DATA = path.resolve('data/model-library.json');

function load() {
  if (!fs.existsSync(DATA)) return { slots: {}, updated: null };
  try { return JSON.parse(fs.readFileSync(DATA, 'utf8')); }
  catch { return { slots: {}, updated: null }; }
}

function save(db) {
  db.updated = new Date().toISOString();
  fs.writeFileSync(DATA, JSON.stringify(db, null, 2));
}

/* Stage order for advancement */
const STAGES = ['placed', 'orientation', 'vaccination', 'background_check', 'deployed'];

export const DEPARTMENTS = {
  /* External — leave the building */
  highclere:    { label: 'Kizzy Highclere', desc: 'Custom Highclere models',          color: '#f6d77a', internal: false },
  digital_human:{ label: 'Digital Human',   desc: 'Custom digital-human models',      color: '#ff6eb4', internal: false },
  wealth:       { label: 'Wealth',          desc: 'Trading & sports modeling',        color: '#39ff14', internal: false },
  market:       { label: 'Market',          desc: 'Market penetration',               color: '#5ec9ff', internal: false },
  /* Internal — stay in the building */
  engineering:  { label: 'Engineering',     desc: 'Internal engineering team',        color: '#a78bfa', internal: true },
  security:     { label: 'Security',        desc: 'Internal security & audit',        color: '#ff4040', internal: true },
  lulu:         { label: 'LULU',            desc: 'Dark site — companion staff',      color: '#ff6eb4', internal: true, dark_site: true, human_loop: true },
};

/* Boot pipeline on a slot — called by assign() after placement.
   Adds pipeline fields without overwriting existing ones. */
export function initPipeline(slot, db) {
  const s = db.slots[slot];
  if (!s) return;
  if (s.pipeline) return; // already initialized
  s.pipeline = {
    stage: 'placed',
    started_at: new Date().toISOString(),
    orientation: null,
    vaccination: null,
    background_check: null,
    deployment: null,
    log: [{ ts: new Date().toISOString(), event: 'placed', note: 'Staff member placed on shelf.' }],
  };
}

/* Advance a slot to the next pipeline stage.
   Returns the new stage or null if already deployed. */
export function advanceStage(slot, { note, result } = {}) {
  slot = String(slot);
  const db = load();
  const s = db.slots[slot];
  if (!s || !s.pipeline) return null;

  const idx = STAGES.indexOf(s.pipeline.stage);
  if (idx < 0 || idx >= STAGES.length - 1) return s.pipeline.stage;

  const nextStage = STAGES[idx + 1];
  const ts = new Date().toISOString();

  // Record completion of current stage
  s.pipeline[s.pipeline.stage] = { completed_at: ts, result: result || 'pass', note: note || '' };
  s.pipeline.stage = nextStage;
  s.pipeline.log.push({ ts, event: `advanced_to_${nextStage}`, note: note || '' });

  // Auto-fire stage hooks
  if (nextStage === 'orientation') {
    s.pipeline.orientation = { started_at: ts, fine_tune_job: null, status: 'in_progress' };
    s.pipeline.log.push({ ts, event: 'orientation_started', note: 'Day-1 brief. Fine-tune build test queued.' });
  }
  if (nextStage === 'vaccination') {
    s.pipeline.vaccination = { started_at: ts, scan_seen: null, scan_unseen: null, status: 'in_progress' };
    s.pipeline.log.push({ ts, event: 'vaccination_started', note: 'Virus scan initiated (seen + unseen).' });
  }
  if (nextStage === 'background_check') {
    s.pipeline.background_check = { started_at: ts, status: 'in_progress' };
    s.pipeline.log.push({ ts, event: 'background_check_started', note: 'Identity and policy verification.' });
  }

  save(db);
  return nextStage;
}

/* Complete the orientation stage — attach fine-tune job result */
export function completeOrientation(slot, { fine_tune_job, result = 'pass', note = '' } = {}) {
  slot = String(slot);
  const db = load();
  const s = db.slots[slot];
  if (!s?.pipeline || s.pipeline.stage !== 'orientation') return null;
  const ts = new Date().toISOString();
  s.pipeline.orientation = { started_at: s.pipeline.orientation?.started_at || ts, completed_at: ts, fine_tune_job, result, note };
  s.pipeline.log.push({ ts, event: 'orientation_complete', note: `Fine-tune job: ${fine_tune_job || 'n/a'}. Result: ${result}.` });
  save(db);
  return advanceStage(slot, { note: 'Orientation passed.', result });
}

/* Complete the vaccination stage */
export function completeVaccination(slot, { scan_seen, scan_unseen, result = 'clean', note = '' } = {}) {
  slot = String(slot);
  const db = load();
  const s = db.slots[slot];
  if (!s?.pipeline || s.pipeline.stage !== 'vaccination') return null;
  const ts = new Date().toISOString();
  s.pipeline.vaccination = { ...s.pipeline.vaccination, completed_at: ts, scan_seen: scan_seen || 'pass', scan_unseen: scan_unseen || 'pass', result, note };
  s.pipeline.log.push({ ts, event: 'vaccination_complete', note: `Scan: ${result}. ${note}` });
  save(db);
  if (result === 'quarantine') {
    // Don't advance — flag and hold
    s.pipeline.stage = 'quarantine';
    const db2 = load(); db2.slots[slot] = s; save(db2);
    return 'quarantine';
  }
  return advanceStage(slot, { note: 'Vaccination clean.', result });
}

/* Complete background check and route to deployment branch */
export function deploy(slot, { branch, department, task, note = '' } = {}) {
  slot = String(slot);
  const db = load();
  const s = db.slots[slot];
  if (!s?.pipeline) return null;
  const ts = new Date().toISOString();

  // Complete background check if still there
  if (s.pipeline.stage === 'background_check') {
    s.pipeline.background_check = { ...s.pipeline.background_check, completed_at: ts, result: 'pass' };
    s.pipeline.stage = 'deployed';
  }

  // branch: 'department' | 'task_learning' | 'powered_up'
  const deptMeta = department ? DEPARTMENTS[department] : null;
  const dark_site = deptMeta?.dark_site || false;
  const human_loop = deptMeta?.human_loop || false;
  s.pipeline.deployment = { branch: branch || 'powered_up', department: department || null, task: task || null, powered_at: ts, note, dark_site, human_loop };
  s.pipeline.log.push({ ts, event: 'deployed', note: `Branch: ${branch}. Dept: ${department || '-'}. Task: ${task || '-'}.` });

  if (branch === 'powered_up' || !branch) {
    s.pipeline.log.push({ ts, event: 'powered_up', note: 'Staff member wired to power source. Fully operational.' });
  }

  save(db);
  return s.pipeline;
}

/* Get pipeline status for one slot */
export function getPipeline(slot) {
  slot = String(slot);
  const db = load();
  const s = db.slots[slot];
  return s?.pipeline || null;
}

/* Get pipeline summary for all occupied slots */
export function getPipelineAll() {
  const db = load();
  return Object.entries(db.slots)
    .filter(([, s]) => s && s.model)
    .map(([slot, s]) => ({ slot, model: s.model, provider: s.provider, pipeline: s.pipeline || { stage: 'placed' } }));
}

/* Initialize pipeline on all existing slots that don't have one yet */
export function bootstrapExisting() {
  const db = load();
  let changed = 0;
  for (const [, s] of Object.entries(db.slots)) {
    if (s && s.model && !s.pipeline) {
      s.pipeline = {
        stage: 'placed',
        started_at: s.placed || new Date().toISOString(),
        log: [{ ts: s.placed || new Date().toISOString(), event: 'placed', note: 'Existing staff member. Pipeline initialized.' }],
      };
      changed++;
    }
  }
  if (changed) save(db);
  return changed;
}
