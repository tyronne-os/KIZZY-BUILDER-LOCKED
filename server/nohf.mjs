/* TJ, 2026-11-29: nothing points at Hugging Face for now. Importing this stops every outbound call to it from
   this process (fetch, http, https, WebSocket) and keeps child programs offline from its hub.
   To allow it again: create the file ~/.config/kizzy/hf-on and restart Kizzy. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { syncBuiltinESMExports } from 'node:module';

export const hfOff = !fs.existsSync(path.join(os.homedir(), '.config', 'kizzy', 'hf-on'));
export const isHF = (host) => /(^|\.)(huggingface\.co|hf\.space|hf\.co)$/i.test(String(host || '').replace(/:\d+$/, '').replace(/\.$/, ''));
const refusal = () => new Error('Hugging Face is switched off in Kizzy (TJ, 2026-11-29). Use an NVIDIA model.');

function hostOf(a, b) {
  if (typeof a === 'string' || a instanceof URL) {
    try { return b?.hostname || b?.host || new URL(a).hostname; } catch { return ''; }
  }
  return a?.hostname || a?.host || '';
}

if (hfOff && !globalThis.__kizzyNoHF) {
  globalThis.__kizzyNoHF = true;
  const plainFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    let host = '';
    try { host = new URL(input?.url || input).hostname; } catch {}
    if (isHF(host)) throw refusal();
    return plainFetch(input, init);
  };
  for (const mod of [http, https]) {
    for (const name of ['request', 'get']) {
      const plain = mod[name];
      mod[name] = function (a, b, ...rest) {
        if (isHF(hostOf(a, b))) throw refusal();
        return plain.call(this, a, b, ...rest);
      };
    }
  }
  syncBuiltinESMExports();
  Object.assign(process.env, { HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', HF_DATASETS_OFFLINE: '1', HF_ENDPOINT: 'http://127.0.0.1:9' });
  delete process.env.HF_TOKEN;
  delete process.env.HUGGING_FACE_HUB_TOKEN;
}
