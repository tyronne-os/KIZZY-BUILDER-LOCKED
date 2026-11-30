import { sevenText, sevenGaps, chooseLens, SECTIONS } from '../../server/seven.mjs';
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const q = (text, query) => ({ text, query });
const spec = { WHO: q('A welder lifts her mask.', { age: 'fifties', action: 'lifts mask', shot_size: 'close-up' }), SETTING: q('Workshop at dusk.', { light_available: 'bay door', subject_distance_m: 1.5 }),
  REASON: q('Pride after the last weld.', { emphasis: 'her eyes', feeling: 'intimate' }), FACTS: q('Gloved hands.', { hands: 'two, gloved' }),
  DIRECTOR: q('Cooke warmth on her face.', { lens: 'Cooke S4', focal_mm: 75, t_stop: 'T2.0', key: 'door 45 degrees', fill_ratio: '3:1', grade: 'print', method: 'motion', why: 'WHO.shot_size close-up' }),
  OUTPUT: q('Ten seconds.', { medium: 'motion', seconds: 10 }), NEGATIVE: q('', { hands: 'extra fingers' }) };
const t = sevenText(spec);
check('seven sections in order, each ending in its query', SECTIONS.every(([n]) => t.includes(`${n}: `) && t.includes(`query ${n} {`)) && t.indexOf('query WHO') < t.indexOf('SETTING:'));
check('one field per line, quoted', t.includes('query FACTS {\n  hands: "two, gloved"\n}'));
check('a complete spec has no gaps', sevenGaps(spec).length === 0);
check('a missing method or medium is caught', sevenGaps({ ...spec, OUTPUT: q('x', { medium: 'gif' }) }).includes('OUTPUT.medium'));
check('close-up motion picks Cooke S4', chooseLens(spec).id === 'cooke_s4');
check('night picks the Master Prime', chooseLens({ ...spec, SETTING: q('x', { light_available: 'neon at night' }) }).id === 'master_prime');
check('a close still picks the Hasselblad', chooseLens({ ...spec, OUTPUT: q('x', { medium: 'still' }) }).id === 'hasselblad_80');
check('3D gets a reconstruction method', /reconstruction/.test(chooseLens({ ...spec, OUTPUT: q('x', { medium: '3d_turntable' }) }).method));
check('the first-draft shape still renders', sevenText({ WHO: 'A cook.', FACTS: { hands: 'two' } }).includes('hands: "two"'));
