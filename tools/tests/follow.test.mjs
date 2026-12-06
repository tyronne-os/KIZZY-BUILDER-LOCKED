// Kizzy follows: every page carries her panel; she sees the page, and Task mode never takes TJ talk with it.
import fs from 'node:fs';

let failed = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (!ok) failed++; };
const web = new URL('../../web/', import.meta.url);
const pages = fs.readdirSync(web).filter((f) => f.endsWith('.html') && f !== 'index.html');
const missing = pages.filter((f) => !fs.readFileSync(new URL(f, web), 'utf8').includes('/kizzy-follow.js'));
check(`every other page has her panel (${pages.length})${missing.length ? ': missing ' + missing : ''}`, !missing.length);
const s = fs.readFileSync(new URL('kizzy-follow.js', web), 'utf8');
check('never doubled: not inside frames or on the main page', s.includes("window !== window.top || document.getElementById('kzCpu')"));
/* TJ, 2026-11-29: she must see the page in both modes; Task still takes no TJ talk, and the TJ Team page stays out. */
check('Task requests carry only task talk', s.includes("(lane === 'task' ? m.lane === 'task' : true)"));
check('she reads the page as it is now, never password fields', s.includes('What the page shows right now:') && !s.includes("querySelectorAll('input"));
check('the TJ Team page is not read in Task mode', s.includes("lane === 'task' && location.pathname === '/tj-team.html'"));
check('she can be dragged, and the spot is remembered', s.includes("localStorage.setItem('kzfPos'"));
check('TJ never loads the big model on the laptop', s.includes("if (lane === 'tj' && !S.server?.ready)"));
process.exit(failed ? 1 : 0);
