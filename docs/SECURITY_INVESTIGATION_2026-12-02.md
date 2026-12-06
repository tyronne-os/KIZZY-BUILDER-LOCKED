# Security investigation: deleted logs, account changes, firewall changes
Written 2026-12-01 23:10 CST (New Orleans). Read-only. Nothing was changed, no sudo was used.
Scope window: 2026-11-25 to 2026-12-01 23:05 CST. Trigger: TJ received a Vultr notice that someone or something "can read account"; the notice text itself was not seen.

How to read this: every finding lists the command or file it came from and what it showed. "Unknown" means the evidence on this machine cannot tell. Keys, tokens, passwords and key files were never printed. The account email and the public IP are masked.

## Findings

### F1. Shell history was cleared and permanently turned off, at TJ's own request, on 2026-11-30 12:32 CST
- `ls -la ~/.bash_history ~/.bashrc`: `.bash_history` is 0 bytes, modified 2026-11-30 12:32. `.bashrc` is 3,940 bytes, modified 12:32:35. They are the only two dotfiles changed between 12:00 and 13:00 that day (`find ~ -maxdepth 1 -newermt ...`).
- `tail ~/.bashrc`: the last line is `unset HISTFILE`.
- Claude Code session transcript b542d3d0 (copies of the same history exist in sessions af48e9f2, 4718658b, 27526753, 929936e4, 109c03f3): at 12:32:03 CST the user wrote "please send me a cmd to clear and block access to my bash history". At 12:32:06 the assistant replied with `history -c && history -w && unset HISTFILE ...` and `echo 'unset HISTFILE' >> ~/.bashrc`. The file change landed 29 seconds after that reply.
- Meaning: the timing matches TJ running those two commands. It cannot be proven from the files who typed them. Effect: no shell command history exists on this machine after 2026-11-30 12:32, so commands typed in a terminal since then cannot be reconstructed from history. Agent tool calls are still recorded in the Claude Code transcripts under `~/.claude/projects/`.

### F2. The account password was changed on 2026-11-30 12:11 CST, through the desktop settings screen
- `ls -la /etc/shadow`: modified 2026-11-30 12:11:51. (`/etc/passwd` and `/etc/group` were last modified 2026-11-25 19:35.)
- `/var/log/auth.log` (readable, group adm): 12:10:42 polkit "Operator of unix-session:3 successfully authenticated as unix-user:nola2027 ... org.gnome.controlcenter.user-accounts"; 12:11:05 to 12:11:12 four `passwd ... authentication failure` lines; 12:11:51 `password changed for nola2027` and `gkr-pam: changed password for login keyring`.
- Meaning: someone in the graphical login session of nola2027 changed the password after four failed attempts (consistent with typing the old password wrong). Who was at the keyboard is unknown from the logs. It is 21 minutes before F1.

### F3. Root shells were opened with sudo several times; one stayed open about 22 hours
- `/var/log/auth.log`, `sudo -i` sessions opened by nola2027: 2026-11-30 17:23:02, 17:53:05, 18:00:35; 2026-12-01 16:12:20. Closed: 2026-11-30 18:29:20 and 2026-12-01 15:48:04 (the 18:00:35 session on 11-30 appears to be the one that closed at 15:48 the next day; the log does not name which session closed).
- Root commands recorded: `watch -n 1 'ss -tunp'` (11-30 17:13), `systemctl start geoclue.service` (17:29), `ss -tulnp` (17:53), `bash tools/zap.sh` (18:14:30 and 18:16:24), `apt-get install xdotool wmctrl` (12-01 16:12:26).
- Failed or refused sudo: 11-30 17:12:33 `authentication failure`; 18:00:16 and 18:12:32 `a password is required ... COMMAND=/usr/bin/true`. A `sudo true` probe is what a tool uses to test whether sudo works without a password; both were refused.
- `dpkg.log`: packages installed in the window were the build tools on 11-30 05:09 and `wmctrl`/`xdotool` on 12-01 16:12. No security or network packages were added or removed.
- Unknown: whose hands were on each root shell. The log shows the user name only.

### F4. No new local accounts, no remote login path
- `awk -F: '$3>=1000||$3==0' /etc/passwd`: only `root`, `nobody`, `nola2027`. `getent group sudo adm`: only nola2027 in sudo.
- `/etc/sudoers.d`: only `pwfeedback` (2018) and `README` (2024); nothing new.
- `~/.ssh` is an empty directory (no `authorized_keys`). `systemctl is-active ssh sshd`: inactive. `grep -ciE "sshd|Failed password|invalid user" /var/log/auth.log`: 0 matches.
- `last -n 25 -F`: only local console logins by nola2027 (tty2). Every logout from 11-25 to 11-30 is marked `crash`, which means the machine was powered off or reset without a clean shutdown eight times in that period. The cause is unknown.
- Unknown: what changed in `/etc/passwd` and `/etc/group` at 2026-11-25 19:35 (no earlier copy to compare; the file now holds only the three accounts above).

### F5. Network exposure on this laptop: every TCP listener is loopback only
- `ss -ltnup`: TCP listeners are all on 127.0.0.1 or ::1 (Kizzy 8099 and 8098, OpenCode 49375, Ollama 11434, local-ai 8080, ports 8096 and 8097, CUPS 631, the Claude session port).
- UDP listeners reachable from the network: 5353 (mDNS), `0.0.0.0:47354` and `[::]:39846` (owner process not visible without root). Unknown: which program owns 47354 and 39846.
- The Kizzy server is bound to 127.0.0.1 in code (`HOST = '127.0.0.1'` at `server/server.mjs:127`).

### F6. Traffic blocked by the local firewall, from inside the WiFi
- `systemctl is-active ufw`: active. `ufw status` needs root.
- `/var/log/ufw.log` (readable): 7,298 `UFW BLOCK` lines from 2026-11-25 00:11 to 2026-12-01 23:03. Top sources: 192.168.1.254 (the router, 3,497, protocol 2 which is multicast group membership), 192.168.1.65 (3,371), 160.79.104.10 (177, a cloud address on the zap "never block" list), 192.168.1.79 (37, this laptop's own address), 192.168.1.69 (25).
- 192.168.1.65 resolves as "Crib" (`getent hosts`). All 3,371 blocked packets are UDP, all 370 bytes, aimed at 887 different destination ports, on 11-25, 11-26, 11-28, 11-29 (1,170) and 12-01 (396). Meaning: it is a device on the same WiFi (CATHY25, WPA2) repeatedly sending identical small UDP packets at this laptop; all were blocked. The uniform size and the one-protocol pattern look like device discovery or a streaming or casting protocol rather than a port scan, but that is a reading of the pattern, not a proven fact. Unknown: what "Crib" is.
- 192.168.1.79 and 192.168.1.69 blocks are UDP port 3702 (WS-Discovery), the normal printer and device discovery port.
- Nothing in the log shows a LAN device reaching a TCP service on this laptop.

### F7. Local firewall configuration: no evidence of recent edits, but the rules themselves cannot be read
- `ls -la /etc/ufw`: `ufw.conf` 2026-11-15 03:28; `after.rules` and `after6.rules` 2026-11-17 21:56; `user.rules` and `user6.rules` are root-only and were not readable.
- `dpkg.log`: ufw was configured 2026-11-14 and not changed since.
- No `ufw`, `iptables`, `nft` or `firewall-cmd` command appears in any Claude Code transcript (`grep` over `~/.claude/projects/*/*.jsonl`), and shell history is empty (F1), so a manual rule change in a terminal cannot be ruled out.
- `tools/zap.sh` (created 2026-11-30 18:14, tracked in git, commits 281c308 and 66879d9) adds `ufw deny` rules for chosen addresses. It was run as root twice (F3) but `~/zap-evidence/zaps.log`, where every zap is supposed to be recorded, does not exist; the folder is empty. So no completed zap is on record.
- Unknown: the current contents of `user.rules`.

### F8. Vultr account (read-only API calls made for this investigation, 2026-12-01 about 23:05 CST)
Calls: GET /account, /users, /firewalls and each group's /rules, /instances, /bare-metals, /ssh-keys, /startup-scripts, /api-keys, /inference, /billing/history, /snapshots, /blocks. The key came from `~/.config/kizzy/providers.json` (provider `vultr`) and was never printed.
- Users: exactly one user on the account (the owner, email masked `T***@BERYLIZE.COM`), `api_enabled: true`, with the full permission set: root, manage_users, billing, provisioning, firewall, activity_logs and the rest. No other user exists. Nobody else can sign in under /users.
- The API key Kizzy uses has the same full owner permissions (/account returned the same list). That is a key that can create and destroy anything and read billing. It is stored in plain text in a mode-600 file.
- `/api-keys` returned 404, so the API does not list API keys; the list of keys can only be seen in the Vultr web panel.
- Servers, bare metal, SSH keys, startup scripts, volumes, snapshots: none exist right now.
- Inference subscription "KIZZY HARNESS" created 2026-12-01 02:31 UTC (= 2026-11-30 20:31 CST), matching the 20:31 save time in `providers.json` and the Vultr watch log.
- Billing: payment of $250 credit on 2026-11-27 15:42 UTC; invoice #31086904 for $6.90 on 2026-12-01; credit balance $243.10; pending charges $0.48.
- Firewall groups: `LOCK` (created 2026-11-30 11:18:46, modified 12:15:00) with two rules, SSH and ICMP from a single address 108.212.164.x/32 ("Owner SSH only", "Owner ICMP only"); `loft-gpu` (created 2026-11-30 23:22:36) with one rule, SSH from the same single address. Neither group is attached to a server now. The API timestamps have no time zone, so they cannot be matched exactly to CST. Unknown: whether 108.212.164.x is TJ's own home address.

### F9. The Vultr watcher on this laptop recorded the account changes, with monitoring gaps and some test entries
- `~/.config/systemd/user/vultr-watch.timer`: runs `tools/vultr-watch.py` every 5 minutes since 2026-11-30 18:07 (read-only: it only does GET calls and writes `~/vultr-watch.log`).
- `~/vultr-watch.log` (15 lines): 11-30 18:07:15 "Vultr watch is on" with the starting point of 1 user, 1 firewall, credit $243.10. At 18:07:23 to 18:07:56 it logged a "server removed mystery ... 1.2.3.4", "new firewall LOCK", "new server NOT STARTED BY KIZZY crypto-miner ... 9.9.9.9" and its removal. 1.2.3.4 and 9.9.9.9 are placeholder addresses, and the API shows no such servers, so these look like the tool's self-test written into the real alert log. This is a reading from the addresses; it is not proven.
- Real changes it logged: 11-30 20:33 inference subscription created; 22:24 server `kizzy-loft` (ord, 137.220.x.x) created, SSH key `kizzy-vultr` added, firewall `loft-gpu` created; 22:46 server removed; 12-01 22:30:46 "SSH key removed kizzy-vultr".
- No alert about a new user, a new access right, or any firewall rule change by anyone other than the owner.
- Monitoring gaps: the watcher failed on 12-01 at 17:29, 17:34, 21:33 and 22:19 (DNS failure and TLS timeout). During those windows no check ran. It only writes a line when something changes or fails, so silence between lines is not a gap.
- Unknown: who removed the `kizzy-vultr` SSH key on 12-01 at 22:30 (the watcher records the change, not the actor), and who destroyed `kizzy-loft` at 22:46 on 11-30. The Vultr activity log in the web panel records the actor and the source address.

### F10. File and log deletions found
- No log file on this machine shows truncation or a missing section. `journalctl --since 2026-11-25` returns continuously; the journal has 405 MB and eight boot records. `/var/log/auth.log` is intact (rotated normally on 11-25). `data/builder-audit.jsonl` (kept by the Kizzy server) runs unbroken from 2026-11-24 to now.
- Boot records overlap: boot -1 is listed from 2026-10-15 10:58 to 2026-11-30 09:03 while boots on 11-25 to 11-30 sit inside that range. The system clock appears to have been out of step at some boots. Cause unknown; it is not evidence of deletion.
- Deliberate deletions inside the app: `data/builder-audit.jsonl` records 9 `project.delete` events (11-24 to 11-28, project IDs only). `data/vault-deletions.jsonl` (11-27 21:01) records deleted video files from the "mirrors stay in sync" rule.
- Git (`git log --diff-filter=D --since=2026-11-25`): 11-30 19:34 commit a2481e7 removed 17 files under `apps/job-hunt/` and `web/job-hunt-live.html`; 11-30 18:28 commit 3890c0d removed 7 model YAML files; 11-29 20:44 `tools/tmp-dbg.mjs`; 11-29 20:43 and 11-27 21:40 commits stopped tracking `data/mastergen.jsonl`, `data/thebar-runs.jsonl`, `data/neocortex.json`, voices and chats (the files themselves remain on disk, they only left git).
- Who deleted `apps/job-hunt`: Claude Code session 109c03f3 and its copies show `rm web/job-hunt-live.html && rm -rf apps/job-hunt` at 2026-12-01 01:34:16 UTC (= 11-30 19:34:16 CST), 4 seconds before the commit at 19:34. The directory no longer exists. Git history still has the 17 tracked files; anything that was in `apps/job-hunt/logs/` and not tracked is not recoverable from git. `server/server.mjs` lines 3738 to 3763 still point at `apps/job-hunt/`, so those routes now fail. Unknown: the user message that asked for the deletion (the transcript shows the task item "Delete job-hunt-live.html and apps/job-hunt/" without the instruction text).
- `~/.local/share/opencode/opencode.db` is current (modified 2026-12-01 23:02). `logs/server.log` last written 12-01 19:13 because later server runs wrote to a different log path.

### F11. What "can read account" could mean, from what the Vultr API shows (D)
- The Vultr API shows one user (the owner) and no second user, so the notice is not explained by an extra person on the account.
- The only thing with broad read access that exists outside the owner's browser login is the API key in `~/.config/kizzy/providers.json`, which carries the full owner permissions. Kizzy, the Vultr watcher, the DeepSeek route and the Vultr GPU tools all use it.
- The notice may also refer to a new API key, a newly authorized app, or a login that appears in the web panel's activity log; the API cannot list those. Unknown until the notice text and the panel's Activity Log are seen.

## Unknowns and what is needed to confirm
1. The exact text, sender and time of the Vultr notice. Ask TJ to forward it (check the sender domain and that no link was clicked).
2. Vultr web panel, TJ logged in: Account > Activity Log (every login, key change, firewall change, deletion, with source address and time); Account > API (the list of API keys and the access control allow list); Account > Users. This is the only place that names the actor behind F9's SSH key and server removals.
3. Sudo on this laptop: `sudo ufw status verbose` and a read of `/etc/ufw/user.rules` (F7); `sudo ss -ulnp` to name the owners of UDP 47354 and 39846 (F5); `sudo lastb` and `sudo journalctl _COMM=sudo` (F3); `sudo cat /var/log/btmp` summary for failed console logins.
4. What device "Crib" at 192.168.1.65 is, and whether TJ owns it (F6). Router admin page: connected device list and MAC d8:13:99:f4:67:9c.
5. Whether TJ typed the password change at 12:11 on 11-30 (F2) and ran the history commands at 12:32 (F1).
6. Whether TJ asked for the `apps/job-hunt` deletion (F10).
7. What the eight "crash" logouts between 11-25 and 11-30 were (F4): power loss, freeze or hard reset.

## Recommended immediate actions
1. In the Vultr web panel, review Activity Log, API keys and Users now; revoke any key or user TJ does not recognise. Turn on the API access control list so the key only works from this laptop's public address.
2. Replace the Vultr API key stored in `~/.config/kizzy/providers.json` (provider `vultr`) with a restricted one if Vultr allows it, and rotate it either way after step 1, because it holds root-level rights and sits in a plain file.
3. Keep the `vultr-watch` timer running (it recorded every real change this week). Add a notice when the check itself fails, since it failed four times on 12-01.
4. Re-enable shell history, or accept that terminal commands are not recorded: remove `unset HISTFILE` from `~/.bashrc` if an audit trail is wanted. This is TJ's choice; F1 shows it was TJ's own request.
5. Run the sudo checks in Unknown 3 to read the real firewall rules and name the owners of the two open UDP ports.
6. Identify "Crib" (192.168.1.65). If it is not a known device, block it at the router; the laptop firewall is already dropping its packets.
7. Fix or remove the dangling `apps/job-hunt` routes in `server/server.mjs` (lines 3738 to 3763) so a deleted folder does not produce failing requests.
