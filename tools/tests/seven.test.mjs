import { sevenText, sevenGaps, SECTIONS } from '../../server/seven.mjs';
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const spec = { WHO: 'A welder, fifties, lifts her mask.', SETTING: 'Workshop at dusk, haze.', REASON: 'Pride after the last weld.', FACTS: { hands: 'two, gloved', sparks: 'falling' },
  DIRECTOR: { camera: 'ARRI Alexa 35', lens: 'Cooke S4', focal_mm: 75, t_stop: 'T2.0', key: 'window 45 degrees', fill_ratio: '3:1', grade: 'print' }, OUTPUT: { ratio: '16:9', seconds: 10, asset: '2d' }, NEGATIVE: { skin: 'plastic', hands: 'extra fingers' } };
const t = sevenText(spec);
check('seven sections, in order', SECTIONS.length === 7 && SECTIONS.map(([n]) => t.indexOf(n)).every((i, k, a) => i >= 0 && (k === 0 || i > a[k - 1])));
check('field sections are one fact per line', /FACTS \{\n  hands: two, gloved\n  sparks: falling\n\}/.test(t));
check('a complete spec has no gaps', sevenGaps(spec).length === 0);
check('a missing answer-key field is caught', sevenGaps({ ...spec, DIRECTOR: { lens: 'x' } }).includes('DIRECTOR.t_stop'));
check('braces in values cannot break the shape', !sevenText({ ...spec, WHO: 'a {b}' }).includes('{b}'));
