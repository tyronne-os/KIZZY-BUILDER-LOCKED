#!/usr/bin/env bash
# Shows who changed or deleted files in the watched folders, and what Claude ran, for a period.
#   tools/who-changed.sh            today
#   tools/who-changed.sh 1h         the last hour (or 30m, 2d)
#   tools/who-changed.sh 2026-12-01 that day
since=${1:-today}
case "$since" in
  *m) s=$(date -d "-${since%m} min" '+%m/%d/%Y %H:%M:%S');;
  *h) s=$(date -d "-${since%h} hour" '+%m/%d/%Y %H:%M:%S');;
  *d) s=$(date -d "-${since%d} day" '+%m/%d/%Y %H:%M:%S');;
  today) s=today;;
  *) s=$(date -d "$since" '+%m/%d/%Y 00:00:00');;
esac
echo "== Files changed or deleted (program that did it) since $since"
if command -v ausearch >/dev/null; then
  sudo ausearch -k kizzy-watch -k kizzy-delete -ts $s -i 2>/dev/null | python3 -c '
import sys, re
for ev in sys.stdin.read().split("----"):
    t = re.search(r"msg=audit\(([^)]+)\)", ev); sc = re.search(r"syscall=(\w+)", ev)
    exe = re.search(r" exe=(\S+)", ev); pid = re.search(r" ppid=(\d+) pid=(\d+)", ev); who = re.search(r" auid=(\S+)", ev)
    names = [n for n in re.findall(r"name=(\S+)", ev) if n not in ("(null)",) and "/" in n]
    if not (t and sc and names): continue
    act = {"unlink":"DELETE","unlinkat":"DELETE","rmdir":"DELETE DIR","rename":"RENAME","renameat":"RENAME","renameat2":"RENAME"}.get(sc.group(1), "WRITE")
    print(f"{t.group(1)[:19]}  {act:10} {names[-1]}  <- {exe.group(1) if exe else \"?\"} (pid {pid.group(2) if pid else \"?\"}, parent {pid.group(1) if pid else \"?\"}, user {who.group(1) if who else \"?\"})")
' | sort -u | grep -vE "/\.git/(objects|index|ORIG_HEAD|FETCH_HEAD|logs)|graphify-out/|~$|\.swp" 
else
  echo "(not recording yet: run  sudo bash tools/watch-changes.sh)"
fi
echo; echo "== What Claude ran or edited since $since"
if [ "$s" = today ]; then day=$(date +%F); else day=$(date -d "$s" '+%F %T'); fi
awk -F'\t' -v d="$day" '$1 >= d' /home/nola2027/claude-activity.log 2>/dev/null | cut -f1,3,4,6 | cut -c1-200
