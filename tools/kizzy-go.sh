#!/usr/bin/env bash
# Kizzy Go: one command from cold to talking. Asks for the key only if none is saved or it stopped working.
#   bash tools/kizzy-go.sh            run it
#   bash tools/kizzy-go.sh --check    look only: change and start nothing
# No sudo: running Kizzy as root would lock you out of your own files.
set -uo pipefail
cd "$(dirname "$(readlink -f "$0")")/.." || exit 1
export PATH="$HOME/.local/bin:$PATH"
APP=http://127.0.0.1:8099
CHECK=${1:-}

say()  { printf '\n\033[33m== %s\033[0m\n' "$*"; }
ok()   { printf '\033[32m OK \033[0m %s\n' "$*"; }
bad()  { printf '\033[31m !! \033[0m %s\n' "$*"; }
up()   { curl -s --max-time 2 "$1" >/dev/null 2>&1; }

if [ "$(id -u)" = 0 ]; then bad "Run this without sudo."; exit 1; fi

say "Checking this computer"
for t in node curl ollama python3; do command -v "$t" >/dev/null && ok "$t" || { bad "$t is missing"; exit 1; }; done
ollama list 2>/dev/null | grep -q 'phi-4-mini-heretic' && ok "TJ's local model" || bad "phi-4-mini-heretic is not installed: TJ mode will not answer"
free -h | awk '/^Mem:/ {print "     memory free for use: " $7 "  (close heavy apps before a call)"}'

say "Quick tests"
failed=0
for t in tjcall tjlock relay spec; do
  if timeout 150 node "tools/tests/$t.test.mjs" >/dev/null 2>&1; then ok "$t"; else bad "$t failed"; failed=1; fi
done
[ "$failed" = 0 ] || { bad "Stopping here. Tell Claude which test failed."; exit 1; }

if [ "$CHECK" = "--check" ]; then
  up "$APP/api/health" && ok "Kizzy is running" || ok "Kizzy is not running"
  say "Routes"; kizzy-relay --status
  echo; echo "Look only: nothing was changed or started."
  exit 0
fi

if [ -t 0 ]; then
  say "Vultr DeepSeek key"
  # Asked only once: a saved key is tried first (TJ, 2026-11-29). Nothing here prints it.
  if timeout 100 node --input-type=module -e '
    const byo = await import(process.cwd() + "/server/providers.mjs");
    if (!byo.keyOf("vultr-inference")) process.exit(2);
    try { await byo.complete(...byo.DEEPSEEK, [{ role: "user", content: "Reply with the word ready." }], { maxTokens: 400, signal: AbortSignal.timeout(90000) }); }
    catch { process.exit(1); }
  ' >/dev/null 2>&1; then
    ok "DeepSeek is connected with your saved key"
  else
    echo "No saved key worked. From console.vultr.com, Serverless, Inference. It will not show as you paste. Enter skips."
    read -rsp 'Key: ' KEY; echo
    if [ -n "$KEY" ]; then
      if KIZZY_KEY="$KEY" node --input-type=module -e '
        const byo = await import(process.cwd() + "/server/providers.mjs");
        try {
          await byo.connect("vultr-inference", process.env.KIZZY_KEY);
          const out = await byo.complete(...byo.DEEPSEEK, [{ role: "user", content: "Reply with the word ready." }], { maxTokens: 400, signal: AbortSignal.timeout(90000) });
          console.log("     DeepSeek answered:", out.trim().slice(0, 40) || "(empty)");
        } catch (e) { console.log("     " + String(e.message).replaceAll(process.env.KIZZY_KEY, "[key]").slice(0, 200)); process.exit(1); }
      '; then ok "DeepSeek is connected and the key is saved"; kizzy-relay --reset >/dev/null; else bad "DeepSeek did not answer. Kizzy still starts; show Claude the line above."; fi
      unset KEY
    fi
  fi

  say "Voice speed"
  echo "A faster small model answers about twice as soon in a laptop call, with simpler replies."
  read -rp 'Use the faster one? [y/N] ' FAST
  case "$FAST" in
    [Yy]*) mkdir -p data; echo 'dolphin3-qwen2.5-3b' > data/tj-call-model; ok "faster call model" ;;
    [Nn]*) rm -f data/tj-call-model; ok "Phi-4 for calls" ;;
    *) ok "left as it was" ;;
  esac
fi

say "Starting Kizzy"
up "$APP/api/health" && ./start.sh stop
sleep 2
if up "$APP/api/health"; then
  bad "An older Kizzy is still running. Click Bye Bebe (or restart the computer), then run this again."
  exit 1
fi
./start.sh || bad "start.sh reported a problem (see above and the logs folder)"
up "$APP/api/health" || { bad "Kizzy did not come up. Log: logs/kizzy.log"; exit 1; }
ok "Kizzy is up at $APP"
command -v xdg-open >/dev/null && xdg-open "$APP" >/dev/null 2>&1 &

say "Your turn"
cat <<'TEXT'
  1. In the page that opened, choose TJ.
  2. Press Hi Bebe in the Kizzy Live panel (free). The top bar Hi Bebe rents a server.
  3. Allow the microphone. Headphones help. Ready takes about half a minute.
TEXT
