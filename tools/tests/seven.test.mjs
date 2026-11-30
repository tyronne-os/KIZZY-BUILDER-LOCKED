import { sevenText, sevenGaps, chooseLens, SECTIONS } from '../../server/seven.mjs';
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const q = (text, query) => ({ text, query });
const spec = { PRIMA_DONNA: q('The welder is the star: her pride after the job.', { star: 'the welder', kind: 'person', purpose: 'pride after the last weld' }),
  WHO: q('A welder lifts her mask.', { age: 'fifties', action: 'lifts mask', shot_size: 'close-up' }), SETTING: q('Workshop at dusk.', { light_available: 'bay door', subject_distance_m: 1.5 }),
  REASON: q('Pride after the last weld.', { emphasis: 'her eyes', feeling: 'intimate' }), FACTS: q('Gloved hands.', { hands: 'two, gloved' }),
  PHYSICS: q('She rises from lower third to centre.', { from: 'lower third, left of centre', to: 'centre', path: 'rises as she stands', timing: '0-6 s', covers: 'left half' }),
  DIRECTOR: q('Cooke warmth.', { lens: 'Cooke S4', focal_mm: 75, t_stop: 'T2.0', key: 'door 45 degrees', fill_ratio: '3:1', grade: 'print', method: 'motion', why: 'close-up' }),
  OUTPUT: q('Ten seconds.', { medium: 'motion', seconds: 10 }), NEGATIVE: q('', { hands: 'extra fingers' }) };
const t = sevenText(spec);
check('nine sections, star first, each ending in its query', SECTIONS.length === 9 && SECTIONS[0][0] === 'PRIMA_DONNA' && SECTIONS.every(([n]) => t.includes(`query ${n} {`)));
check('a complete spec has no gaps', sevenGaps(spec).length === 0);
check('the star must be a person, people, place or thing', sevenGaps({ ...spec, PRIMA_DONNA: q('x', { star: 'x', kind: 'vibe', purpose: 'y' }) }).includes('PRIMA_DONNA.kind'));
check('motion needs from, to and path', sevenGaps({ ...spec, PHYSICS: q('x', { timing: '0-6 s' }) }).includes('PHYSICS.from'));
check('a still needs a frame box', sevenGaps({ ...spec, OUTPUT: q('x', { medium: 'still' }), PHYSICS: q('x', { depth_plane: 'mid' }) }).includes('PHYSICS.frame_box'));
check('close-up motion picks Cooke S4', chooseLens(spec).id === 'cooke_s4');
check('a place as the star goes wide', chooseLens({ ...spec, PRIMA_DONNA: q('x', { star: 'the harbour', kind: 'place', purpose: 'scale' }), WHO: q('x', {}) }).id === 'anamorphic');
check('night picks the Master Prime', chooseLens({ ...spec, SETTING: q('x', { light_available: 'neon at night' }) }).id === 'master_prime');
