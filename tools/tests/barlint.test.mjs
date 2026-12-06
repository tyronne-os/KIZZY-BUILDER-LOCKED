/* The free checks for the saved prompts (tools/bar-lint.mjs): parse both shapes the writer produces, and fault exactly
   the things the judge faults, before a paid call. */
import { parsePrompt, lintPrompt, NINE } from '../bar-lint.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const c = { id: 'i01', type: 'image', kind: 'people' };
const cv = { id: 'v01', type: 'video', kind: 'people' };

const fields = (o) => Object.entries(o).map(([k, v]) => `  ${k}: "${v}"`).join('\n');
const good = (medium = 'still', extra = {}) => [
  ['PRIMA_DONNA', 'The welder is the star, and her pride is the purpose.', { star: 'the welder', kind: 'person', purpose: 'pride' }],
  ['WHO', 'She lifts the mask.', { subject: 'welder', action: 'lifts mask', shot_size: 'close-up' }],
  ['SETTING', 'A workshop at dusk.', { place: 'workshop', light_available: 'bay door', subject_distance_m: 1.5 }],
  ['REASON', 'The last weld of the day.', { feeling: 'pride', emphasis: 'her eyes' }],
  ['FACTS', 'Gloves, sparks.', { hands: 'gloved', skin: 'pores' }],
  ['PHYSICS', medium === 'still' ? 'Centre, mid depth.' : 'She rises into the centre.', medium === 'still' ? { frame_box: '0.2, 0.1, 0.8, 0.9' } : { from: 'lower third', to: 'centre', path: 'rises', timing: '0-6 s' }],
  ['DIRECTOR', 'Cooke warmth.', { camera: 'ARRI', lens: 'Cooke S4', focal_mm: 75, t_stop: 'T2.0', key: 'door 45', fill_ratio: '3:1', grade: 'print', method: medium, why: 'close-up' }],
  ['OUTPUT', 'One frame.', { medium, ratio: '4:5', seconds: medium === 'still' ? '' : 10 }],
  ['NEGATIVE', 'Nothing synthetic.', { skin: 'plastic' }],
].map(([n, t, q]) => `${n}: ${t}\nquery ${n} {\n${fields(q)}\n}`).join('\n\n');

const p = parsePrompt(good());
check('all nine sections parse, with their query fields', NINE.every((n) => p[n]) && p.DIRECTOR.fields.lens === 'Cooke S4' && p.PHYSICS.fields.frame_box === '0.2, 0.1, 0.8, 0.9');
check('the prose is kept out of the fields', p.PRIMA_DONNA.text === 'The welder is the star, and her pride is the purpose.');
check('a complete still prompt passes the free checks', lintPrompt(good(), c).ok);
check('a complete motion prompt passes', lintPrompt(good('motion'), cv).ok);

const cut = good().split('\n\n').slice(0, 4).join('\n\n');
check('a prompt cut before DIRECTOR faults, naming the missing sections', lintPrompt(cut, c).hard.some((x) => /missing DIRECTOR/.test(x)) && lintPrompt(cut, c).hard.some((x) => /missing NEGATIVE/.test(x)));

const wrong = good().replace('  medium: "still"', '  medium: "image"');
check('an OUTPUT.medium of image is a fault, not a synonym', lintPrompt(wrong, c).hard.includes('OUTPUT.medium image, want still'));
const short = good('motion').replace('  seconds: "10"', '');
check('a video without ten seconds is a fault', lintPrompt(short, cv).hard.some((x) => /OUTPUT.seconds/.test(x)));
const noBox = good().replace('  frame_box: "0.2, 0.1, 0.8, 0.9"', '  depth_plane: "mid"');
check('a still without a frame box is a fault', lintPrompt(noBox, c).hard.some((x) => x.startsWith('PHYSICS.frame_box')));
const pad = good().replace('The welder is the star, and her pride is the purpose.', `${'word '.repeat(260)}end.`);
check('padding shows as a soft fault with the word count', lintPrompt(pad, c).soft.some((x) => /prose 2\d\d words/.test(x)));
const banned = good().replace('Cooke warmth.', 'A photorealistic render.');
check('a banned word in prose is a soft fault', lintPrompt(banned, c).soft.some((x) => /banned/.test(x)) && !lintPrompt(banned, c).hard.length);
