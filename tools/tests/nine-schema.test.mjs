/* The format contract (server/nine-schema.mjs). Every other module reads this file, so these checks are the ones that
   stop the writer, the linter, the generator UI and Jev from drifting apart. Written 2026-11-29 CST. */
import { NINE, SECTIONS, MEDIA, STAR_KINDS, requiredFor, needsOf, validateFields, UI, GUIDE, fieldSpec } from '../../server/nine-schema.mjs';
import { lintPrompt, NINE as LINT_NINE, parsePrompt } from '../bar-lint.mjs';

let failed = 0;
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) failed++; };

check('nine sections, in the order the format promises', NINE.length === 9 && SECTIONS.map(([n]) => n).join(',') === 'PRIMA_DONNA,WHO,SETTING,REASON,FACTS,PHYSICS,DIRECTOR,OUTPUT,NEGATIVE');
check('the linter reads the same nine sections', LINT_NINE.join(',') === SECTIONS.map(([n]) => n).join(','));
check('every field has a type and a help line', NINE.every((s) => s.fields.length > 0 && s.fields.every((f) => f.type && f.help && f.need)));

check('a still must place the star with a frame box', requiredFor('still').includes('PHYSICS.frame_box') && !requiredFor('still').includes('PHYSICS.from'));
check('anything that moves must say from, to and path', ['motion', '3d_turntable', '4d'].every((m) => ['PHYSICS.from', 'PHYSICS.to', 'PHYSICS.path'].every((k) => requiredFor(m).includes(k))) && !requiredFor('motion').includes('PHYSICS.frame_box'));
check('the star, its kind and the purpose are always required', ['PRIMA_DONNA.star', 'PRIMA_DONNA.kind', 'PRIMA_DONNA.purpose'].every((k) => requiredFor('still').includes(k)));
check('the answer key holds lens, stop, light and method', ['DIRECTOR.lens', 'DIRECTOR.focal_mm', 'DIRECTOR.t_stop', 'DIRECTOR.key', 'DIRECTOR.fill_ratio', 'DIRECTOR.grade', 'DIRECTOR.method', 'DIRECTOR.why'].every((k) => requiredFor('still').includes(k)));
check('the medium field is always required', requiredFor('still').includes('OUTPUT.medium') && requiredFor('motion').includes('OUTPUT.medium'));

/* Validation: every rule the pipeline depends on. */
const ok = {
  PRIMA_DONNA: { star: 'the welder', kind: 'person', purpose: 'pride' },
  DIRECTOR: { lens: 'Cooke S4', focal_mm: '75', t_stop: '2.0', key: 'door 45', fill_ratio: '3:1', grade: 'print', method: 'still', why: 'close-up' },
  PHYSICS: { frame_box: '0.2,0.1,0.8,0.9' },
  OUTPUT: { medium: 'still' },
};
check('a valid still has no problems', validateFields(ok, { medium: 'still' }).length === 0);
check('a missing required field is hard', validateFields({ ...ok, DIRECTOR: { ...ok.DIRECTOR, lens: '' } }, { medium: 'still' }).some((v) => v.path === 'DIRECTOR.lens' && v.level === 'hard'));
check('a kind outside the four is refused', validateFields({ ...ok, PRIMA_DONNA: { ...ok.PRIMA_DONNA, kind: 'vibe' } }, { medium: 'still' }).some((v) => v.path === 'PRIMA_DONNA.kind'));
check('a medium outside the four is refused', validateFields({ ...ok, OUTPUT: { medium: 'video' } }, { medium: 'still' }).some((v) => v.path === 'OUTPUT.medium'));
check('a box that is not four fractions is hard', validateFields({ ...ok, PHYSICS: { frame_box: 'left third' } }, { medium: 'still' }).some((v) => v.path === 'PHYSICS.frame_box' && v.level === 'hard'));
check('an inverted box leaves nothing', validateFields({ ...ok, PHYSICS: { frame_box: '0.8,0.1,0.2,0.9' } }, { medium: 'still' }).some((v) => /no box/.test(v.problem)));
check('a still may write n/a in the motion fields', validateFields({ ...ok, PHYSICS: { frame_box: '0.2,0.1,0.8,0.9', from: 'n/a', to: 'n/a' } }, { medium: 'still' }).length === 0);
check('a move without from/to/path is hard', ['PHYSICS.from', 'PHYSICS.to', 'PHYSICS.path'].every((k) => validateFields({ ...ok, PHYSICS: { timing: '0-5 s' }, DIRECTOR: { ...ok.DIRECTOR, method: 'motion' }, OUTPUT: { medium: 'motion' } }, { medium: 'motion' }).some((v) => v.path === k)));

check('the UI is plain JSON with the same nine sections and no functions', (() => { const u = UI(); return u.sections.length === 9 && JSON.stringify(u).length > 500 && !JSON.stringify(u).includes('function') && u.sections[0].name === 'PRIMA_DONNA'; })());
check('the writer brief names every section and every required field', (() => { const g = GUIDE(); return SECTIONS.every(([n]) => g.includes(n)) && requiredFor('still').every((k) => g.includes(k.split('.')[1])); })());
check('the media and star lists are the ones quoted in the brief', MEDIA.join(',') === 'still,motion,3d_turntable,4d' && STAR_KINDS.join(',') === 'person,people,place,thing');
check('a field spec can be looked up by name', fieldSpec('PHYSICS', 'frame_box').type === 'box' && fieldSpec('PHYSICS', 'nope') === null && needsOf('OUTPUT', 'motion').includes('seconds') && !needsOf('OUTPUT', 'still').includes('seconds'));

/* The linter and the schema agree on a real saved prompt. */
import fs from 'node:fs';
const real = fs.readFileSync(new URL('../../docs/tests/prompts/i01.txt', import.meta.url), 'utf8');
const lint = lintPrompt(real, { id: 'i01', type: 'image', kind: 'people' });
check('a real saved prompt passes the schema-typed linter', lint.ok && lint.hard.length === 0);
check('the real prompt carries the frame box the schema demands', /\d/.test(parsePrompt(real).PHYSICS?.fields.frame_box || ''));

process.exit(failed ? 1 : 0);
