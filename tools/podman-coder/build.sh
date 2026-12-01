#!/usr/bin/env bash
# Build the uncensored-coder Podman container (2026-11-30 CST)
# Copies your two local Ollama models into the image so it runs fully offline.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
OLLAMA_STORE=/usr/share/ollama/.ollama/models
DEST="$SCRIPT_DIR/models"
IMAGE="kizzy-coder:latest"

echo "=== Uncensored Coder Container Build ==="
echo "Models baking in: dolphin3-qwen2.5-3b + phi-4-mini-heretic"
echo ""

# -- copy the two models out of the Ollama store into the build context --
echo "[1/4] Exporting model blobs..."
mkdir -p "$DEST/blobs" "$DEST/manifests"

# dolphin3-qwen2.5-3b
DOLPHIN_BLOB="sha256-0cb1908c5f444e1dc2c5b5619d62ac4957a22ad39cd42f2d0b48e2d8b1c358ab"
# phi-4-mini-heretic
PHI_BLOB="sha256-b00b34ef0d742b4b162d960f96c67108e81735de68c065870e1df82ce030d53d"

for BLOB in "$DOLPHIN_BLOB" "$PHI_BLOB"; do
  SRC="$OLLAMA_STORE/blobs/$BLOB"
  if [ ! -f "$SRC" ]; then
    echo "ERROR: blob not found at $SRC"
    echo "Make sure Ollama is running and both models are pulled."
    exit 1
  fi
  echo "  copying $BLOB ($(du -sh "$SRC" | cut -f1))..."
  cp "$SRC" "$DEST/blobs/$BLOB"
done

# copy manifests for both models
echo "[2/4] Copying manifests..."
for M in "library/dolphin3-qwen2.5-3b/latest" "library/phi-4-mini-heretic/latest"; do
  SRC="$OLLAMA_STORE/manifests/registry.ollama.ai/$M"
  if [ -f "$SRC" ]; then
    mkdir -p "$DEST/manifests/registry.ollama.ai/$(dirname $M)"
    cp "$SRC" "$DEST/manifests/registry.ollama.ai/$M"
  fi
done

echo "[3/4] Building image ($IMAGE)..."
podman build -t "$IMAGE" -f "$SCRIPT_DIR/Containerfile" "$SCRIPT_DIR"
echo ""
echo "[4/4] Done. Run with:"
echo ""
echo "  podman run -d --rm --name kizzy-coder -p 11435:11434 $IMAGE"
echo ""
echo "Then call it:"
echo "  curl http://localhost:11435/api/generate -d '{\"model\":\"dolphin3-qwen2.5-3b\",\"prompt\":\"write a python hello world\",\"stream\":false}'"
echo "  curl http://localhost:11435/api/generate -d '{\"model\":\"phi-4-mini-heretic\",\"prompt\":\"write a python hello world\",\"stream\":false}'"
echo ""
echo "Port 11435 so it does not collide with your local Ollama on 11434."
