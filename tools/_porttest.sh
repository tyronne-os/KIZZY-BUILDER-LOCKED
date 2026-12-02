#!/bin/bash
cd ~/KIZZY-BUILDER-LOCKED
KIZZY_PORT=8104 node server/server.mjs > /tmp/s8104.log 2>&1 &
PID=$!
sleep 4
echo "--- css gzip"
ET=$(curl -s -D- -o /tmp/css.gz -H 'Accept-Encoding: gzip' http://127.0.0.1:8104/style.css | tee /dev/stderr | grep -i '^etag:' | tr -d '\r' | cut -d' ' -f2)
ls -l /tmp/css.gz | awk '{print "gz bytes", $5}'
echo "--- raw size"
curl -s -o /dev/null -w '%{size_download}\n' http://127.0.0.1:8104/style.css
echo "--- 304 check"
curl -s -o /dev/null -w '%{http_code}\n' -H 'Accept-Encoding: gzip' -H "If-None-Match: $ET" http://127.0.0.1:8104/style.css
echo "--- pages"
for p in / /index.html /studio.html /app.js /kizzy-agent.js; do printf '%s ' "$p"; curl -s -o /dev/null -w '%{http_code} %{size_download}\n' -H 'Accept-Encoding: gzip' http://127.0.0.1:8104$p; done
echo "--- gz content sanity"
gunzip -c /tmp/css.gz | head -c 60; echo
grep -c '' /tmp/s8104.log
kill $PID 2>/dev/null || true
