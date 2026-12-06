# Network defense install: the root steps for TJ
Written 2026-12-01 23:45 CST (Central) by the Network Defense agent for harness-catchup WO-4.
Plan: `docs/NETWORK_DEFENSE_2026-12.md` (steps keep its numbers). Every command here that starts with `sudo` is for **TJ** to read and run; the agent never runs them.
Never blocked at any step: the router **192.168.1.254**, this computer **192.168.1.79**, loopback. Nothing here enrolls or registers with an outside service; CrowdSec stays local only.

Check progress at any time, no root needed:
```bash
cd /home/nola2027/KIZZY-BUILDER-LOCKED
bash tools/netdefense/inspect.sh --verify        # names each missing layer; exit 0 when all are active
node tools/netdefense.mjs exposure               # no LAN TCP listener, ufw on with incoming DROP
```

## Step 3 and 5 [TJ, root]: the baseline, one paste
Kernel hardening (`/etc/sysctl.d/90-kizzy-net.conf`), ufw default deny incoming, ufw logging medium, and a read of the current ufw rules. At the end it **prints the gateway MAC and stops before the ARP pin**. The first line is a dry run so you see every command before anything changes.
```bash
cd /home/nola2027/KIZZY-BUILDER-LOCKED
bash tools/netdefense/apply-baseline.sh --dry-run
sudo bash tools/netdefense/apply-baseline.sh
```
Look at the `ufw status numbered` output it prints: if there is an ALLOW on 5353/udp and no network printer or casting is used, `sudo ufw delete <number>` (your call, plan item 6.1).
Rollback: `sudo rm -f /etc/sysctl.d/90-kizzy-net.conf && sudo sysctl --system` and `sudo ufw logging low`. (Default deny incoming was already on before this work; leave it.)

## Step 4 [TJ, root, only if no network printer is used]: turn off cups-browsed
```bash
sudo systemctl disable --now cups-browsed
```
Rollback: `sudo systemctl enable --now cups-browsed`

## Step 6 [TJ, root]: pin the gateway ARP entry
First compare the MAC printed by the baseline with the label on the router. Expected: `f8:9b:6e:7b:12:b1`. If they differ, stop: do not pin, find out why (new router, or someone spoofing it).
If they match:
```bash
sudo bash tools/netdefense/apply-baseline.sh --pin-confirmed f8:9b:6e:7b:12:b1
```
It runs `ip neigh replace 192.168.1.254 lladdr f8:9b:6e:7b:12:b1 dev wlo1 nud permanent` and writes `/etc/NetworkManager/dispatcher.d/90-pin-gateway` so the pin comes back on every reconnect. It refuses if the MAC you type is different.
Rollback (also needed if the router is ever replaced): `sudo ip neigh del 192.168.1.254 dev wlo1; sudo rm -f /etc/NetworkManager/dispatcher.d/90-pin-gateway`

## Step 7 [TJ, root]: arpwatch
```bash
sudo apt install arpwatch                       # Ubuntu archive, 2.1a15-8.1build2
systemctl list-unit-files 'arpwatch*'           # this package ships a per-interface unit arpwatch@.service
sudo systemctl enable --now arpwatch@wlo1
journalctl -t arpwatch -n 5                     # alerts land here; a human watches them, CrowdSec does not
```
If the list shows only `arpwatch.service` (no `@`), set the interface in that unit's config (`systemctl cat arpwatch` shows where) and `sudo systemctl enable --now arpwatch` instead.
Rollback: `sudo systemctl disable --now arpwatch@wlo1 && sudo apt remove arpwatch`

## Step 8 [TJ, root]: Suricata 8.0.x in detection mode
```bash
sudo add-apt-repository ppa:oisf/suricata-stable
sudo apt update && sudo apt install suricata
suricata --build-info | grep -i "^This is Suricata"       # expect 8.0.x (8.0.8 current on 2026-12-01)
sudo systemctl stop suricata
sudo cp /etc/suricata/suricata.yaml /etc/suricata/suricata.yaml.kizzy-orig
sudo patch --dry-run /etc/suricata/suricata.yaml < tools/netdefense/suricata.yaml.diff
sudo patch /etc/suricata/suricata.yaml < tools/netdefense/suricata.yaml.diff
```
The diff makes five changes: `HOME_NET: "[192.168.1.79/32]"`, af-packet `interface: wlo1`, `detect: profile: low`, `max-pending-packets: 1024`, and `local.rules` under `rule-files:`. eve-log is already on in the stock file (`/var/log/suricata/eve.json`). If `patch --dry-run` reports a failed hunk (the stock file moved lines), make those five edits by hand in `/etc/suricata/suricata.yaml` instead. Also check `systemctl cat suricata` and `/etc/default/suricata`: if an interface is named there, set it to `wlo1`.
Rules, kept small for memory:
```bash
sudo suricata-update
sudo tee /var/lib/suricata/rules/local.rules >/dev/null <<'EOF'
alert udp !192.168.1.254 67 -> any 68 (msg:"KIZZY rogue DHCP server answering"; sid:9000001; rev:1;)
EOF
sudo suricata -T -c /etc/suricata/suricata.yaml            # config test, must pass
sudo systemctl enable --now suricata
ps -o rss,cmd -C suricata                                  # if RSS is over ~900 MB, trim categories in /etc/suricata/disable.conf
```
Detection only: no NFQUEUE, no `copy-mode: ips`. Suricata never blocks; CrowdSec does (step 10).
Rollback: `sudo systemctl disable --now suricata && sudo cp /etc/suricata/suricata.yaml.kizzy-orig /etc/suricata/suricata.yaml`

## Step 9 [no root, TJ or the agent]: Suricata self-test
```bash
curl -s http://testmynids.org/uid/index.html >/dev/null
sudo grep 2100498 /var/log/suricata/fast.log | tail -1     # TJ: reading the log needs root
```
Never scan or test a device that is not TJ's own.
Rollback: nothing to undo.

## Step 10 [TJ, root]: CrowdSec 1.8.x, local only, with the nftables bouncer
Two things on this computer need care:
- The local model server already holds **127.0.0.1:8080**, CrowdSec's default local API port. CrowdSec moves to **127.0.0.1:8085** below. Until then, the package may report that crowdsec failed to start; that is expected.
- The installer can contact CrowdSec's central API to register this machine. To keep it local only, download first, install with Wi-Fi off, then switch the central API off before Wi-Fi comes back. Do **not** run `cscli capi register` and do **not** run `cscli console enroll`.
```bash
curl -fsSL https://packagecloud.io/install/repositories/crowdsec/crowdsec/script.deb.sh -o /tmp/cs-repo.sh
less /tmp/cs-repo.sh                                        # read it before running it
sudo bash /tmp/cs-repo.sh
sudo apt-get install --download-only -y crowdsec crowdsec-firewall-bouncer-nftables
nmcli radio wifi off
sudo apt-get install -y --no-download crowdsec crowdsec-firewall-bouncer-nftables
sudo systemctl stop crowdsec-firewall-bouncer crowdsec
sudo sed -i -E 's|^(\s*)(online_client:.*)$|\1#\2|; s|^(\s*)(credentials_path: /etc/crowdsec/online_api_credentials.yaml.*)$|\1#\2|' /etc/crowdsec/config.yaml
sudo rm -f /etc/crowdsec/online_api_credentials.yaml
sudo sed -i 's|127.0.0.1:8080|127.0.0.1:8085|' /etc/crowdsec/config.yaml /etc/crowdsec/local_api_credentials.yaml /etc/crowdsec/bouncers/crowdsec-firewall-bouncer.yaml
grep -nE 'online_client|listen_uri|8085' /etc/crowdsec/config.yaml /etc/crowdsec/local_api_credentials.yaml /etc/crowdsec/bouncers/crowdsec-firewall-bouncer.yaml
sudo dpkg --configure -a                                    # finishes the install if the port clash stopped it
nmcli radio wifi on
cscli version                                               # expect v1.8.x
sudo cscli capi status                                      # must say the central API is not configured; do NOT register
```
Allowlist first, then the log sources, then start the engine:
```bash
sudo cp /home/nola2027/KIZZY-BUILDER-LOCKED/tools/netdefense/whitelist.yaml /etc/crowdsec/parsers/s02-enrich/kizzy-whitelist.yaml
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
sudo systemctl enable --now crowdsec
sudo cscli parsers list | grep kizzy                        # kizzy/whitelists must be listed
sudo cscli decisions list                                   # 192.168.1.254 and 192.168.1.79 must never appear
sudo systemctl enable --now crowdsec-firewall-bouncer
sudo ss -tnp | grep crowdsec                                # only 127.0.0.1 addresses
```
The collection install fetches parser files from CrowdSec's hub (not a model hub, no account).
Rollback: `sudo systemctl disable --now crowdsec-firewall-bouncer crowdsec; sudo nft delete table ip crowdsec; sudo nft delete table ip6 crowdsec6; sudo apt remove crowdsec crowdsec-firewall-bouncer-nftables`

## Step 11 [TJ, root, own devices only]: prove blocking works
From a second device that is yours, on the same Wi-Fi: `nmap -sS -p 1-1000 192.168.1.79`. Then on this computer:
```bash
sudo cscli decisions list                                   # that device's address should appear within about a minute
sudo nft list ruleset | grep -i crowdsec
sudo cscli decisions delete --ip <that address>
```
Rollback: the `decisions delete` line above.

## Step 12 [TJ, root, optional, not now]: Suricata inline
Only after 7 days of clean logs and only if TJ wants it (plan item 6.3). Nothing to run now.
Rollback: not applicable until it is chosen.

## Step 13 [TJ, root]: status export timer for the On-Site panel
Root runs a root-owned copy, never the repo file, so the repo file cannot be edited into something root runs.
```bash
sudo install -o root -g root -m 755 /home/nola2027/KIZZY-BUILDER-LOCKED/tools/netdefense/export-status.sh /usr/local/sbin/kizzy-netdefense-export
sudo tee /etc/systemd/system/kizzy-netdefense-export.service >/dev/null <<'EOF'
[Unit]
Description=Kizzy network defense status export (read only)
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/kizzy-netdefense-export
EOF
sudo tee /etc/systemd/system/kizzy-netdefense-export.timer >/dev/null <<'EOF'
[Unit]
Description=Kizzy network defense status export every minute
[Timer]
OnBootSec=1min
OnUnitActiveSec=1min
[Install]
WantedBy=timers.target
EOF
sudo systemctl daemon-reload && sudo systemctl enable --now kizzy-netdefense-export.timer
cat ~/.local/share/kizzy/netdefense.json | head -20        # no root needed
curl -s http://127.0.0.1:8099/api/netdefense/status          # after the next Kizzy server restart
```
Rollback: `sudo systemctl disable --now kizzy-netdefense-export.timer; sudo rm -f /etc/systemd/system/kizzy-netdefense-export.* /usr/local/sbin/kizzy-netdefense-export; sudo systemctl daemon-reload`

## Step 14 [TJ, root]: full rollback
```bash
bash tools/netdefense/rollback.sh --dry-run
sudo bash tools/netdefense/rollback.sh
```
It stops and disables the timer, CrowdSec, the bouncer, Suricata and arpwatch, deletes the CrowdSec nftables tables, removes the ARP pin and its dispatcher file, removes the sysctl file and reloads. ufw stays on with default deny incoming.
Rollback of the rollback: run steps 3 to 13 again.

## Done when
`bash tools/netdefense/inspect.sh --verify` prints `All layers active.` and `node tools/mzpi.mjs check harness-catchup 4` shows WO4.7 green.
