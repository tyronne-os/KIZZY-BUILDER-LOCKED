import { isHF, hfOff } from '../../server/nohf.mjs';
import https, { request } from 'node:https';
import { WebSocket } from 'ws';

let failed = 0;
const check = (name, ok) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${name}`); if (!ok) failed++; };
const stopped = async (fn) => { try { await fn(); return false; } catch (e) { return /switched off/.test(e.message); } };

check('the switch is off by default', hfOff);
check('only Hugging Face hosts match', isHF('router.huggingface.co') && isHF('a-b.hf.space:443') && !isHF('integrate.api.nvidia.com') && !isHF('nothf.co.example.com'));
check('fetch is stopped', await stopped(() => fetch('https://router.huggingface.co/v1/models')));
check('https is stopped, both import styles', await stopped(() => https.get('https://huggingface.co/api/spaces')) && await stopped(() => request({ host: 'x.hf.space', path: '/' })));
check('WebSocket is stopped', await stopped(() => new WebSocket('wss://aibruh-kizzy-live-voice.hf.space/live')));
check('child programs are offline from the hub', process.env.HF_HUB_OFFLINE === '1');
process.exit(failed ? 1 : 0);
