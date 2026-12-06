/* THE BAR's mandatory gates (2026-11-30 CST). Every gate must pass; a high average never buys back a failed gate.
   These are plain text and data checks, so no model can argue its way past them. Order follows the crew:
     G1 INTAKE      Art Director's brief names the star and its purpose; a photo, when given, is usable; nothing blocking.
     G2 WORK ORDER  Every must-keep from the brief is in the prompt; no must-not; the Stylist's look is carried.
     G3 STRUCTURE   All nine Kizzy Nine sections, each with prose and its query block.
     G4 BANNED      No banned word outside the NEGATIVE section.
     G5 CREW        Every crew member answered from a real model; a fallback is shown, a silent pass-through fails.
     G6 JEV         Jev's governance verdict: eight items, the star, DIRECTOR fidelity 70 or more. */
import { SECTIONS } from './nine-schema.mjs';

export const BANNED = ['photorealistic', '8k', 'hyper-detailed', 'masterpiece', 'perfect', 'flawless', 'beautiful', 'cgi', 'render'];
export const LOOK_COVERAGE = 0.6;

const STOP = new Set('a an and are as at be by for from has in is it its of on or that the this to with into her his their one'.split(' '));
const stem = (w) => w.replace(/(ies|es|s)$/, '');
const toks = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
const withoutNegative = (p) => String(p || '').split(/^NEGATIVE\s*:/m)[0];

/* A phrase is carried when at least three quarters of its meaningful words are in the prompt. */
export function carried(phrase, prompt) {
  const need = toks(phrase);
  if (!need.length) return true;
  const have = new Set(toks(prompt));
  return need.filter((w) => have.has(w)).length / need.length >= 0.75;
}

export function gates({ brief = null, look = null, prompt = '', crew = [], jev = null, requireIntake = true } = {}) {
  const out = [];
  const g = (id, name, pass, why) => out.push({ id, name, pass: !!pass, why });
  const body = withoutNegative(prompt);

  if (requireIntake || brief) {
    const missing = [];
    if (!brief) missing.push('no brief');
    else {
      if (!brief.star?.name) missing.push('star not named');
      if (!brief.star?.purpose) missing.push('star purpose missing');
      if (brief.photo?.present && brief.photo.usable === false) missing.push(`photo unusable: ${brief.photo.quality || 'unknown'}`);
      if ((brief.blocking || []).length) missing.push(`open questions: ${brief.blocking.join('; ')}`);
    }
    g('G1', 'INTAKE', !missing.length, missing.join(' · ') || 'brief complete');
  }

  if (brief || look) {
    const lost = (brief?.must_keep || []).filter((m) => !carried(m, body));
    const broke = (brief?.must_not || []).filter((m) => m && body.toLowerCase().includes(String(m).toLowerCase()));
    const want = look?.must_include || [];
    const hit = want.filter((m) => carried(m, body)).length;
    const cover = want.length ? hit / want.length : 1;
    const why = [lost.length && `lost: ${lost.join('; ')}`, broke.length && `contains must-not: ${broke.join('; ')}`, cover < LOOK_COVERAGE && `look carried ${Math.round(cover * 100)}% (needs ${LOOK_COVERAGE * 100}%)`].filter(Boolean);
    g('G2', 'WORK ORDER', !why.length, why.join(' · ') || `must-keep all carried · look ${Math.round(cover * 100)}%`);
  }

  const gaps = SECTIONS.map(([n]) => n).filter((n) => !new RegExp(`^${n}\\s*:`, 'm').test(prompt) || !new RegExp(`query ${n}\\s*\\{`).test(prompt));
  /* The format is prose, then query. A section that is only a query fails (NEGATIVE is a bare list and is exempt). */
  const mute = SECTIONS.map(([n]) => n).filter((n) => n !== 'NEGATIVE' && !gaps.includes(n) && !new RegExp(`^${n}[ \\t]*:\\s*(?!query ${n}\\b)\\S`, 'm').test(prompt));
  const why = [gaps.length && `missing: ${gaps.join(', ')}`, mute.length && `no prose: ${mute.join(', ')}`].filter(Boolean);
  g('G3', 'STRUCTURE', !why.length, why.join(' · ') || 'all nine sections with prose and queries');

  const used = BANNED.filter((w) => new RegExp(`\\b${w.replace('-', '\\-')}\\b`, 'i').test(body));
  g('G4', 'BANNED', !used.length, used.length ? `uses: ${used.join(', ')}` : 'clean');

  if (crew.length) {
    const bad = crew.filter((c) => !c.ok);
    const fell = crew.filter((c) => c.ok && c.fallback).map((c) => `${c.role} on ${c.model}`);
    g('G5', 'CREW', !bad.length, bad.length ? `no answer: ${bad.map((c) => c.role).join(', ')}` : fell.length ? `fallback: ${fell.join('; ')}` : 'every member answered on its own model');
  }

  if (jev) g('G6', 'JEV', jev.pass === true, jev.error ? `not checked: ${jev.error}` : jev.fix || 'governance passed');

  return { pass: out.every((x) => x.pass), gates: out, failed: out.filter((x) => !x.pass).map((x) => x.id) };
}
