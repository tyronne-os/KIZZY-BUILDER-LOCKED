#!/usr/bin/env bash
# attach-loft.sh — point Kizzy's Lite engine at a live Vultr Loft Gradio app and render.
#
# Usage:
#   bash tools/attach-loft.sh <URL>            # e.g. http://127.0.0.1:18786  or https://xxx.trycloudflare.com
#   bash tools/attach-loft.sh <URL> --render   # also fire a render through the running Kizzy server
#
# It verifies the Gradio app answers at /gradio_api/info, then POSTs the URL into
# settings.providers.beryl.liteUrl (live — the server keeps settings in memory and
# POST /api/settings updates it without a restart).
set -euo pipefail

URL="${1:-}"; shift || true
RENDER=0
for a in "$@"; do [ "$a" = "--render" ] && RENDER=1; done
[ -z "$URL" ] && { echo "usage: bash tools/attach-loft.sh <URL> [--render]"; exit 2; }
URL="${URL%/}"
KIZZY="${KIZZY:-http://127.0.0.1:8099}"
PROMPT="${PROMPT:-Kizzy, a warm selfless co-founder speaking to camera, natural pauses, soft smile, genuine emotional presence, soft window light, 35mm lens}"

echo "== 1. checking Gradio app at $URL =="
code=$(curl -s -o /tmp/loft_info.json -w '%{http_code}' -m 20 "$URL/gradio_api/info" || true)
echo "   /gradio_api/info -> HTTP $code"
if [ "$code" != "200" ]; then
  # try root, report what we saw
  rc=$(curl -s -o /dev/null -w '%{http_code}' -m 10 "$URL/" || true)
  echo "   / -> HTTP $rc"
  echo "!! Not a reachable Gradio app. If the Loft app binds 127.0.0.1:7860 on the instance,"
  echo "   open a tunnel first:  ssh -N -L 18786:127.0.0.1:7860 root@<INSTANCE_IP>"
  echo "   then re-run:          bash tools/attach-loft.sh http://127.0.0.1:18786"
  exit 1
fi
python3 - <<'PY' || true
import json
d=json.load(open('/tmp/loft_info.json'))
names=list((d.get('named_endpoints') or {}).keys())
print("   endpoints:", names[:12])
print("   'generate' present:", any(n.endswith('/generate') for n in names))
PY

echo "== 2. setting settings.providers.beryl.liteUrl (live) =="
curl -s -X POST "$KIZZY/api/settings" -H 'content-type: application/json' \
  -d "{\"providers\":{\"beryl\":{\"liteUrl\":\"$URL\"}}}" -o /tmp/kz_settings.json -w '   POST /api/settings -> HTTP %{http_code}\n'
python3 - <<'PY' || true
import json
d=json.load(open('/tmp/kz_settings.json'))
print("   liteUrl now:", (d.get('providers',{}).get('beryl',{}) or {}).get('liteUrl'))
PY

if [ "$RENDER" = "1" ]; then
  echo "== 3. firing a Lite render =="
  curl -s -X POST "$KIZZY/api/diffusion/long" -H 'content-type: application/json' \
    -d "{\"prompt\":\"$PROMPT\",\"engine\":\"lite\",\"ratio\":\"16:9\",\"seconds\":5,\"seed\":-1,\"project\":\"default\"}" \
    -o /tmp/kz_render.json -w '   POST /api/diffusion/long -> HTTP %{http_code}\n'
  head -c 400 /tmp/kz_render.json; echo
fi

echo "== done =="
echo "Now in the studio: click Render (Lite), or watch the stage — the avatar lands there."
