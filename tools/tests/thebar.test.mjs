import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { theBar, SUITE, settingCount, savedPrompt } from '../../server/thebar.mjs';
import { SECTIONS } from '../../server/nine-schema.mjs';
/* bar-v2: a prompt must have all nine sections to pass (gate G3), so the stand-ins write the whole shape. */
const nine = (lead) => SECTIONS.map(([n], i) => `${n}: ${i ? 'text' : lead}\nquery ${n} {\n  a: "b"\n}`).join('\n\n');
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bar-'));
let score = 9;
const judge = async () => JSON.stringify({ items: { intent: score, specificity: score, light: score, camera: score, realism: score, motion: score, banned: score, star: score, structure: score }, fix: 'x' });
const writer = async (b) => ({ prompt: nine(`P:${b.request}`) });
check('the suite is fixed: 10 stills, 10 ten-second videos', SUITE.length === 20 && SUITE.filter((c) => c.type === 'video' && c.seconds === 10).length === 10);
check('20 advanced settings', settingCount() === 20);
const b = theBar({ dataDir: dir, writer, judge, jev: async () => ({ pass: true }) });
const r1 = await b.run({ only: ['i01', 'v01'] });
check('both officials agree: pass', r1.passed === 2);
const noJev = theBar({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bar2-')), writer, judge });
check('with no Jev, nothing passes while both are required', (await noJev.run({ only: ['i01'] })).passed === 0);
score = 6; const r3 = await b.run({ only: ['i01', 'v01'] });
check('a low item fails and the drop is shown', r3.passed === 0 && r3.change < 0);
b.save({ Scoring: { passMark: 5, itemPass: 5 } });
check('settings are saved', b.settings().Scoring.passMark === 5);
const lensBar = theBar({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bar3-')), writer: async (b) => ({ prompt: JSON.stringify(b.settings.director_answer_key) }), judge, jev: async () => ({ pass: true, fidelity: 90, lensSeen: { id: 'cooke_s4' } }) });
score = 9; const lr = await lensBar.run({ only: ['i01'], lens: 'cooke_s4' });
check('a lens run carries its recipe as the answer key and checks the lens Jev saw', lr.lens === 'cooke_s4' && lr.results[0].prompt.includes('T2.0') && lr.results[0].lensSeen === true && lr.results[0].fidelity === 90);
/* A saved-prompt run: the file is the prompt, the writer is never asked, and a missing file says so per case. */
const dir4 = fs.mkdtempSync(path.join(os.tmpdir(), 'bar4-'));
const prompts4 = path.join(dir4, 'prompts'); fs.mkdirSync(prompts4);
fs.writeFileSync(path.join(prompts4, 'i01.txt'), nine('the star'));
let writerAsked = 0;
const savedBar = theBar({ dataDir: dir4, promptsDir: prompts4, writer: async () => { writerAsked++; throw new Error('the writer must not be asked'); }, judge, jev: async () => ({ pass: true, fidelity: 88, primaDonna: true, lensSeen: null }) });
score = 9;
const sr = await savedBar.run({ only: ['i01', 'i02'], saved: true });
check('a saved run uses the file and never the writer', writerAsked === 0 && sr.results[0].prompt.startsWith('PRIMA_DONNA') && sr.results[0].source === 'saved');
check('a missing saved prompt fails that case alone', /no saved prompt for i02/.test(sr.results[1].error || '') && sr.results[0].pass === true);
check('the run records that it scored saved prompts', sr.saved === true && savedBar.history()[0].saved === true);
check('the saved prompt loader is exported for the route', savedPrompt(prompts4, 'i01').startsWith('PRIMA_DONNA') && savedPrompt(prompts4, 'zzz') === null);
/* bar-v2: intake runs for every case, the writer gets the work order, and a failed gate fails the case. */
const intakeBar = theBar({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bar5-')), writer: async (b) => ({ prompt: nine(b.request) }), judge, jev: async () => ({ pass: true }),
  intake: async () => ({ brief: { star: { name: 'w', purpose: 'p' }, must_keep: ['laugh lines'], must_not: [], blocking: [] }, look: { must_include: ['wool'] }, crew: [{ role: 'ART_DIRECTOR', model: 'qwen3.8-27b', ok: true }] }) });
const ir = await intakeBar.run({ only: ['i01'] });
check('the writer is handed the work order and the case passes every gate', ir.results[0].prompt.includes('MUST KEEP') && ir.results[0].pass === true && ir.results[0].gates.every((g) => g.pass));
const lostBar = theBar({ dataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'bar6-')), writer: async () => ({ prompt: nine('nothing asked for') }), judge, jev: async () => ({ pass: true }),
  intake: async () => ({ brief: { star: { name: 'w', purpose: 'p' }, must_keep: ['laugh lines'], must_not: [], blocking: [] }, look: null, crew: [] }) });
const lr2 = await lostBar.run({ only: ['i01'] });
check('a perfect judge score still fails when a must-keep is lost (G2)', lr2.results[0].mean >= 9 && lr2.results[0].pass === false && lr2.results[0].failedGates.includes('G2'));
