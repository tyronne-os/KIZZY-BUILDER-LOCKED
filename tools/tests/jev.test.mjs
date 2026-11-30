/* The Jev transport (server/jev.mjs) without a key: an injected client records what was asked and answers in the shape
   the SDK returns. Proves the image contract, the box-model switch, and the flattening the Director relies on.
   Written 2026-11-29 21:30 CST. */
import { jev, frameImage, JEV_VERSION, DEFAULT_MODEL, BOX_MODEL } from '../../server/jev.mjs';

const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/AL+2w5cAAAAAElFTkSuQmCC';

const seen = [];
const fake = {
  systemOne: async (body, opts) => {
    seen.push({ body, opts });
    return {
      answers: {
        framing: { type: 'noul', noul: 0.91 },
        camera: { type: 'noul', noul: 0.41 },
        lens_seen: { type: 'choice', choice: 'cooke_s4', confidence: 0.62 },
        director_fidelity: { type: 'score', score: 3, confidence: 0.7 },
        star_box: { type: 'box', box: { top: 0.1, bottom: 0.5, left: 0.2, right: 0.6 }, confidence: 0.8 },
      },
      usage: { input_tokens: 10 },
    };
  },
};

const J = jev({ client: fake });
check('the SDK version this module is written against is pinned', JEV_VERSION === '0.7.0' && DEFAULT_MODEL === 'jev-latest' && BOX_MODEL === 'jev-preview');

const a = await J.ask({ state: 'PROMPT TEXT', questions: { framing: { type: 'noul' }, camera: { type: 'noul' } } });
check('a noul answer flattens to a probability and its pass line at 0.7', a.answers.framing.yes === 0.91 && a.answers.framing.pass === true && a.answers.camera.pass === false);
check('the text-only call sends the prompt inside state, on the default model', seen[0].body.state.prompt === 'PROMPT TEXT' && seen[0].opts.model === DEFAULT_MODEL);

const b = await J.ask({
  state: 'PROMPT TEXT',
  frame: PNG,
  questions: { framing: { type: 'noul' }, star_box: { type: 'box' } },
});
check('a frame is sent as an image in state, with the images header', !!b.raw && seen[1].body.state.rendered_frame && seen[1].opts.headers?.['TypeSafe-Danger-Zone-Images'] === 'true');
check('a box question switches to jev-preview', seen[1].opts.model === BOX_MODEL);
check('choice, score and box answers flatten to their values', b.answers.lens_seen.label === 'cooke_s4' && b.answers.director_fidelity.value === 3 && b.answers.star_box.box.left === 0.2);

check('an unreadable frame is refused instead of sent', frameImage('data:image/webp;base64,AAAA') === null && frameImage('nope') === null);
check('no key and no client is refused clearly', (() => { try { jev({}); return false; } catch (e) { return /no Jev key/.test(e.message); } })());

const uses = await J.ask({ state: { a: 1 }, questions: { q: { type: 'noul' } } });
check('a state object is passed through untouched', seen.at(-1).body.state.a === 1 && uses.usage.input_tokens === 10);
