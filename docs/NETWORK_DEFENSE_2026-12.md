# Network defense for this computer: December 2026
Written 2026-12-01 23:05 CST (Central). Machine: Zorin OS 18.1 (Ubuntu 24.04 base), Wi-Fi interface `wlo1`, 7.1 GB RAM.
Scope: one computer behind home Wi-Fi, defended against hostile devices on the same Wi-Fi/LAN and against the internet.
Nothing here was installed or changed while researching. Every step that changes the system is marked **[SUDO: TJ]** (DeepSeek cannot run sudo) or **[DeepSeek]** (no sudo needed).

## 1. Recommendation (the stack)

| Layer | Tool | Job | Why this one |
|---|---|---|---|
| 1. Wall | **ufw** (already enabled, default incoming DROP) | Default-deny every incoming connection | Already running here. Add logging so layer 4 can see scans. |
| 2. ARP / gateway | **Pinned gateway ARP entry** plus **arpwatch** | Stop and flag ARP spoofing (the classic same-Wi-Fi attack) | No IDS engine watches ARP well; pinning prevents it, arpwatch reports it. |
| 3. Detection | **Suricata 8.0.8**, IDS mode on `wlo1`, small ruleset | Sees scans, exploit attempts, rogue DHCP; writes `eve.json` | Current stable (2026-10-29), most capable open engine, Tier 1 support. |
| 4. Elimination | **CrowdSec 1.8.2** (local only) with **cs-firewall-bouncer-nftables 0.0.38** | Reads ufw and Suricata logs, decides, and drops the attacker's address in the kernel automatically | Light (Go, no big RAM cost), automatic blocking, works with no cloud account. |
| 5. Router | Client/AP isolation on the router if it offers it | Stops other Wi-Fi devices reaching this computer at all | The strongest single control against LAN attackers; it is a router setting, not software here. |

Deliberately **not** chosen now:
- **Suricata inline IPS (NFQUEUE)**: Tier 1 supported, but a bug or crash can cut this computer's network, and RAM is tight (1.5 GB free). Start in IDS mode, let CrowdSec do the blocking, and consider inline only after a week of clean logs (step 12).
- **Zeek 9.0.1**: monitoring and logging only, it never blocks; adds RAM and tuning work for no automatic protection.
- **Snort 3 (3.13.2.0)**: a good engine, but Suricata has the larger rule ecosystem and the CrowdSec collection for it; running both is wasted memory.
- **Fail2ban 1.1.1**: log-based like CrowdSec but covers less; no SSH or other login service is listening here, so it adds nothing.
- **OpenSnitch 1.8.0**: controls *outgoing* connections, a different job; worth a later look, not part of this intrusion stack.

Honest limits: this does not help if the router itself is compromised, and anyone who has the Wi-Fi password is already on the LAN. Router-side isolation (layer 5) and a separate guest network for visitors and smart devices matter as much as anything on this computer.

## 2. Comparison table
Versions marked **primary** were read from the project's own release page in this session (GitHub releases API, Suricata download page). Versions marked **secondary** came from search-result summaries and were not checked against the project site.

| Tool | Current version (date) | Source | Mode | Blocks automatically | RAM on a small machine | Fit here |
|---|---|---|---|---|---|---|
| Suricata | 8.0.8 (2026-10-29) | primary: https://github.com/OISF/suricata/releases/tag/suricata-8.0.8 and https://suricata.io/download/ | IDS or inline IPS | Only inline | Roughly 0.4 to 1 GB with a trimmed ruleset (estimate, measure it) | Chosen, IDS mode |
| CrowdSec engine | 1.8.2 (2026-10-26) | primary: https://github.com/crowdsecurity/crowdsec/releases/tag/v1.8.2 | Log analysis, decisions | Yes, through a bouncer | Low (about 100 to 200 MB, estimate) | Chosen |
| CrowdSec firewall bouncer | 0.0.38 (2026-09-29) | primary: https://github.com/crowdsecurity/cs-firewall-bouncer/releases/tag/v0.0.38 | nftables or iptables sets | Yes | Very low | Chosen |
| Zeek | 9.0.1 (2026-10-26) | primary: https://github.com/zeek/zeek/releases/tag/v9.0.1 | Passive monitor | No | Medium | Not chosen |
| Snort 3 | 3.13.2.0 (2026-11-05) | primary: https://github.com/snort3/snort3/releases/tag/3.13.2.0 | IDS or inline IPS | Only inline | Medium | Not chosen |
| Fail2ban | 1.1.1 (2026-08-15) | primary: https://github.com/fail2ban/fail2ban/releases/tag/1.1.1 | Log watcher | Yes | Low | Not needed (no login services) |
| OpenSnitch | 1.8.0 (2025-12-15) | primary: https://github.com/evilsocket/opensnitch/releases/tag/v1.8.0 | Outbound application firewall | Prompted | Low | Later, different job |
| arpwatch | 2.1a15 (Ubuntu archive) | local: `apt-cache policy arpwatch` | ARP change alerts | No (alerts only) | Tiny | Chosen with ARP pinning |
| ufw / nftables | system packages | local: `/etc/default/ufw` | Default-deny firewall | n/a | None | Already on |

Supporting reading (secondary, search summaries): Suricata support-status page listing NFQUEUE and AF_PACKET as Tier 1, IPS as a Tier 1 mode (https://docs.suricata.io/en/suricata-8.0.1/support-status.html); Suricata inline setup guide (https://docs.suricata.io/en/latest/setting-up-ipsinline-for-linux.html); CrowdSec firewall bouncer docs (https://docs.crowdsec.net/u/bouncers/firewall) describing the local decision API as the source of blocks and the nftables package as the right one for nftables; 2026 comparison write-ups naming Suricata the default pick, Zeek as a complement and Snort 3 as the alternative (https://tech-insider.org/ids-vs-ips-suricata-snort-zeek-crowdsec-2026/, https://www.pistack.xyz/posts/2026-04-18-suricata-vs-snort-vs-zeek-self-hosted-ids-ips-guide-2026/). Throughput figures in those articles are not used for any decision here.
Ubuntu's own archive is old for two of these (`apt-cache policy` here: suricata 7.0.3, crowdsec 1.4.6, opensnitch 1.5.8). Use the projects' own repositories for Suricata and CrowdSec, as in steps 8 and 10.

## 3. Current exposure (read-only inspection, 2026-12-01 23:01 CST, no sudo)

**What listens**
- Every TCP listener is on loopback only (127.0.0.1 or ::1): 8099 and 8098 (Kizzy server and a second node service), 8097 and 8096 (python), 8080 (local model server), 11434 (Ollama), 49375 (OpenCode), 631 (printing), 46567 (Claude), 53 (DNS stub). **No TCP port is reachable from the Wi-Fi.**
- The Kizzy server binds `127.0.0.1` (`server/server.mjs` line 130, `const HOST = '127.0.0.1'`). Good: nothing on the LAN can reach it.
- Reachable from the LAN: **UDP 5353** (mDNS, from avahi-daemon and Chrome) and two unnamed high UDP ports, **47354** and **39846**. Their owners are not visible without sudo; avahi normally opens ports like these.

**Firewall**
- ufw is **enabled** (`ENABLED=yes` in `/etc/ufw/ufw.conf`), logging level **low**, `DEFAULT_INPUT_POLICY="DROP"`, `DEFAULT_OUTPUT_POLICY="ACCEPT"`, `DEFAULT_FORWARD_POLICY="DROP"`, IPv6 on. The individual rules are in `/etc/ufw/user.rules`, which is root-only, so whether 5353 is allowed is **unconfirmed** (needs `sudo ufw status numbered`).
- `nft list ruleset` and `iptables -S` need root; not read.

**Network**
- Interface `wlo1`, address 192.168.1.79/24, gateway **192.168.1.254** (MAC f8:9b:6e:7b:12:b1), DHCP server 192.168.1.254 (same device), DNS 192.168.1.254. Wi-Fi security **WPA2** (not WPA3). Only 2 other devices are in the ARP table right now (the gateway and 192.168.1.65).
- Services running: `avahi-daemon` active, `cups` active, **`cups-browsed` active**, ssh/smbd/nmbd inactive.

**Settings worth fixing** (found by `sysctl`)
- `net.ipv4.ip_forward = 1` (probably set for containers; leave it, forwarding is already DROP in ufw).
- `net.ipv4.conf.all.send_redirects = 1`, `arp_ignore = 0`, `arp_announce = 0`, `rp_filter = 2`: weaker than needed (fixed in step 3).
- `cups-browsed` has a history of remote-code-execution bugs and its job is finding network printers; if no network printer is used, disabling it removes a LAN-facing service (TJ's call, step 4).
- Memory: 7164 MB total, **1558 MB available**. This is why the plan keeps Suricata small and avoids inline mode at first.

**Commands to repeat this inspection** (none need sudo unless marked)
```bash
ss -ltnup                                  # every listener and its owner
ss -lunp | grep -E '0.0.0.0|\[::\]'        # UDP reachable from the LAN
grep -E '^(ENABLED|LOGLEVEL)' /etc/ufw/ufw.conf
grep -E '^DEFAULT_' /etc/default/ufw
ip -br addr; ip route; ip neigh            # interface, gateway, ARP table
nmcli -g DHCP4.OPTION dev show wlo1 | grep dhcp_server_identifier
sysctl net.ipv4.ip_forward net.ipv4.conf.all.{send_redirects,arp_ignore,arp_announce,rp_filter}
systemctl is-active avahi-daemon cups cups-browsed ssh smbd
free -m
sudo ufw status numbered                   # SUDO: the actual rules
sudo nft list ruleset                      # SUDO: kernel rules incl. later CrowdSec sets
sudo cscli decisions list                  # SUDO: after step 10, who is blocked now
```

## 4. Deployment plan
Order matters: wall, ARP, hardening, then detection, then automatic blocking. Do not skip step 2 (the allowlist) before step 11, or CrowdSec could block the router.
Install and firewall steps need sudo, so DeepSeek writes the scripts and TJ reads and runs them. DeepSeek puts them in `tools/netdefense/` (new folder), idempotent, each one printing what it changed.

**Step 1 [DeepSeek]: write the helpers.** `tools/netdefense/inspect.sh` (the no-sudo commands above, output to the terminal), `tools/netdefense/apply-baseline.sh` (steps 3, 5 and 6 below as one script, with a `--dry-run` that only prints), `tools/netdefense/rollback.sh` (step 14). Each starts by refusing to run if the gateway address or MAC it was written with has changed (see step 6).

**Step 2 [DeepSeek]: prepare the allowlist file** `tools/netdefense/whitelist.yaml` for CrowdSec so the router and this computer are never blocked:
```yaml
name: kizzy/whitelists
description: "Never block the gateway, loopback or this computer"
whitelist:
  reason: "own network"
  ip:
    - "127.0.0.1"
    - "192.168.1.254"
    - "192.168.1.79"
```

**Step 3 [SUDO: TJ]: kernel hardening.** File `/etc/sysctl.d/90-kizzy-net.conf`:
```bash
sudo tee /etc/sysctl.d/90-kizzy-net.conf >/dev/null <<'EOF'
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.default.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.all.arp_ignore = 1
net.ipv4.conf.all.arp_announce = 2
net.ipv4.conf.all.log_martians = 1
net.ipv4.tcp_syncookies = 1
EOF
sudo sysctl --system
```
(`ip_forward` stays 1.)

**Step 4 [SUDO: TJ]: remove a LAN-facing service, only if no network printer is used.**
```bash
sudo systemctl disable --now cups-browsed
```

**Step 5 [SUDO: TJ]: wall check and scan logging.** CrowdSec detects port scans from the firewall's drop log.
```bash
sudo ufw status verbose
sudo ufw default deny incoming
sudo ufw logging medium
sudo ufw status numbered        # look for any ALLOW on 5353/udp; if you do not need device discovery: sudo ufw delete <number>
```

**Step 6 [SUDO: TJ]: pin the gateway's ARP entry.** First confirm the MAC `f8:9b:6e:7b:12:b1` really is the router (it is printed on the router's label). If an attacker is spoofing it right now, pinning would pin the attacker, so check the label first.
```bash
sudo ip neigh replace 192.168.1.254 lladdr f8:9b:6e:7b:12:b1 dev wlo1 nud permanent
```
Make it survive reconnects (NetworkManager dispatcher):
```bash
sudo tee /etc/NetworkManager/dispatcher.d/90-pin-gateway >/dev/null <<'EOF'
#!/bin/sh
[ "$1" = "wlo1" ] && [ "$2" = "up" ] && ip neigh replace 192.168.1.254 lladdr f8:9b:6e:7b:12:b1 dev wlo1 nud permanent
exit 0
EOF
sudo chmod 755 /etc/NetworkManager/dispatcher.d/90-pin-gateway
```
Risk: if the router is ever replaced, the computer loses its network until this entry is removed (`sudo ip neigh del 192.168.1.254 dev wlo1` and delete the dispatcher file; step 14).

**Step 7 [SUDO: TJ]: arpwatch (flags any device whose MAC changes).**
```bash
sudo apt install arpwatch
systemctl cat arpwatch       # confirm how the interface is chosen on this package, then set it to wlo1
```
Its alerts go to syslog (`journalctl -t arpwatch`); CrowdSec does not read it, so this is a human-watched alarm.

**Step 8 [SUDO: TJ]: Suricata 8.0.8 from the project's own repository.**
```bash
sudo add-apt-repository ppa:oisf/suricata-stable
sudo apt update && sudo apt install suricata
suricata --build-info | grep -i "^This is Suricata"     # expect 8.0.x (8.0.8 is current)
```
Config edits in `/etc/suricata/suricata.yaml` (DeepSeek prepares a patched copy in `tools/netdefense/suricata.yaml.diff` for TJ to review):
- `vars.address-groups.HOME_NET: "[192.168.1.79/32]"`
- `af-packet:` interface `wlo1`
- `detect: profile: low`, `max-pending-packets: 1024`
- `outputs: eve-log: enabled: yes` (file `/var/log/suricata/eve.json`)

Rules, kept small for RAM (the open ruleset downloads from the Emerging Threats servers, not a model repository):
```bash
sudo suricata-update                                   # fetch the open ruleset
# keep only categories that matter on a single client: scan, dos, exploit, malware, dhcp
# (list sources/categories with: sudo suricata-update list-sources ; edit /etc/suricata/disable.conf to drop the rest)
sudo tee /var/lib/suricata/rules/local.rules >/dev/null <<'EOF'
alert udp !192.168.1.254 67 -> any 68 (msg:"KIZZY rogue DHCP server answering"; sid:9000001; rev:1;)
EOF
sudo suricata -T -c /etc/suricata/suricata.yaml        # config test, must pass
sudo systemctl enable --now suricata
ps -o rss,cmd -C suricata                              # measure real memory; if over ~900 MB, trim categories further
```
(`local.rules` must also be listed under `rule-files:` in suricata.yaml; the test above fails if it is wrong.)

**Step 9 [DeepSeek]: self-test for Suricata, no sudo.** After step 8, from this computer only: `curl -s http://testmynids.org/uid/index.html >/dev/null` is the standard signature test (it triggers rule SID 2100498); confirm the alert in `/var/log/suricata/fast.log` (readable with sudo). Never scan or attack any device that is not TJ's own.

**Step 10 [SUDO: TJ]: CrowdSec 1.8.2, local only, plus the nftables bouncer.** The Ubuntu archive version is too old, so use CrowdSec's own repository. Download the repository script and read it before running it:
```bash
curl -fsSL https://packagecloud.io/install/repositories/crowdsec/crowdsec/script.deb.sh -o /tmp/cs-repo.sh
less /tmp/cs-repo.sh
sudo bash /tmp/cs-repo.sh
sudo apt install crowdsec crowdsec-firewall-bouncer-nftables
cscli version                                         # expect v1.8.x
sudo cscli capi status                                # local only: do NOT run "cscli capi register" or enroll in the console
```
Teach it to read the firewall log and Suricata (collection names to confirm with `sudo cscli collections list -a`):
```bash
sudo cscli collections install crowdsecurity/linux crowdsecurity/iptables crowdsecurity/suricata
sudo tee /etc/crowdsec/acquis.d/kizzy.yaml >/dev/null <<'EOF'
filenames:
  - /var/log/ufw.log
labels:
  type: syslog
---
filenames:
  - /var/log/suricata/eve.json
labels:
  type: suricata-evelogs
EOF
sudo cp /home/nola2027/KIZZY-BUILDER-LOCKED/tools/netdefense/whitelist.yaml /etc/crowdsec/parsers/s02-enrich/kizzy-whitelist.yaml
sudo systemctl restart crowdsec crowdsec-firewall-bouncer
```
Check there is no outside connection from CrowdSec in local-only mode: `sudo ss -tnp | grep crowdsec` should show only 127.0.0.1.

**Step 11 [SUDO: TJ]: prove blocking works, on your own devices only.** From a second device that belongs to you on the same Wi-Fi, run `nmap -sS -p 1-1000 192.168.1.79`. Within about a minute `sudo cscli decisions list` should show that device's address, and `sudo nft list ruleset | grep -i crowdsec` shows the block set. Then remove it: `sudo cscli decisions delete --ip <that address>`.

**Step 12 [optional, after 7 days clean]: Suricata inline.** Only then consider NFQUEUE on the input path with the bypass flag (so a Suricata crash lets traffic through rather than cutting the network). Follow https://docs.suricata.io/en/latest/setting-up-ipsinline-for-linux.html and keep the queue rule easy to remove.

**Step 13 [DeepSeek]: show it on the On-Site page, no sudo.** A root-owned timer (written by `tools/netdefense/export-status.sh`, installed by TJ with sudo) writes `~/.local/share/kizzy/netdefense.json` every minute (current CrowdSec decisions, last 20 Suricata alerts, last arpwatch lines, ufw state). DeepSeek adds `GET /api/netdefense/status` in `server/server.mjs` that reads only that file, a "Network defense" panel on `web/on-site.html`, and a test with a fixture file: `tools/tests/netdefense.test.mjs`. The route never runs sudo and never writes firewall rules.

**Step 14 [SUDO: TJ]: rollback, if anything goes wrong.**
```bash
sudo systemctl disable --now crowdsec-firewall-bouncer crowdsec suricata
sudo nft delete table ip crowdsec 2>/dev/null; sudo nft delete table ip6 crowdsec6 2>/dev/null
sudo ip neigh del 192.168.1.254 dev wlo1; sudo rm -f /etc/NetworkManager/dispatcher.d/90-pin-gateway
sudo rm -f /etc/sysctl.d/90-kizzy-net.conf && sudo sysctl --system
```

## 5. What this protects against, and what it does not

| Attack from the same Wi-Fi | Stopped or seen by |
|---|---|
| Port scan | ufw drops it, CrowdSec bans the address, Suricata logs it |
| Connecting to a service | No TCP service is exposed; ufw default deny |
| ARP spoofing (pretending to be the router) | Pinned gateway entry blocks it; arpwatch reports it |
| Rogue DHCP server | Suricata local rule alerts; a pinned gateway keeps traffic on the real router |
| mDNS and discovery-service bugs | Remove the UDP 5353 allow rule; disable cups-browsed |
| Known exploit traffic | Suricata ruleset alerts, CrowdSec bans repeat offenders |
| Someone with the Wi-Fi password sniffing traffic | Not stopped here; WPA3 and router client isolation, plus encrypted connections |
| A compromised router | Not stopped here |

## 6. Open items only TJ can decide
1. Is a network printer or device casting used? (decides whether UDP 5353 and `cups-browsed` can be shut off)
2. Does the router offer client isolation or WPA3? (the strongest control)
3. After a week of clean logs, is inline Suricata wanted, or is IDS plus CrowdSec blocking enough?
