---
wo: 4
station: spec
agent: kizzy-netdefense-agent
budget: every check runs without sudo in under 60 s; TJ runs the sudo steps
---
# WO-4 Network Intrusion Defense: lock down incoming

## Goal
Protect this computer from hostile devices on the same Wi-Fi and from the internet. The plan, with versions read from the projects' own release pages on 2026-12-01 and the exact commands, is `docs/NETWORK_DEFENSE_2026-12.md`. Stack: ufw default-deny incoming, pinned gateway ARP plus arpwatch, Suricata 8.0.8 in detection mode on `wlo1`, CrowdSec 1.8.2 with the nftables bouncer, local only. DeepSeek cannot run sudo: he writes every script and the status panel; TJ reads and runs the sudo steps.

## Read in full first
MASTER.md, this work order, docs/NETWORK_DEFENSE_2026-12.md (all of it), docs/SECURITY_INVESTIGATION_2026-12-02.md (the LAN device "Crib" 192.168.1.65 is sending identical UDP packets to hundreds of ports; the plan must make sure the allowlist never blocks the router 192.168.1.254 or this computer 192.168.1.79).

## Build
- `tools/netdefense/inspect.sh`: the no-sudo inspection commands from the plan; `--verify` exits 0 only when every layer is active (ufw enabled with default incoming DROP, gateway ARP entry permanent, arpwatch, suricata, crowdsec and its bouncer active) and prints which layer is missing.
- `tools/netdefense/apply-baseline.sh`: plan steps 3, 5 and 6 as one idempotent script, `--dry-run` prints every command and changes nothing; it refuses to change anything unless run as root; it never calls sudo itself.
- `tools/netdefense/whitelist.yaml` (CrowdSec allowlist: 127.0.0.1, 192.168.1.254, 192.168.1.79), `tools/netdefense/suricata.yaml.diff`, `tools/netdefense/export-status.sh`, and `tools/netdefense/INSTALL.md`: the sudo steps 4 and 7 to 14 in order, each marked TJ, with the rollback.
- `tools/netdefense.mjs`: `exposure` (reads ss and the ufw config files readable without sudo; exits 1 on any non-loopback TCP listener or if ufw is not enabled with DEFAULT_INPUT_POLICY DROP; lists non-loopback UDP listeners as warnings), `parse <eve.json> <decisions.json>` (summarizes Suricata alerts and CrowdSec decisions as JSON).
- `GET /api/netdefense/status` in server/server.mjs reading `~/.local/share/kizzy/netdefense.json` (written by export-status.sh), answering `{deployed:false}` when absent; a Network Defense panel on web/on-site.html showing ufw, ARP pin, Suricata alerts in the last hour, CrowdSec bans, and DEPLOYED or NOT DEPLOYED.
- Small exact edits to server/server.mjs only; do not restart the server.

## Index
| ID | Deliverable | Serves | Role | Check |
|---|---|---|---|---|
| WO4.1 | inspect.sh runs without sudo and prints the exposure sections | C16 | build | `bash -n tools/netdefense/inspect.sh && bash tools/netdefense/inspect.sh > /dev/null` |
| WO4.2 | apply-baseline.sh dry run lists the ufw, sysctl and ARP pin commands and changes nothing | C16 | build | `bash tools/tests/netdefense-dryrun.test.sh` |
| WO4.3 | The allowlist holds the router, loopback and this computer, and no script runs sudo itself | C16 | security | `node tools/tests/netdefense-safety.test.mjs` |
| WO4.4 | The exposure check passes: no non-loopback TCP listener, ufw enabled with incoming DROP | C17 | test | `node tools/netdefense.mjs exposure` |
| WO4.5 | The parser summarizes sample Suricata alerts and CrowdSec decisions | C18 | test | `node tools/tests/netdefense-parse.test.mjs` |
| WO4.6 | The status route answers deployed false when nothing is installed and the numbers when it is | C18 | test | `node tools/tests/netdefense-route.test.mjs` |
| WO4.7 | Every layer is deployed and active (turns green only after TJ's sudo steps) | C19 | security | `bash tools/netdefense/inspect.sh --verify` |

## Done
Every check passes under `mzpi check harness-catchup 4`. WO4.7 stays red until TJ has run the sudo steps in tools/netdefense/INSTALL.md.
