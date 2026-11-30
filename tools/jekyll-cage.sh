#!/usr/bin/env bash
# jekyll-cage.sh — drop a file into an air-gapped Podman container and get output back
# No windows, no doors: --network none, read-only mount, auto-destroyed after run.
#
# Usage:
#   ./tools/jekyll-cage.sh <file>              # run the file, print stdout
#   ./tools/jekyll-cage.sh <file> <arg> ...    # pass args to the file
#   CAGE_IMAGE=python:3.12-slim ./tools/jekyll-cage.sh myscript.py
#
# The file is copied into /cage/ inside the container (read-only bind).
# No internet, no host FS, no persistent state — everything burns on exit.
#
# TJ, 2026-11-30 CST — Beryl Labs Dr. Jekyll

set -euo pipefail

FILE="${1:-}"
if [[ -z "$FILE" || ! -f "$FILE" ]]; then
  echo "[cage] Usage: jekyll-cage.sh <file> [args...]"
  exit 1
fi
shift || true

ABS="$(realpath "$FILE")"
BASENAME="$(basename "$ABS")"
EXT="${BASENAME##*.}"

# Pick runtime by extension
case "$EXT" in
  py)       CMD="python3 /cage/$BASENAME $*" ; IMAGE="${CAGE_IMAGE:-python:3.12-slim}" ;;
  js|mjs)   CMD="node /cage/$BASENAME $*"    ; IMAGE="${CAGE_IMAGE:-node:22-slim}" ;;
  sh|bash)  CMD="bash /cage/$BASENAME $*"    ; IMAGE="${CAGE_IMAGE:-debian:bookworm-slim}" ;;
  rb)       CMD="ruby /cage/$BASENAME $*"    ; IMAGE="${CAGE_IMAGE:-ruby:3.3-slim}" ;;
  *)        CMD="/cage/$BASENAME $*"          ; IMAGE="${CAGE_IMAGE:-debian:bookworm-slim}" ;;
esac

CONTAINER="cage-$(date +%s)-$$"
echo "[cage] $(date '+%Y-%m-%d %H:%M:%S CST') — running $BASENAME in $IMAGE"
echo "[cage] network: none | filesystem: read-only drop zone | auto-destroy: yes"
echo ""

# Pull image if not present (needs internet — happens before cage is raised)
podman image exists "$IMAGE" 2>/dev/null || {
  echo "[cage] pulling image $IMAGE (one-time, needs internet) …"
  podman pull "$IMAGE"
}

# Run fully isolated:
#   --network none       — no outbound, no DNS, no internet
#   --read-only          — container root FS is read-only
#   --tmpfs /tmp         — allow writes only to /tmp (RAM, wiped on exit)
#   --volume …:ro        — file is a read-only bind; nothing else from host
#   --rm                 — destroy container on exit
#   --security-opt no-new-privileges — no privilege escalation
podman run \
  --name "$CONTAINER" \
  --network none \
  --read-only \
  --tmpfs /tmp:rw,size=256m,mode=1777 \
  --volume "$ABS":/cage/"$BASENAME":ro,z \
  --security-opt no-new-privileges \
  --rm \
  --workdir /tmp \
  "$IMAGE" \
  sh -c "$CMD"

echo ""
echo "[cage] done — container destroyed, no residue."
