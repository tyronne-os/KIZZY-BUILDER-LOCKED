#!/usr/bin/env bash
# Kizzy network defense: read-only inspection (WO-4, written 2026-12-01 23:15 CST).
# Runs without root. Changes nothing. Prints the exposure sections from docs/NETWORK_DEFENSE_2026-12.md.
#   bash tools/netdefense/inspect.sh            print every section
#   bash tools/netdefense/inspect.sh --verify   exit 0 only when every defense layer is active; names each missing layer
set -u

GATEWAY_IP="192.168.1.254"
GATEWAY_MAC="f8:9b:6e:7b:12:b1"
SELF_IP="192.168.1.79"
IFACE="wlo1"

have() { command -v "$1" >/dev/null 2>&1; }
section() { printf '\n== %s ==\n' "$1"; }
conf_val() { grep -E "^$2=" "$1" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"'; }

ufw_enabled() { [ "$(conf_val /etc/ufw/ufw.conf ENABLED)" = "yes" ]; }
ufw_drop() { [ "$(conf_val /etc/default/ufw DEFAULT_INPUT_POLICY)" = "DROP" ]; }
arp_pinned() { ip neigh show "$GATEWAY_IP" dev "$IFACE" 2>/dev/null | grep -qi "lladdr $GATEWAY_MAC .*PERMANENT"; }
unit_active() {
  # active if the unit, or any instance of a template (arpwatch@wlo1), is active
  systemctl is-active --quiet "$1" 2>/dev/null && return 0
  systemctl list-units --state=active --no-legend --plain "$1@*" 2>/dev/null | grep -q .
}

verify() {
  local missing=0
  check() { if "$2"; then printf 'OK       %s\n' "$1"; else printf 'MISSING  %s\n' "$1"; missing=$((missing + 1)); fi; }
  ufw_layer() { ufw_enabled && ufw_drop && unit_active ufw; }
  arpwatch_layer() { unit_active arpwatch; }
  suricata_layer() { unit_active suricata; }
  crowdsec_layer() { unit_active crowdsec; }
  bouncer_layer() { unit_active crowdsec-firewall-bouncer; }
  echo "Kizzy network defense verify, $(TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z')"
  check "ufw enabled, default incoming DROP" ufw_layer
  check "gateway $GATEWAY_IP ARP entry pinned (permanent, $GATEWAY_MAC)" arp_pinned
  check "arpwatch active" arpwatch_layer
  check "suricata active" suricata_layer
  check "crowdsec active" crowdsec_layer
  check "crowdsec-firewall-bouncer (nftables) active" bouncer_layer
  if [ "$(conf_val /etc/ufw/ufw.conf LOGLEVEL)" != "medium" ]; then
    echo "NOTE     ufw logging is '$(conf_val /etc/ufw/ufw.conf LOGLEVEL)', plan wants medium (scan log for CrowdSec)"
  fi
  if [ "$missing" -eq 0 ]; then echo "All layers active."; return 0; fi
  echo "$missing layer(s) missing. TJ: see tools/netdefense/INSTALL.md."
  return 1
}

if [ "${1:-}" = "--verify" ]; then verify; exit $?; fi

echo "Kizzy network defense inspection, $(TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z') (no root, read-only)"

section "TCP listeners (anything not on 127.0.0.0/8 or ::1 is reachable from the Wi-Fi)"
ss -ltnH 2>/dev/null | awk '{print $4}' | sort -u
section "UDP listeners reachable from the LAN"
ss -lunH 2>/dev/null | awk '{print $4}' | grep -E '^(0\.0\.0\.0|\[::\]|\*|192\.168\.)' | sort -u || echo "(none)"

section "Firewall (ufw config files)"
grep -E '^(ENABLED|LOGLEVEL)' /etc/ufw/ufw.conf 2>/dev/null || echo "/etc/ufw/ufw.conf not readable"
grep -E '^DEFAULT_' /etc/default/ufw 2>/dev/null || echo "/etc/default/ufw not readable"
echo "service ufw: $(systemctl is-active ufw 2>/dev/null)"

section "Network"
ip -br addr 2>/dev/null
ip route 2>/dev/null
section "ARP table"
ip neigh 2>/dev/null
if arp_pinned; then echo "gateway $GATEWAY_IP: PINNED"; else echo "gateway $GATEWAY_IP: not pinned"; fi
if have nmcli; then
  section "DHCP server"
  nmcli -g DHCP4.OPTION dev show "$IFACE" 2>/dev/null | grep dhcp_server_identifier || echo "(not shown)"
fi

section "Kernel settings"
sysctl net.ipv4.ip_forward net.ipv4.conf.all.send_redirects net.ipv4.conf.all.arp_ignore \
  net.ipv4.conf.all.arp_announce net.ipv4.conf.all.rp_filter net.ipv4.conf.all.log_martians \
  net.ipv4.tcp_syncookies 2>/dev/null

section "Services"
for s in ufw avahi-daemon cups cups-browsed ssh smbd arpwatch suricata crowdsec crowdsec-firewall-bouncer; do
  printf '%-28s %s\n' "$s" "$(systemctl is-active "$s" 2>/dev/null)"
done

section "Memory (MB)"
free -m 2>/dev/null | head -2

section "Never blocked"
echo "router $GATEWAY_IP, this computer $SELF_IP, loopback 127.0.0.1 (tools/netdefense/whitelist.yaml)"
exit 0
