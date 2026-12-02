#!/usr/bin/env bash
# WO4.2 (2026-12-01 23:25 CST): apply-baseline.sh --dry-run lists the ufw, sysctl and ARP pin commands and changes nothing.
# Also: without root and without --dry-run it refuses and changes nothing. Runs without root.
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
SCRIPT="$ROOT/tools/netdefense/apply-baseline.sh"
fail=0
pass() { echo "PASS $1"; }
bad() { echo "FAIL $1"; fail=$((fail + 1)); }

snapshot() {
  {
    ls -la /etc/sysctl.d/ 2>/dev/null
    ls -la /etc/NetworkManager/dispatcher.d/ 2>/dev/null
    cat /etc/ufw/ufw.conf /etc/default/ufw 2>/dev/null
    ip neigh show 192.168.1.254 2>/dev/null | awk '{print $1, $2, $3, $4, $5}'
    sysctl net.ipv4.conf.all.send_redirects net.ipv4.conf.all.arp_ignore net.ipv4.conf.all.rp_filter 2>/dev/null
  } | sha256sum
}

before="$(snapshot)"
out="$(bash "$SCRIPT" --dry-run 2>&1)"; code=$?
after="$(snapshot)"

[ "$code" -eq 0 ] && pass "dry run exits 0" || bad "dry run exit $code: $out"
grep -q "DRY RUN" <<<"$out" && pass "dry run says so" || bad "no DRY RUN banner"
grep -q "90-kizzy-net.conf" <<<"$out" && grep -q "net.ipv4.conf.all.send_redirects = 0" <<<"$out" && grep -q "sysctl -q -p" <<<"$out" \
  && pass "sysctl hardening listed" || bad "sysctl commands missing"
grep -q "deny incoming" <<<"$out" && grep -qE "ufw logging medium|already: logging medium" <<<"$out" && grep -q "ufw status numbered" <<<"$out" \
  && pass "ufw default deny incoming and logging medium listed" || bad "ufw commands missing"
grep -q "ip neigh replace 192.168.1.254 lladdr f8:9b:6e:7b:12:b1 dev wlo1 nud permanent" <<<"$out" && grep -q "90-pin-gateway" <<<"$out" \
  && pass "ARP pin and dispatcher listed" || bad "ARP pin commands missing"
grep -q "Gateway MAC seen right now" <<<"$out" && pass "gateway MAC printed for TJ to confirm" || bad "gateway MAC not printed"
grep -qiE "ufw (deny|reject|insert)|nft add|iptables -A" <<<"$out" && bad "dry run lists a block rule" || pass "no block rule for any address"
[ "$before" = "$after" ] && pass "nothing changed (sysctl.d, dispatcher, ufw config, ARP, kernel values)" || bad "system state changed"

if [ "$(id -u)" -ne 0 ]; then
  out2="$(bash "$SCRIPT" 2>&1)"; code2=$?
  [ "$code2" -ne 0 ] && grep -q "Refusing" <<<"$out2" && pass "refuses without root" || bad "did not refuse without root (exit $code2)"
  [ "$(snapshot)" = "$before" ] && pass "refusal changed nothing" || bad "refusal changed state"
  out3="$(bash "$ROOT/tools/netdefense/rollback.sh" --dry-run 2>&1)"; code3=$?
  [ "$code3" -eq 0 ] && grep -q "ip neigh del 192.168.1.254" <<<"$out3" && [ "$(snapshot)" = "$before" ] \
    && pass "rollback dry run lists the undo and changes nothing" || bad "rollback dry run"
fi

[ "$fail" -eq 0 ] && echo "netdefense dry run: all pass" || echo "netdefense dry run: $fail failed"
exit "$fail"
