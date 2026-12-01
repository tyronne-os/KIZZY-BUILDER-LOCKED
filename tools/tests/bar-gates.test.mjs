/* THE BAR mandatory gates (2026-11-30 CST): each gate on its own, with the case that should fail it. */
import { gates, carried } from '../../server/bar-gates.mjs';
import { SECTIONS } from '../../server/nine-schema.mjs';
let failed = 0; const check = (n, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${n}`); if (!ok) failed++; };
/* `extra` goes into WHO: text after NEGATIVE: is skipped by the gates on purpose. */
const nine = (extra = '') => SECTIONS.map(([n]) => `${n}: ${n === 'WHO' ? `a woman at a window in a grey wool sweater ${extra}` : 'text'}\nquery ${n} {\n  a: "b"\n}`).join('\n\n');
const brief = { star: { name: 'woman', kind: 'person', purpose: 'portrait' }, must_keep: ['woman at a window'], must_not: ['sunglasses'], photo: { present: false }, blocking: [] };
const look = { must_include: ['grey wool sweater', 'linen curtain'] };
const crew = [{ role: 'ART_DIRECTOR', model: 'qwen3.8-27b', ok: true, fallback: false }, { role: 'STYLIST', model: 'deepseek', ok: true, fallback: false }];
const ok = gates({ brief, look: { must_include: ['grey wool sweater'] }, prompt: nine(), crew, jev: { pass: true } });
check('a complete run passes every gate', ok.pass && ok.gates.map((g) => g.id).join() === 'G1,G2,G3,G4,G5,G6');
check('G1 fails without a brief when intake is required', !gates({ prompt: nine() }).gates.find((g) => g.id === 'G1').pass);
check('G1 fails on an unusable photo', !gates({ brief: { ...brief, photo: { present: true, usable: false, quality: 'dark' } }, prompt: nine() }).gates[0].pass);
check('G1 fails while a blocking question is open', !gates({ brief: { ...brief, blocking: ['which city?'] }, prompt: nine() }).gates[0].pass);
check('G2 fails when a must-keep is lost', !gates({ brief: { ...brief, must_keep: ['red umbrella'] }, prompt: nine() }).gates.find((g) => g.id === 'G2').pass);
check('G2 fails on a must-not', !gates({ brief, prompt: nine('\nsunglasses on') }).gates.find((g) => g.id === 'G2').pass);
check('G2 fails when the look is under 60% carried', !gates({ brief, look: { must_include: ['velvet cape', 'brass lamp', 'grey wool sweater'] }, prompt: nine() }).gates.find((g) => g.id === 'G2').pass);
check('G3 names the missing section', gates({ prompt: nine().replace(/^PHYSICS:/m, 'X:'), requireIntake: false }).gates.find((g) => g.id === 'G3').why.includes('PHYSICS'));
check('G4 catches a banned word', !gates({ prompt: nine('\nmasterpiece'), requireIntake: false }).gates.find((g) => g.id === 'G4').pass);
check('G4 ignores the NEGATIVE section and words like "imperfect" or "rendering"', gates({ prompt: nine().replace(/NEGATIVE: text/, 'NEGATIVE: no CGI, no render look') + ' imperfect skin rendering', requireIntake: false }).gates.find((g) => g.id === 'G4').pass);
check('G5 fails when a crew member never answered', !gates({ prompt: nine(), crew: [...crew, { role: 'DIRECTOR', model: null, ok: false }], requireIntake: false }).gates.find((g) => g.id === 'G5').pass);
check('G5 passes a fallback but names it', (() => { const g = gates({ prompt: nine(), crew: [{ ...crew[0], model: 'vl-120b', fallback: true }], requireIntake: false }).gates.find((x) => x.id === 'G5'); return g.pass && g.why.includes('vl-120b'); })());
check('G6 fails when Jev fails', !gates({ prompt: nine(), jev: { pass: false, fix: 'light' }, requireIntake: false }).pass);
check('carried() accepts plural and order changes', carried('grey wool sweaters', 'a sweater of grey wool'));
process.exit(failed ? 1 : 0);
