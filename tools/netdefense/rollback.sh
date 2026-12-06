#!/usr/bin/env bash
# Kizzy network defense rollback, plan step 14 (WO-4, written 2026-12-01 23:20 CST).
#   bash tools/netdefense/rollback.sh --dry-run   prints every command, changes nothing
#   (as root) bash tools/netdefense/rollback.sh   undoes the baseline, the ARP pin, Suricata, CrowdSec and the status timer
# It leaves ufw enabled with default deny incoming: that was already on before this work.
# Packages are stopped and disabled, not removed. It refuses to change anything unless run as root.
set -uo pipefail

DRY=0
[ "${1:-}" = "--dry-run" ] && DRY=1
run() { printf '  $ %s\n' "$*"; if [ "$DRY" -eq 0 ]; then "$@" || true; fi; }

if [ "$DRY" -eq 0 ] && [ "$(id -u)" -ne 0 ]; then
  echo "Refusing: rollback changes system settings and must be run as root by TJ (see tools/netdefense/INSTALL.md)." >&2
  exit 3
fi
printf '[%s] rollback%s\n' "$(TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z')" "$([ "$DRY" -eq 1 ] && echo ' DRY RUN, nothing changes')"

run systemctl disable --now kizzy-netdefense-export.timer
run rm -f /etc/systemd/system/kizzy-netdefense-export.timer /etc/systemd/system/kizzy-netdefense-export.service /usr/local/sbin/kizzy-netdefense-export
run systemctl disable --now crowdsec-firewall-bouncer crowdsec suricata arpwatch
run nft delete table ip crowdsec
run nft delete table ip6 crowdsec6
run ip neigh del 192.168.1.254 dev wlo1
run rm -f /etc/NetworkManager/dispatcher.d/90-pin-gateway
run rm -f /etc/sysctl.d/90-kizzy-net.conf
run sysctl --system
run systemctl daemon-reload
echo "Rollback finished. ufw stays on with default deny incoming. Check: bash tools/netdefense/inspect.sh"
