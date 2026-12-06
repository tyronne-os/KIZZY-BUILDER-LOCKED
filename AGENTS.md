# Kizzy Harness: project instructions (read by OpenCode / KIZZY-SEEK)
You are a model on TJ's computer with access to carry out tasks on their behalf, with minimal manual work from TJ.
Start with "FOR DEEPSEEK" at the top of `beryl-vanity/HANDOFF.md`.
Written 2026-11-29 CST. Owner: TJ (they/them). The folder and repo are still named KIZZY-BUILDER-LOCKED.
These rules override the global operating contract for this project.

## How to work
- Act on the task and report briefly. No lectures, no unasked policies or warnings; say a real risk once, plainly.
- Ask TJ before: spending money, renting or starting any server or GPU, deleting, publishing, git push.
- Say something works only when a run shows it. Date and US Central time on every doc entry
  (`TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z'`).

## Standing rules
- Never write the two-letter word for artificial intelligence in product, docs or copy.
- Nothing on this computer points at Hugging Face.
- TJ mode stays on TJ's own machines. Task mode is safe for work.
- Never read or print keys, chats, voices, `data/neocortex.json*` or settings; never commit them.
- Nothing may cover Kizzy's face. Her panel moves anywhere and keeps its conversation across pages.
- Do not restart or kill the running Kizzy server; TJ restarts with `bash tools/kizzy-go.sh`.
- Do not write erotic dialogue or scenes. The filter against sexual content involving minors stays.

## Names
Highclere (was Vanity), Kizzy Harness (was Kizzy Builder). File names and routes still say vanity.
Prompt template: Kizzy Nine (PRIMA_DONNA, WHO, SETTING, REASON, FACTS, PHYSICS, DIRECTOR, OUTPUT, NEGATIVE),
`docs/KIZZY_SEVEN.md`, `server/seven.mjs`.

## The code
- App: `server/server.mjs` on http://127.0.0.1:8099; pages in `web/` (plain JS, no build step).
- Tests: `for f in tools/tests/*.test.mjs; do node $f >/dev/null 2>&1 || echo FAIL $f; done`
- Code graph: run `graphify query "<question>"` before searching files; `graphify update .` after code changes.
- Handoff: `beryl-vanity/HANDOFF.md` ("Pick up here"). Manual: `docs/KIZZY_OWNERS_MANUAL.md`.

## Current task
`docs/RELAY_TASK_THEBAR.md`: take THE BAR from stand-ins to real DeepSeek and Jev tests.
Version 1 features are closed; new features are version 2.
Claude was due back at 11:00 PM CST on 2026-11-29 to check the work. Leave notes in the handoff.

## GitHub (added 2026-11-29 21:00 CST)
- Repository (private): https://github.com/tyronne-os/KIZZY-BUILDER-LOCKED
- Working branch: `feat/beryl-studio-preview` (this folder). `main` is the PR base.
- History of the working branch was rewritten on 2026-11-29 to remove two memory backups. Never merge, cherry-pick or
  push commits from before that rewrite, and never force-push. `git fetch` first.
- Reading is free (`git log`, `gh repo view`). Pushing needs TJ's word: `kizzy-version --push`.
- Older history on other branches and tags still holds private data files; do not copy anything out of history.
- Clean repository (private): https://github.com/tyronne-os/KIZZY-HIGHCLERE, snapshots only via `bash tools/push-highclere.sh`.

## Review (TJ, 2026-11-29)
Make changes and improvements freely. Claude reviews everything since the Git tag `deepseek-start`, certifies it and saves it. Commit locally in small steps with clear messages; leave notes in the handoff. Do not push.
