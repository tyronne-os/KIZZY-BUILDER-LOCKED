import { cleanHistory } from '../../server/local-memory.mjs';
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const loop = 'Yes. Yes, exactly. Just lovely. There you are. Just lovely.';
const out = cleanHistory([{ role: 'user', content: 'hi' }, { role: 'assistant', content: loop }, { role: 'user', content: 'more' }, { role: 'assistant', content: loop }, { role: 'user', content: 'stop repeating' }]);
check('a repeated reply is not shown to her again', out.filter((m) => m.role === 'assistant').length === 1);
check('a sentence appears once inside a reply', out.find((m) => m.role === 'assistant').content.match(/Just lovely/g).length === 1);
check('a new reply is kept', cleanHistory([{ role: 'assistant', content: 'One thing.' }, { role: 'user', content: 'a' }, { role: 'assistant', content: 'Something different.' }]).length === 3);
