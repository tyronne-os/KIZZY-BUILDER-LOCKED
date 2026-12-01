import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
let failed = 0; const check = (n, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${n}`); if (!ok) failed++; };
process.env.HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'dir-'));
const { director, parseJson, STANDARDS, STANDARDS_OBJECT } = await import('../../server/director.mjs');
const root = path.resolve(import.meta.dirname, '../..');
const calls = [];
/* Each crew member gets an answer in its own shape: JSON for intake, the prompt for the Director. */
const BRIEF = { star: { name: 'the woman', kind: 'person', purpose: 'quiet portrait' }, must_keep: ['woman at a window'], must_not: [], photo: {}, refs: ['recipe:cooke_s4'], blocking: [] };
const LOOK = { wardrobe: 'wool', must_include: ['grey wool sweater'], refs: [] };
const fake = async (url, o) => { const b = JSON.parse(o.body); const sys = typeof b.messages?.[0].content === 'string' ? b.messages[0].content : b.messages?.[0].content?.[0]?.text || '';
  calls.push({ url, model: b.model, auth: o.headers.authorization, sys, b, h: o.headers });
  const content = /^You are the Art Director/.test(sys) ? JSON.stringify(BRIEF) : /^You are the Stylist/.test(sys) ? JSON.stringify(LOOK) : 'five block prompt';
  return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) }; };
/* The Jev side is the official SDK now; this stand-in answers in the SDK's shape and records what it was asked. */
const asked = [];
const jevAnswer = (questions) => ({
  answers: Object.fromEntries(Object.entries(questions).map(([k, q]) => [k,
    q.type === 'noul' ? { type: 'noul', noul: k === 'light' ? 0.2 : 0.95 }
      : q.type === 'score' ? { type: 'score', score: 3, confidence: 0.6 }
        : q.type === 'choice' ? { type: 'choice', choice: Object.keys(q.criteria || { a: 1 })[0], confidence: 0.5 }
          : { type: 'box', box: { top: 0.1, bottom: 0.5, left: 0.2, right: 0.6 }, confidence: 0.7 }])),
});
const jevClient = { systemOne: async (body, opts) => { asked.push({ body, opts }); return jevAnswer(body.questions); } };
const D = director({ root, fetchImpl: fake, jevClient });
check('bad JEV address refused', (() => { try { D.setKeys({ jevBase: 'http://x' }); return false; } catch { return true; } })());
const st = D.setKeys({ deepseekKey: 'ds-key-123456', jevKey: 'jev-key-123456', jevBase: 'https://jev.example/v1', jevModel: 'jev-1' });
check('both keys saved, file private', st.deepseek && st.jev && (fs.statSync(path.join(process.env.HOME, '.config/kizzy/director.json')).mode & 0o077) === 0);
check('status never returns keys', !JSON.stringify(D.status()).includes('key-123456'));
check('DeepSeek writes with the standard', (await D.compose('a woman at a window')) === 'five block prompt' && calls.find((c) => c.sys.includes('Director of Photography'))?.sys.includes('five-block') && calls[0].auth === 'Bearer ds-key-123456');
check('intake runs first: Art Director on Qwen, then Stylist, then Director', calls[0].model === 'qwen3.8-27b' && /Stylist/.test(calls[1].sys) && /Director of Photography/.test(calls[2].sys));
check('the Director is handed the work order', calls[2].sys.includes('MUST KEEP') && calls[2].sys.includes('woman at a window') && calls[2].sys.includes('grey wool sweater'));
const run = await D.produce('a woman at a window');
check('a run reports who answered each seat', run.crew.map((c) => c.role).join() === 'ART_DIRECTOR,STYLIST,DIRECTOR' && run.crew.every((c) => c.ok && c.model));

const person = 'PRIMA_DONNA: the welder\nquery PRIMA_DONNA {\n  star: "the welder"\n  kind: "person"\n}\n';
const v = await D.confirm(person);
check('confirm carries THE BAR gates', Array.isArray(v.gates) && v.gates.some((g) => g.id === 'G3' && !g.pass));
check('Jev judges each item, one failure fails the whole', asked[0].body.questions.light.type === 'noul' && v.pass === false && v.items.texture.pass && v.kind === 'person');
check('a person prompt is asked the person standard', asked[0].body.questions.life.instructions === STANDARDS.life);
const thing = person.replace('kind: "person"', 'kind: "thing"');
const vt = await D.confirm(thing);
check('a thing is asked the object standard instead, not whether a person looks alive', asked[1].body.questions.life.instructions === STANDARDS_OBJECT.life && vt.kind === 'thing');

await D.confirm(person, 'data:image/png;base64,AAAA');
check('a frame goes along with the images header and the star box question', asked[2].opts.headers?.['TypeSafe-Danger-Zone-Images'] === 'true' && asked[2].body.questions.star_box.type === 'box' && asked[2].opts.model === 'jev-preview');
check('the prompt itself is what Jev reads', asked[2].body.state.prompt.startsWith('PRIMA_DONNA'));
/* Built from char codes on purpose: a literal angle bracket in source has been eaten on write before, and a test that
   silently loses its opening tag proves nothing. */
const LT = String.fromCharCode(60), GT = String.fromCharCode(62);
const tagged = `${LT}think${GT}{x}${LT}/think${GT} {"pass":true}`;
check('verdict parser ignores thinking', parseJson(tagged)?.pass === true);
check('finds the JSON inside prose', parseJson('here you go: {"pass":true} done')?.pass === true);
const denied = director({ root, fetchImpl: async () => ({ ok: false, status: 401 }), jevClient });
const h = await denied.health();
check('a rejected key is reported, not hidden behind fallbacks', h.bad.some((p) => p.name === 'Vultr Inference' && /rejected \(401\)/.test(p.why)));
check('health never returns a key', !JSON.stringify(h).includes('key-123456'));
process.exit(failed ? 1 : 0);
