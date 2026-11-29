#!/usr/bin/env node
/* Asks TJ to confirm the Claude rate-limit reset time, then waits and notifies when Claude is ready.
   Usage:
     node tools/wait-reset.mjs                 ask with zenity, pre-filled from handoff.json
     node tools/wait-reset.mjs "4:30 PM"       use this time, no dialog
     node tools/wait-reset.mjs --no-ask        use detected time from handoff.json, no dialog
   Saves confirmed time to ~/.local/state/kizzy-relay/confirmed-reset.json. */
import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT = path.join(os.homedir(), '.local', 'state', 'kizzy-relay');
const HANDOFF = path.join(OUT, 'handoff.json');
const CONFIRMED = path.join(OUT, 'confirmed-reset.json');

function notify(title, body) {
  try { execSync(`notify-send ${JSON.stringify(title)} ${JSON.stringify(body)}`, { timeout: 5000 }); } catch {}
}

export function parseTime(input) {
  if (!input) return null;
  const clean = String(input).trim();
  if (!clean) return null;
  for (const prefix of ['today', 'tomorrow']) {
    try {
      const out = execSync(`date -d ${JSON.stringify(prefix + ' ' + clean)} +%s 2>/dev/null`, { timeout: 5000 }).toString().trim();
      const ts = parseInt(out, 10);
      if (!isNaN(ts) && ts > 0) {
        if (prefix === 'today' && ts * 1000 < Date.now()) continue;
        return ts;
      }
    } catch {}
  }
  return null;
}

function askZenity(prefill) {
  return new Promise((resolve) => {
    const z = spawn('zenity', [
      '--entry',
      '--title=Claude rate limit',
      `--text=Claude rate limit resets at ${prefill || 'unknown'}.\nPress OK to confirm, or enter a different time (e.g. 4:30 PM):`,
      `--entry-text=${prefill || ''}`,
    ], { stdio: ['ignore', 'pipe', 'ignore'] });
    let out = '';
    z.stdout.on('data', (d) => { out += d.toString(); });
    const timer = setTimeout(() => { try { z.kill(); } catch {} resolve(prefill || ''); }, 120000);
    z.on('close', (code) => { clearTimeout(timer); resolve(code === 0 ? out.trim() : (prefill || '')); });
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const noAsk = argv.includes('--no-ask');
  const argTime = argv.find((a) => !a.startsWith('--'));

  let handoff = {};
  try { handoff = JSON.parse(fs.readFileSync(HANDOFF, 'utf8')); } catch {}
  const detected = handoff.rate_limit_reset;
  const detectedHuman = handoff.rate_limit_reset_human || '';

  let confirmedHuman = argTime || detectedHuman;
  if (!argTime && !noAsk) {
    confirmedHuman = await askZenity(detectedHuman);
  }
  const parsed = parseTime(confirmedHuman) || detected;
  if (!parsed) {
    notify('Could not parse reset time', `Could not parse "${confirmedHuman}". Use: kizzy-relay --set-reset "4:30 PM"`);
    return;
  }
  fs.mkdirSync(OUT, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONFIRMED, JSON.stringify({ at: parsed, human: confirmedHuman }), { mode: 0o600 });
  notify('Switch-back scheduled', `Claude will be ready at ${confirmedHuman}.`);

  const waitMs = Math.max(0, parsed * 1000 - Date.now());
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));

  notify('Claude is ready', 'Rate limit has reset. You can continue in Claude.');
  spawn('zenity', [
    '--info',
    '--title=Claude is ready',
    '--text=Claude rate limit has reset.\nClick OK to continue in Claude.',
    '--ok-label=Open Claude',
  ], { stdio: 'ignore', detached: true }).unref();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => notify('Switch-back error', err.message));
}
