#!/usr/bin/env bash
# Add a key from the terminal. The key stays hidden, and out of shell history and process lists.
#   ./add-key.sh            numbered menu
#   ./add-key.sh nvidia-nim | vultr | vultr-inference | jev | github | huggingface | ...
id="${1:-}"
if [ -z "$id" ]; then
  PS3="Type the number: "
  select pick in "NVIDIA NIM:nvidia-nim" "NVIDIA Enterprise:nvidia-enterprise" "Vultr GPU:vultr" "Vultr Inference:vultr-inference" \
      "JEV (TypeSafe):jev" "GitHub:github" "Hugging Face:huggingface" "Runway:runway" "OpenCode Go:opencode-go" "OpenCode Zen:opencode-zen" "OpenRouter (free models):openrouter" "Anthropic:anthropic"; do
    [ -n "$pick" ] && { id="${pick##*:}"; break; }
  done
  [ -n "$id" ] || exit 1
fi
if [ "$id" = github ]; then
  read -rsp "Paste your GitHub token, then press Enter (nothing will show): " key; echo
  if printf '%s' "$key" | gh auth login --hostname github.com --git-protocol https --with-token; then echo "SAVED: GitHub login updated"; else echo "NOT saved"; fi
  unset key; exit
fi
curl -sf -o /dev/null http://127.0.0.1:8099/ || { echo "The app is not running. Double-click Hi Baby first."; exit 1; }
read -rsp "Paste the key for $id, then press Enter (nothing will show): " key; echo
if [ "$id" = jev ]; then
  printf '%s' "$key" | python3 -c 'import json,sys; print(json.dumps({"jevKey": sys.stdin.read().strip()}))' \
    | curl -s --max-time 30 -H 'content-type: application/json' --data-binary @- http://127.0.0.1:8099/api/director/keys \
    | python3 -c 'import json,sys
try: d = json.load(sys.stdin)
except Exception: sys.exit("NOT saved: the app gave no answer")
print("SAVED: JEV key (stored, not yet checked with TypeSafe)" if d.get("ok") and d.get("jev") else "NOT saved: %s" % d.get("error"))'
  unset key; exit
fi
echo "Got ${#key} characters. Checking, this can take a minute..."
printf '%s' "$key" | python3 -c 'import json,sys; print(json.dumps({"id": sys.argv[1], "key": sys.stdin.read().strip()}))' "$id" \
  | curl -s --max-time 300 -H 'content-type: application/json' --data-binary @- http://127.0.0.1:8099/api/byo/connect \
  | python3 -c 'import json,sys
try: d = json.load(sys.stdin)
except Exception: sys.exit("NOT saved: the app gave no answer")
print(("SAVED: %s" % ("%s credits" % d["credits"] if "credits" in d else "%s models" % d["count"])) + (" (WARNING: %s)" % d["warning"] if d.get("warning") else "") if d.get("ok") else "NOT saved: %s" % d.get("error"))'
unset key
