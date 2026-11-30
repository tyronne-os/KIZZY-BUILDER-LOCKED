#!/usr/bin/env bash
# Jekyll burn script (TJ, 2026-11-30 CST)
# Wipes a running Dr. Jekyll instance via the Kizzy server.
# Usage: ./tools/jekyll-burn.sh <instance_id>
# The UI's BURN SESSION button calls /api/jekyll/burn automatically.
# Use this script for manual or cron-triggered cleanup.

set -euo pipefail

INSTANCE_ID="${1:-}"
SERVER="${JEKYLL_SERVER:-http://127.0.0.1:3000}"

if [[ -z "$INSTANCE_ID" ]]; then
  echo "Usage: jekyll-burn.sh <instance_id>"
  echo "  or:  JEKYLL_INSTANCE_ID=xxx jekyll-burn.sh"
  INSTANCE_ID="${JEKYLL_INSTANCE_ID:-}"
  [[ -z "$INSTANCE_ID" ]] && exit 1
fi

echo "[jekyll-burn] $(date '+%Y-%m-%d %H:%M:%S CST') — destroying $INSTANCE_ID"
curl -sf -X POST "$SERVER/api/jekyll/burn" \
  -H "content-type: application/json" \
  -d "{\"instance_id\":\"$INSTANCE_ID\"}" | jq .

echo "[jekyll-burn] done — instance destroyed, session wiped."
