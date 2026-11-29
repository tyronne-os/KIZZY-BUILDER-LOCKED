#!/usr/bin/env bash
# Switch back to Claude when its limit ends.
#   kizzy-back               asks for the reset time (as Claude shows it, e.g. 4:30 pm)
#   kizzy-back "4:30 pm"     sets it directly
#   kizzy-back --now         what runs at that time
set -uo pipefail
ROOT="$(dirname "$(readlink -f "$0")")/.."
if [ "${1:-}" = "--now" ]; then
  pkill -f 'tools/relay.mjs' 2>/dev/null; pkill -f 'bin/kizzy-relay' 2>/dev/null
  (cd "$ROOT" && "$HOME/.local/bin/kizzy-version") >/dev/null 2>&1
  msg="Claude's limit has reset. Kizzy's relay is stopped and the work is saved. Go back to your Claude chat and type: continue"
  command -v notify-send >/dev/null && notify-send -u critical "Back to Claude" "$msg"
  command -v zenity >/dev/null && zenity --info --width=420 --title="Back to Claude" --text="$msg" >/dev/null 2>&1
  echo "$msg"; exit 0
fi
when="${1:-}"
if [ -z "$when" ]; then
  if command -v zenity >/dev/null && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
    when=$(zenity --entry --title="Claude's limit" --text="When does it reset? Type it as Claude shows it, for example 4:30 pm" 2>/dev/null) || exit 0
  else read -rp "When does Claude's limit reset (e.g. 4:30 pm)? " when; fi
fi
at=$(date -d "$when" +%s 2>/dev/null) || { echo "I could not read that time: $when"; exit 1; }
[ "$at" -le "$(date +%s)" ] && at=$((at + 86400))
systemctl --user stop kizzy-back.timer >/dev/null 2>&1
systemctl --user reset-failed kizzy-back.service >/dev/null 2>&1
systemd-run --user --quiet --unit=kizzy-back --on-calendar="$(date -d "@$at" '+%Y-%m-%d %H:%M:%S')" \
  --setenv=DISPLAY="${DISPLAY:-}" --setenv=WAYLAND_DISPLAY="${WAYLAND_DISPLAY:-}" --setenv=DBUS_SESSION_BUS_ADDRESS="${DBUS_SESSION_BUS_ADDRESS:-}" \
  "$(readlink -f "$0")" --now || { echo "Could not set the timer."; exit 1; }
echo "Set. At $(date -d "@$at" '+%-I:%M %p') the relay stops, your work is saved and you are told to return to Claude."
