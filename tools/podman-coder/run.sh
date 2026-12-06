#!/usr/bin/env bash
# Quick-run the uncensored coder container (2026-11-30 CST)
# Requires the image to be built first: bash build.sh
set -euo pipefail

IMAGE="kizzy-coder:latest"
NAME="kizzy-coder"

# stop any existing instance
podman rm -f "$NAME" 2>/dev/null || true

echo "Starting $NAME on port 11435..."
podman run -d --name "$NAME" -p 11435:11434 "$IMAGE"

echo "Waiting for Ollama to be ready..."
for i in $(seq 1 20); do
  if curl -sf http://localhost:11435/api/tags >/dev/null 2>&1; then
    echo "Ready. Models available:"
    curl -s http://localhost:11435/api/tags | python3 -c "import sys,json; [print(' ',m['name']) for m in json.load(sys.stdin).get('models',[])]"
    exit 0
  fi
  sleep 2
done
echo "Timeout — check: podman logs $NAME"
