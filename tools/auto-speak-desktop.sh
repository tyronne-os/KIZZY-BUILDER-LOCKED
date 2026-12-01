#!/usr/bin/env bash
# auto-speak-desktop.sh
# Watches the Claude desktop app and clicks the speak/audio button
# whenever a new assistant message finishes streaming.
# Requires: xdotool, wmctrl, imagemagick (for screenshot diff)
#
# Usage:  bash tools/auto-speak-desktop.sh
# Stop:   Ctrl+C

SETTLE_SECS=2          # seconds of quiet before we try to click
POLL_MS=800            # polling interval in ms
SPEAKER_LABEL="Read aloud"   # aria-label text on the button (adjust if different)

# xdotool key sequence approach: find the Claude window, then use
# accessibility shortcuts to trigger TTS.
# Claude desktop supports keyboard shortcut for TTS if configured;
# as fallback we find the button by image position.

find_claude_window() {
  wmctrl -l | grep -i "Claude" | awk '{print $1}' | head -1
}

click_speak_button() {
  local wid
  wid=$(find_claude_window)
  if [[ -z "$wid" ]]; then
    echo "[auto-speak] Claude window not found"
    return 1
  fi

  # Focus the window
  wmctrl -ia "$wid"
  sleep 0.2

  # Try xdotool to find a button with the speak label via AT-SPI / accessibility
  # This works when the app exposes accessibility tree (Electron apps usually do)
  local btn_id
  btn_id=$(xdotool search --name "$SPEAKER_LABEL" --onlyvisible 2>/dev/null | head -1)
  if [[ -n "$btn_id" ]]; then
    xdotool click "$btn_id"
    echo "[auto-speak] clicked speak button via xdotool"
    return 0
  fi

  # Fallback: use screenshot + template matching to find the speaker icon
  # Save a screenshot of the Claude window
  local tmpdir="/tmp/kizzy-autospeak"
  mkdir -p "$tmpdir"
  import -window "$wid" "$tmpdir/screen.png" 2>/dev/null

  # Match against a stored template of the speaker icon (create with:
  #   import -window <wid> -crop 32x32+X+Y template-speak.png
  # Then save as tools/template-speak.png)
  local tmpl="$(dirname "$0")/template-speak.png"
  if [[ -f "$tmpl" ]]; then
    local coords
    coords=$(python3 -c "
import sys
try:
    from PIL import Image
    import numpy as np
    screen = np.array(Image.open('$tmpdir/screen.png').convert('RGB'))
    tmpl   = np.array(Image.open('$tmpl').convert('RGB'))
    th, tw = tmpl.shape[:2]
    sh, sw = screen.shape[:2]
    best_score = 1e9; best_x = best_y = -1
    step = 4
    for y in range(0, sh - th, step):
        for x in range(0, sw - tw, step):
            diff = screen[y:y+th, x:x+tw].astype(int) - tmpl.astype(int)
            score = (diff**2).mean()
            if score < best_score:
                best_score = score; best_x = x + tw//2; best_y = y + th//2
    if best_score < 1000:
        print(f'{best_x} {best_y}')
except Exception as e:
    sys.exit(1)
" 2>/dev/null)
    if [[ -n "$coords" ]]; then
      local cx cy
      read -r cx cy <<< "$coords"
      xdotool mousemove --window "$wid" "$cx" "$cy" click 1
      echo "[auto-speak] clicked speak button via template match at $cx,$cy"
      return 0
    fi
  fi

  echo "[auto-speak] could not locate speak button — save a template: see tools/auto-speak-desktop.sh"
  return 1
}

echo "[Kizzy Auto-Speak Desktop] watching for new Claude responses..."
echo "  Stop with Ctrl+C"
echo ""

LAST_HASH=""
while true; do
  sleep "$(echo "scale=3; $POLL_MS/1000" | bc)"

  # Grab text from the Claude window and hash it to detect changes
  wid=$(find_claude_window)
  if [[ -z "$wid" ]]; then
    continue
  fi

  # Use xdotool getactivewindow + xdotool type trick or just screenshot-diff
  # Simpler: watch the window title or pipe xwininfo for size changes
  HASH=$(xdotool getwindowgeometry "$wid" 2>/dev/null | md5sum)

  if [[ "$HASH" != "$LAST_HASH" ]]; then
    LAST_HASH="$HASH"
    sleep "$SETTLE_SECS"
    # Only click if Claude window exists and something changed
    click_speak_button
  fi
done
