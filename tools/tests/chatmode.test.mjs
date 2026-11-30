// TJ chats and Task chats stay apart: the rule the server and both screens use.
import fs from 'node:fs';
const check = (n, ok) => { console.log(ok ? 'PASS' : 'FAIL', n); if (!ok) process.exitCode = 1; };
const read = (f) => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const chatMode = eval(`(${read('server/server.mjs').match(/const chatMode = (\(c\) => .*);/)[1]})`);
check('a chat that held TJ talk is a TJ chat, even with Task lines in it', chatMode({ messages: [{ lane: 'task' }, { lane: 'tj' }] }) === 'tj');
check('a chat stays TJ after its TJ lines are cleared', chatMode({ mode: 'tj', messages: [] }) === 'tj');
check('other chats are Task chats', chatMode({ messages: [{}] }) === 'task');
check('Task opens only a chat made since the split', read('web/app.js').includes("mode === 'tj' || c.split") && read('web/kizzy-follow.js').includes("S.mode === 'tj' || c.split"));
check('switching mode writes no banner into a chat', !read('web/composer.js').includes('Work is put away'));
