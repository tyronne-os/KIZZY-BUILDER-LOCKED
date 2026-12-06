#!/usr/bin/env bash
# Kizzy network defense baseline (WO-4, written 2026-12-01 23:20 CST).
# Plan steps 3, 5 and 6 of docs/NETWORK_DEFENSE_2026-12.md: kernel hardening, ufw default deny incoming
# with logging medium, and the pinned gateway ARP entry.
#
#   bash tools/netdefense/apply-baseline.sh --dry-run
#        prints every command, changes nothing, needs no root
#   (as root) bash tools/netdefense/apply-baseline.sh
#        steps 3 and 5, then prints the gateway MAC and STOPS before the pin
#   (as root) bash tools/netdefense/apply-baseline.sh --pin-confirmed f8:9b:6e:7b:12:b1
#        steps 3 and 5 again (no change if already done), then step 6, the pin
#
# Idempotent: every step checks the current state first and says "already" when nothing needs to change.
# It refuses to change anything unless run as root, and it never raises its own rights.
# It never adds a deny or block rule for any address, so it cannot block the router or this computer.
# Rollback: tools/netdefense/rollback.sh (plan step 14).
set -euo pipefail

GATEWAY_IP="192.168.1.254"
GATEWAY_MAC="f8:9b:6e:7b:12:b1"
SELF_IP="192.168.1.79"
IFACE="wlo1"
SYSCTL_FILE="/etc/sysctl.d/90-kizzy-net.conf"
DISPATCHER="/etc/NetworkManager/dispatcher.d/90-pin-gateway"

DRY=0
PIN_MAC=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --pin-confirmed) PIN_MAC="$(printf '%s' "${2:-}" | tr 'A-F' 'a-f')"; shift ;;
    -h|--help) sed -n '2,18p' "$0"; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

stamp() { TZ=America/Chicago date '+%Y-%m-%d %H:%M %Z'; }
say() { printf '[%s] %s\n' "$(stamp)" "$*"; }
run() {
  # print the command; run it only outside dry-run
  printf '  $ %s\n' "$*"
  if [ "$DRY" -eq 0 ]; then "$@"; fi
}

if [ "$DRY" -eq 0 ] && [ "$(id -u)" -ne 0 ]; then
  echo "Refusing: this changes system settings and must be run as root by TJ (see tools/netdefense/INSTALL.md)." >&2
  echo "Use --dry-run to see every command without changing anything." >&2
  exit 3
fi

[ "$DRY" -eq 1 ] && say "DRY RUN: printing every command, changing nothing."

# Guard: the script was written for this gateway. Stop if the network is a different one.
current_gw="$(ip route show default 2>/dev/null | awk '/default/ {print $3; exit}')"
current_mac="$(ip neigh show "$GATEWAY_IP" dev "$IFACE" 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="lladdr") print $(i+1)}' | head -1 | tr 'A-F' 'a-f')"
if [ "$current_gw" != "$GATEWAY_IP" ]; then
  echo "Stop: default gateway is '${current_gw:-none}', this script was written for $GATEWAY_IP. Nothing changed." >&2
  exit 4
fi
if [ -n "$current_mac" ] && [ "$current_mac" != "$GATEWAY_MAC" ]; then
  echo "Stop: gateway $GATEWAY_IP now answers from MAC $current_mac, written for $GATEWAY_MAC." >&2
  echo "That can mean a new router or ARP spoofing. Check the router label before anything else. Nothing changed." >&2
  exit 4
fi

# ── Step 3: kernel hardening ──────────────────────────────────────────────
say "Step 3: kernel hardening ($SYSCTL_FILE). ip_forward is left as it is."
SYSCTL_BODY='net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.default.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.all.arp_ignore = 1
net.ipv4.conf.all.arp_announce = 2
net.ipv4.conf.all.log_martians = 1
net.ipv4.tcp_syncookies = 1'
if [ -f "$SYSCTL_FILE" ] && [ "$(cat "$SYSCTL_FILE")" = "$SYSCTL_BODY" ]; then
  say "  already in place: $SYSCTL_FILE"
  run sysctl -q -p "$SYSCTL_FILE"
else
  printf '  $ write %s:\n%s\n' "$SYSCTL_FILE" "$SYSCTL_BODY" | sed 's/^net/      net/'
  if [ "$DRY" -eq 0 ]; then printf '%s\n' "$SYSCTL_BODY" > "$SYSCTL_FILE"; chmod 644 "$SYSCTL_FILE"; say "  wrote $SYSCTL_FILE"; fi
  run sysctl -q -p "$SYSCTL_FILE"
fi

# ── Step 5: wall check and scan logging ───────────────────────────────────
say "Step 5: ufw default deny incoming, logging medium."
policy="$(grep -E '^DEFAULT_INPUT_POLICY=' /etc/default/ufw 2>/dev/null | cut -d= -f2 | tr -d '"')"
level="$(grep -E '^LOGLEVEL=' /etc/ufw/ufw.conf 2>/dev/null | cut -d= -f2)"
enabled="$(grep -E '^ENABLED=' /etc/ufw/ufw.conf 2>/dev/null | cut -d= -f2)"
if [ "$policy" = "DROP" ]; then say "  already: ufw default deny incoming (DROP)"; else run ufw default deny incoming; fi
if [ "$level" = "medium" ]; then say "  already: logging medium"; else run ufw logging medium; fi
if [ "$enabled" = "yes" ]; then say "  already: ufw enabled"; else run ufw --force enable; fi
say "  current rules (read only). Look for any ALLOW on 5353/udp; removing it is TJ's choice, not done here:"
run ufw status numbered

# ── Step 6: pin the gateway ARP entry ─────────────────────────────────────
say "Step 6: pin gateway $GATEWAY_IP."
say "  Gateway MAC seen right now: ${current_mac:-not in the ARP table yet}"
say "  Expected (router label):    $GATEWAY_MAC"
PIN_CMD=(ip neigh replace "$GATEWAY_IP" lladdr "$GATEWAY_MAC" dev "$IFACE" nud permanent)
DISPATCH_BODY="#!/bin/sh
[ \"\$1\" = \"$IFACE\" ] && [ \"\$2\" = \"up\" ] && ip neigh replace $GATEWAY_IP lladdr $GATEWAY_MAC dev $IFACE nud permanent
exit 0"
if [ "$DRY" -eq 1 ] || [ "$PIN_MAC" = "$GATEWAY_MAC" ]; then
  if ip neigh show "$GATEWAY_IP" dev "$IFACE" 2>/dev/null | grep -qi "PERMANENT"; then
    say "  already pinned"
  else
    [ "$DRY" -eq 1 ] && say "  (runs only with --pin-confirmed $GATEWAY_MAC, after TJ checks the router label)"
    run "${PIN_CMD[@]}"
  fi
  if [ -f "$DISPATCHER" ] && [ "$(cat "$DISPATCHER")" = "$DISPATCH_BODY" ]; then
    say "  already in place: $DISPATCHER"
  else
    printf '  $ write %s (mode 755):\n%s\n' "$DISPATCHER" "$DISPATCH_BODY" | sed 's/^\(#!\|\[\|exit\)/      \1/'
    if [ "$DRY" -eq 0 ]; then printf '%s\n' "$DISPATCH_BODY" > "$DISPATCHER"; chmod 755 "$DISPATCHER"; say "  wrote $DISPATCHER"; fi
  fi
elif [ -n "$PIN_MAC" ]; then
  echo "Stop: --pin-confirmed $PIN_MAC does not match $GATEWAY_MAC. Pin NOT applied." >&2
  exit 5
else
  say "  NOT pinned yet. TJ: compare the MAC above with the label on the router."
  say "  If they match, run:  bash tools/netdefense/apply-baseline.sh --pin-confirmed $GATEWAY_MAC   (as root)"
fi

say "Never blocked by this script: router $GATEWAY_IP, this computer $SELF_IP, loopback."
say "Done. Check with: bash tools/netdefense/inspect.sh --verify"
