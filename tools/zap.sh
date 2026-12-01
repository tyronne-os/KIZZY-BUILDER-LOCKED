#!/usr/bin/env bash
# ZAP: pick a live outside connection by number; it is cut, its program ended, and the address blocked both ways.
#   sudo bash tools/zap.sh            pick from the live list
#   sudo bash tools/zap.sh 1.2.3.4    zap that address directly
#   sudo bash tools/zap.sh list       show what has been zapped
#   sudo bash tools/zap.sh undo 1.2.3.4   unblock it
# Evidence for every zap is kept in /home/nola2027/zap-evidence/.
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
EV=/home/nola2027/zap-evidence; mkdir -p "$EV"; chown nola2027: "$EV"
LOG="$EV/zaps.log"
# Never zap these: your router, this laptop, and the services Kizzy and Claude run on.
SAFE='^(127\.|192\.168\.1\.254$|::1|160\.79\.104\.)'
owner() { curl -s -m 6 "https://ipinfo.io/$1/json" | python3 -c 'import sys,json
try: d=json.load(sys.stdin); print(f"{d.get(\"org\",\"?\")} | {d.get(\"city\",\"\")} {d.get(\"region\",\"\")} {d.get(\"country\",\"\")}")
except Exception: print("?")'; }

case "$1" in
  list) [ -s "$LOG" ] && cat "$LOG" || echo "Nothing zapped yet."; echo; ufw status | grep -i "zap" || true; exit;;
  undo) [ -n "$2" ] || { echo "Use: zap.sh undo ADDRESS"; exit 1; }
        while ufw status numbered | grep -q "$2"; do n=$(ufw status numbered | grep "$2" | head -1 | sed -E 's/^\[ *([0-9]+)\].*/\1/'); yes | ufw delete "$n" >/dev/null; done
        echo "$(date '+%F %T %Z')  UNBLOCKED $2" >> "$LOG"; echo "Unblocked $2."; exit;;
esac

pick="$1"
if [ -z "$pick" ]; then
  mapfile -t rows < <(ss -Htunp | awk '{print $1, $2, $6, $7}' | while read -r net st peer proc; do
      ip=${peer%:*}; ip=${ip#[}; ip=${ip%]}; port=${peer##*:}
      [[ "$ip" =~ $SAFE || "$ip" == "*" || -z "$ip" ]] && continue
      prog=$(echo "$proc" | grep -o '(("[^"]*' | head -1 | cut -c4-); pid=$(echo "$proc" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
      echo "$ip|$port|${prog:-?}|${pid:-?}|$net $st"; done | sort -u -t'|' -k1,1)
  [ ${#rows[@]} -gt 0 ] || { echo "No outside connections right now."; exit 0; }
  echo "Live outside connections:"
  i=1; for r in "${rows[@]}"; do IFS='|' read -r ip port prog pid st <<<"$r"; printf "%2d) %-16s port %-5s %-16s pid %-7s %s\n" $i "$ip" "$port" "$prog" "$pid" "$(owner "$ip")"; i=$((i+1)); done
  read -rp "Number to ZAP (Enter to cancel): " n
  [[ "$n" =~ ^[0-9]+$ ]] && [ "$n" -ge 1 ] && [ "$n" -le ${#rows[@]} ] || { echo "Cancelled."; exit 0; }
  IFS='|' read -r pick port prog pid st <<<"${rows[$((n-1))]}"
fi
[[ "$pick" =~ ^[0-9a-fA-F:.]+$ ]] || { echo "Not an address: $pick"; exit 1; }
[[ "$pick" =~ $SAFE ]] && { echo "$pick is on the never-zap list (router, laptop or Claude). Not zapped."; exit 1; }

stamp=$(date '+%Y%m%d-%H%M%S'); who=$(owner "$pick")
read -rp "ZAP $pick ($who)? It will be blocked until you undo it. Type zap: " ok
[ "$ok" = zap ] || { echo "Cancelled."; exit 0; }

# 1. Evidence first: what is connected, which programs, and 10 seconds of its traffic.
{ echo "ZAP $pick  $who  $(date '+%F %T %Z')"; echo; ss -tunp | grep -F "$pick"; echo
  for p in $(ss -Htunp | grep -F "$pick" | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u); do
    echo "--- pid $p"; ps -o pid,ppid,user,lstart,cmd -p "$p"; echo "exe: $(readlink /proc/$p/exe)"; echo "cwd: $(readlink /proc/$p/cwd)"; done
} > "$EV/$stamp-$pick.txt" 2>&1
command -v tcpdump >/dev/null && timeout 10 tcpdump -n -i any -w "$EV/$stamp-$pick.pcap" host "$pick" >/dev/null 2>&1 &

# 2. Block it both ways, ahead of every other rule.
ufw --force enable >/dev/null
ufw insert 1 deny from "$pick" comment "zap $stamp" >/dev/null
ufw insert 1 deny out to "$pick" comment "zap $stamp" >/dev/null

# 3. Cut the live connections, then end the programs behind them.
ss -K dst "$pick" >/dev/null 2>&1
for p in $(ss -Htunp | grep -F "$pick" | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u) ${pid:+$pid}; do
  [[ "$p" =~ ^[0-9]+$ ]] || continue
  name=$(cat /proc/$p/comm 2>/dev/null)
  case "$name" in gnome-shell|systemd*|claude*|Xwayland|NetworkManager) echo "Kept $name (pid $p) running: ending it would close your desktop or this session.";;
    *) kill -TERM "$p" 2>/dev/null && echo "Ended $name (pid $p).";; esac
done
wait
chown -R nola2027: "$EV"
echo "$(date '+%F %T %Z')  ZAPPED $pick  $who  evidence $EV/$stamp-$pick.txt" >> "$LOG"
command -v notify-send >/dev/null && sudo -u nola2027 DBUS_SESSION_BUS_ADDRESS=unix:path=/run/user/1000/bus notify-send -u critical "ZAPPED $pick" "$who" 2>/dev/null
echo "ZAPPED $pick ($who). Blocked both ways. Evidence: $EV/$stamp-$pick.txt"
