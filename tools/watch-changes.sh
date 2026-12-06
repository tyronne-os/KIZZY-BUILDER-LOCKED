#!/usr/bin/env bash
# Records every create, change, delete and rename in TJ's project folders, with the time, program and user.
#   sudo bash tools/watch-changes.sh          install and start (safe to run again)
#   sudo bash tools/watch-changes.sh off      stop watching (the records stay)
# Read the records with: tools/who-changed.sh
set -e
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
H=/home/nola2027
RULES=/etc/audit/rules.d/kizzy-watch.rules
if [ "$1" = off ]; then rm -f "$RULES"; augenrules --load >/dev/null 2>&1 || true; echo "Watching stopped."; exit 0; fi
command -v auditctl >/dev/null || { apt-get install -y auditd >/dev/null; }
{
  echo "## Kizzy project watch (added $(date '+%F %H:%M %Z'))"
  for d in "$H/KIZZY-BUILDER-LOCKED" "$H/lulu-inception" "$H/Documents/kizzy" "$H/.config/kizzy" "$H/.claude"; do
    [ -d "$d" ] && echo "-w $d -p wa -k kizzy-watch"
  done
  # Every delete and rename by TJ's user anywhere in the home folder, so nothing outside the list goes unseen.
  echo "-a always,exit -F arch=b64 -S unlink,unlinkat,rename,renameat,renameat2,rmdir -F dir=$H -F auid=1000 -k kizzy-delete"
} > "$RULES"
systemctl enable --now auditd >/dev/null 2>&1
augenrules --load >/dev/null
# The record of Claude's own commands can be added to but not edited or emptied.
touch "$H/claude-activity.log"; chown nola2027: "$H/claude-activity.log"; chattr +a "$H/claude-activity.log" 2>/dev/null || true
echo "Watching:"; auditctl -l | grep -E "kizzy-(watch|delete)"
