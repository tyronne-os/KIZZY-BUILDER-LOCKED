# KIZZY STEALTH, KIZZY LAB and TYRONNE-OS
2026-11-29 07:50 CST. A plan only: nothing here is built, rented or bought yet. Prices are Vultr's, read the same morning.

## Index
1. [Charter](#1-charter)
2. [Do first: old keys](#2-do-first-old-keys)
3. [KIZZY LAB on Vultr](#3-kizzy-lab-on-vultr)
4. [Build, do not clone](#4-build-do-not-clone)
5. [TYRONNE-OS, Thursday 2026-12-03](#5-tyronne-os-thursday-2026-12-03)

## 1. Charter
Goal: privacy from intruders and from model providers, without losing the community or the research.

| Zone | What lives there | May leave the computer? |
|---|---|---|
| Vault | TJ mode, memory, keys, voices, new ideas, security research | Never |
| Workshop | Code you are willing to show a provider | To Vultr or NVIDIA by your choice |
| Window | YouTube (Matthew Berman and others), research papers | Reading only; nothing from it is run |

Truth: any hosted model reads what you send it. Full privacy exists only for what runs on hardware you hold.

## 2. Do first: old keys
Git history on this repository holds old keys: GitHub (1), NVIDIA (2), OpenCode (2), Hugging Face (1), Kaggle (1).
One OpenCode key is still in use. History has been pushed to the private GitHub repository and to the Hugging Face mirror.
1. Revoke every one at its provider, then make new ones for what you still use.
2. At Hugging Face, make the `kizzy-builder-locked` Space private or delete it.
3. Turn on two-step sign-in for GitHub, Vultr, NVIDIA, Hugging Face and your email; review active sessions.
4. In Vultr, delete any API key you do not recognise.

## 3. KIZZY LAB on Vultr
### 3.1 The pieces
```
your laptop ==WireGuard (encrypted)==> gateway server ---- private network (VPC) ----> model server
```
| Piece | What it is | Cost |
|---|---|---|
| Gateway | Small server running WireGuard, your own VPN | $5 a month (1 GB) |
| Firewall group | Vultr's filter: only the WireGuard port is open | free |
| VPC | Private network between your servers | free |
| Model server | Rented only while you work, then destroyed | see 3.2 |
| Storage | Model files, so they are not downloaded every time | from $6 a month |

### 3.2 Can it run an uncensored DeepSeek V4.1 Flash?
The model has 552 billion parameters. Third parties publish uncensored ("abliterated") builds; nothing needs gutting by you.
The largest GPU in stock for this account has 96 GB, far too small. The way in is a bare-metal machine with a lot of
memory running a compressed build on the processor.

| In stock | Memory | Per hour | $250 credit buys | Fit |
|---|---|---|---|---|
| vbm-24c-256gb-amd | 256 GB | $0.99 | about 250 h | only the most compressed builds, tight |
| vbm-24c-384gb-amd5 | 384 GB | $0.73 | about 340 h | best value |
| vbm-32c-755gb-amd | 768 GB | $1.99 | about 125 h | room for better quality |

**Expect it to be very slow** on a processor, likely a few words a second or less. This is an estimate, not a test.
Model file sizes must be read from the file list before renting. Bare metal bills until destroyed.

The fast alternative: a smaller uncensored model (about 30 billion parameters) on a 48 GB GPU at $1.67 an hour.
Recommended: keep DeepSeek free on Vultr Inference for ordinary work, and use the Lab only for what must stay off shared services.

### 3.3 What the Lab does and does not protect
- Does: no shared model service reads your prompts; the model server has no public ports; your own provider-side logs only.
- Does not: Vultr owns the hardware and could in principle access it; the account is in your name, so this is privacy, not anonymity.
- Test only machines you own. Scanning others breaks Vultr's use policy and gets the account closed.

### 3.4 Order, when you say go
1. Write the setup as code (firewall, WireGuard, model server, destroy-all) and test it with a fake.
2. Gateway only ($5 a month). Connect the laptop.
3. One three-hour model trial (about $2 to $6). Measure speed. Destroy.
4. Decide from the measurement.

## 4. Build, do not clone
Direction from TJ: new projects in Rust, no npm, no borrowed code, credit to creators.
- Ideas from videos and papers are read, then written by us. Credit goes in `CREDITS.md`.
- Rust does not remove supply-chain risk: its packages can be poisoned too. Rule: standard library first; a short list of
  well-reviewed packages, version-pinned and copied into the repository. **Never write our own cryptography.**
- Today's Kizzy is JavaScript with npm packages. Move it piece by piece, smallest first (the relay), not all at once.
- The plugins installed on 2026-11-29 are borrowed code. Keep or remove each deliberately.

## 5. TYRONNE-OS, Thursday 2026-12-03
Truth first: an operating system written from nothing takes years. What can be started Thursday and used soon:
a locked-down system on a proven Linux kernel, with your own programs in Rust on top.

| Wish | How | Limit |
|---|---|---|
| I reach the internet, it cannot reach me | Firewall drops all incoming; no listening services | What you download or open can still be hostile |
| No SSH, no remote access | Not installed at all | Repairs need you at the keyboard |
| No administrator to steal | Root login locked; system files read-only | Something must still apply updates, locally |
| Mine | Rust shell, voice control, Kizzy as the front end | Kernel and drivers are not ours |

Thursday's goal: a bootable USB test image, run beside Zorin, never over it. Bring: a spare 32 GB USB stick and a full
backup of this laptop. Build nothing on the laptop's only copy.
