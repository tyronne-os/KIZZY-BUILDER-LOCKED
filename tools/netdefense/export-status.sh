#!/usr/bin/env bash
# Kizzy network defense status export (WO-4 plan step 13, written 2026-12-01 23:30 CST).
# TJ installs a root-owned COPY at /usr/local/sbin/kizzy-netdefense-export and a systemd timer runs it every minute
# (tools/netdefense/INSTALL.md step 13). Root runs the copy, never this repo file, so nobody can edit what root runs.
# It only READS: ufw, the ARP table, service states, Suricata eve.json, CrowdSec decisions, arpwatch journal lines.
# It writes one file, ~nola2027/.local/share/kizzy/netdefense.json, owned by nola2027, replaced atomically.
# It never adds, removes or changes a firewall rule or a decision.
#   kizzy-netdefense-export            write the status file
#   kizzy-netdefense-export --dry-run  print the JSON instead of writing it (works without root, fewer fields)
set -uo pipefail

OWNER="nola2027"
OUT_DIR="/home/$OWNER/.local/share/kizzy"
OUT="$OUT_DIR/netdefense.json"
GATEWAY_IP="192.168.1.254"
GATEWAY_MAC="f8:9b:6e:7b:12:b1"
IFACE="wlo1"
EVE="/var/log/suricata/eve.json"
DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1

if [ "$DRY" -eq 0 ] && [ "$(id -u)" -ne 0 ]; then
  echo "Refusing: the status export reads root-only logs; the timer runs it as root (see tools/netdefense/INSTALL.md)." >&2
  exit 3
fi

work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
ufw status verbose > "$work/ufw.txt" 2>/dev/null || true
ip neigh show "$GATEWAY_IP" dev "$IFACE" > "$work/arp.txt" 2>/dev/null || true
for s in ufw arpwatch suricata crowdsec crowdsec-firewall-bouncer; do
  st="$(systemctl is-active "$s" 2>/dev/null)"
  if [ "$st" != "active" ] && systemctl list-units --state=active --no-legend --plain "$s@*" 2>/dev/null | grep -q .; then st="active"; fi
  printf '%s=%s\n' "$s" "${st:-unknown}"
done > "$work/services.txt"
[ -r "$EVE" ] && tail -n 20000 "$EVE" | grep '"event_type":"alert"' | tail -n 2000 > "$work/eve.json" || : > "$work/eve.json"
if command -v cscli >/dev/null 2>&1; then cscli decisions list -o json > "$work/decisions.json" 2>/dev/null || echo '[]' > "$work/decisions.json"; else echo '[]' > "$work/decisions.json"; fi
journalctl -t arpwatch -n 20 --no-pager -o short-iso > "$work/arpwatch.txt" 2>/dev/null || : > "$work/arpwatch.txt"

/usr/bin/python3 -I - "$work" "$OUT" "$DRY" "$OWNER" "$GATEWAY_MAC" <<'PY'
import json, os, sys, time, pwd
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
work, out, dry, owner, gw_mac = sys.argv[1], sys.argv[2], sys.argv[3] == "1", sys.argv[4], sys.argv[5]
def read(name):
    try:
        with open(os.path.join(work, name), encoding="utf-8", errors="replace") as f: return f.read()
    except OSError: return ""
now = datetime.now(timezone.utc)
central = now.astimezone(ZoneInfo("America/Chicago"))  # Central time, CST or CDT
ufw = read("ufw.txt")
services = dict(l.split("=", 1) for l in read("services.txt").split() if "=" in l)
arp = read("arp.txt")
alerts = []
for line in read("eve.json").splitlines():
    try: e = json.loads(line)
    except ValueError: continue
    if e.get("event_type") != "alert": continue
    a = e.get("alert") or {}
    alerts.append({"time": e.get("timestamp"), "src": e.get("src_ip"), "dest": e.get("dest_ip"), "dest_port": e.get("dest_port"),
                   "proto": e.get("proto"), "sid": a.get("signature_id"), "signature": a.get("signature"), "severity": a.get("severity")})
def ts(s):
    try: return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError: return None
hour = [a for a in alerts if ts(a["time"]) and now - ts(a["time"]) <= timedelta(hours=1)]
try: raw = json.loads(read("decisions.json") or "[]") or []
except ValueError: raw = []
decisions = []
for item in raw:
    for d in (item.get("decisions") if isinstance(item, dict) and "decisions" in item else [item]) or []:
        if isinstance(d, dict) and d.get("type", "ban") == "ban":
            decisions.append({"value": d.get("value"), "scenario": d.get("scenario") or item.get("scenario"), "duration": d.get("duration"), "origin": d.get("origin")})
doc = {
    "deployed": True,
    "generated": central.strftime("%Y-%m-%d %H:%M %Z"),
    "generatedEpoch": int(time.time()),
    "ufw": {"active": "Status: active" in ufw, "defaultIncoming": "deny" if "deny (incoming)" in ufw else ("allow" if "allow (incoming)" in ufw else "unknown"),
            "logging": (ufw.split("Logging:", 1)[1].splitlines()[0].strip() if "Logging:" in ufw else "unknown")},
    "arpPin": {"gateway": "192.168.1.254", "mac": gw_mac, "permanent": "PERMANENT" in arp and gw_mac in arp.lower()},
    "services": services,
    "suricata": {"alertsLastHour": len(hour), "recent": alerts[-20:]},
    "crowdsec": {"bans": len(decisions), "decisions": decisions[:50]},
    "arpwatch": read("arpwatch.txt").splitlines()[-20:],
}
text = json.dumps(doc, indent=1)
if dry:
    print(text); sys.exit(0)
pw = pwd.getpwnam(owner)
d = os.path.dirname(out)
os.makedirs(d, mode=0o755, exist_ok=True)
tmp = os.path.join(d, ".netdefense.json.%d" % os.getpid())
fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o644)
with os.fdopen(fd, "w") as f: f.write(text + "\n")
os.chown(tmp, pw.pw_uid, pw.pw_gid, follow_symlinks=False)
os.replace(tmp, out)
PY
