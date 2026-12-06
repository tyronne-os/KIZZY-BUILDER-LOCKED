/* Jev (TypeSafe System One) through the official SDK, @typesafe-ai/sdk 0.7.0 (installed in node_modules).
   One transport for every Jev call in Kizzy: typed questions in, typed answers out, images sent the way the API expects
   (multipart, opt-in header), and `box` questions on the model that supports them (jev-preview).

   Written 2026-11-29 21:25 CST for TJ: the first Jev calls were a hand-rolled fetch to /v1/systemone. It worked, but it
   guessed the image format (JSON + data_base64) and asked box questions of a model that may not answer them. This module
   is the single place that talks to Jev, so the CLI (tools/jev.mjs), the Director, THE BAR and the frame checks all use
   one contract.

   Keys are never read here: the caller passes one in (server/director.mjs reads it from ~/.config/kizzy, mode 600). */
import { TypeSafeClient, Image, noul, score, choice, box } from '@typesafe-ai/sdk';

export const JEV_VERSION = '0.7.0'; // the SDK in node_modules
export const DEFAULT_MODEL = 'jev-latest';
export const BOX_MODEL = 'jev-preview'; // box questions are answered by this model (SDK README)

/* A data URL from a frame the app already holds (ffmpeg wrote a PNG). Only PNG and JPEG are accepted by the API. */
export function frameImage(dataUrl) {
  const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(String(dataUrl || ''));
  return m ? Image.fromBase64(m[2]) : null;
}

export function jev({ key, base = 'https://api.typesafe.ai', model = DEFAULT_MODEL, boxModel = BOX_MODEL, timeout = 120000, logLevel = 'error', client: given = null } = {}) {
  const client = given || (key ? new TypeSafeClient({ apiKey: key, baseURL: String(base).replace(/\/v1\/?$/, '').replace(/\/$/, ''), defaultModel: model, timeout, logLevel }) : null);
  if (!client) throw new Error('no Jev key: type "direct" in the Highclere prompt box to add it');

  /* One call. An image is placed in `state` (the prompt) so Jev sees prompt and frame together; box questions switch the
     model, because that is the one the SDK says answers them. */
  async function systemOne({ state, questions, frame = '', model: override = '' } = {}) {
    const img = frameImage(frame);
    const wantsBox = Object.values(questions || {}).some((q) => q && q.type === 'box');
    const body = img
      ? { state: (state && typeof state === 'object' ? { ...state, rendered_frame: img } : { prompt: String(state || ''), rendered_frame: img }), questions }
      : { state: state && typeof state === 'object' ? state : { prompt: String(state || '') }, questions };
    const res = await client.systemOne(body, {
      ...(img ? { headers: { 'TypeSafe-Danger-Zone-Images': 'true' } } : {}),
      model: override || (wantsBox ? boxModel : model),
    });
    return res;
  }

  /* The answers flattened to what the rest of Kizzy reads: a probability, a label, a score out of its legend, a box. */
  const answersOf = (res) => {
    const out = {};
    for (const [name, a] of Object.entries(res?.answers || {})) {
      if (!a) continue;
      if (a.type === 'noul') out[name] = { type: 'noul', yes: typeof a.noul === 'number' ? a.noul : null, pass: typeof a.noul === 'number' ? a.noul >= 0.7 : null };
      else if (a.type === 'choice') out[name] = { type: 'choice', label: a.choice, confidence: a.confidence ?? null };
      else if (a.type === 'score') out[name] = { type: 'score', value: a.score, confidence: a.confidence ?? null };
      else if (a.type === 'box') out[name] = { type: 'box', box: a.box || null, confidence: a.confidence ?? null };
    }
    return out;
  };

  return {
    systemOne,
    answersOf,
    /* Ask and flatten in one step, which is what the Director and the CLI want. */
    async ask({ state, questions, frame = "", model: override = "" } = {}) {
      const res = await systemOne({ state, questions, frame, model: override });
      return { answers: answersOf(res), usage: res?.usage ?? null, raw: res };
    },
    status: () => ({ model, boxModel, base: String(base).replace(/\/$/, ''), sdk: JEV_VERSION, ready: true }),
  };
}

/* The question builders, so callers in this repo do not import the SDK directly and one version rule applies. */
export { noul, score, choice, box };
