#!/usr/bin/env bash
# Adds 16 GB of swap from free disk, so local models stop being killed when memory runs out.
#   sudo bash tools/more-memory.sh        undo: sudo swapoff /swapfile2 && sudo rm /swapfile2 && sudo sed -i '\#^/swapfile2 #d' /etc/fstab
set -e
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
if swapon --show=NAME --noheadings | grep -qx /swapfile2; then echo "Already added."; swapon --show; exit 0; fi
[ ! -e /swapfile2 ] || { echo "/swapfile2 exists but is not in use. Nothing changed."; exit 1; }
[ "$(df --output=avail -BG / | tail -1 | tr -dc 0-9)" -ge 40 ] || { echo "Less than 40 GB free. Nothing changed."; exit 1; }
fallocate -l 16G /swapfile2
chmod 600 /swapfile2
mkswap /swapfile2 >/dev/null
swapon /swapfile2
grep -q '^/swapfile2 ' /etc/fstab || echo '/swapfile2 none swap sw 0 0' >> /etc/fstab
echo "Done:"; swapon --show; free -h
