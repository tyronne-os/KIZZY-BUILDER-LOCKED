#!/usr/bin/env bash
# Removes printing, scanning and game-mode packages, and turns off the Xbox controller driver.
# Checked 2026-11-30 18:11 CST: none of these are needed by the Zorin desktop. Six printer packages it needs stay,
# with the printer service switched off.   Run: sudo bash tools/remove-printers-games.sh
set -e
[ "$(id -u)" = 0 ] || { echo "Run it with sudo."; exit 1; }
PKGS="bluez-cups cups cups-browsed cups-core-drivers cups-daemon cups-filters cups-filters-core-drivers cups-ipp-utils cups-pk-helper cups-ppdc cups-server-common hplip hplip-data ipp-usb printer-driver-all printer-driver-brlaser printer-driver-c2050 printer-driver-c2esp printer-driver-cjet printer-driver-dymo printer-driver-escpr printer-driver-foo2zjs printer-driver-foo2zjs-common printer-driver-fujixerox printer-driver-gutenprint printer-driver-hpcups printer-driver-indexbraille printer-driver-m2300w printer-driver-min12xxw printer-driver-oki printer-driver-postscript-hp printer-driver-ptouch printer-driver-pxljr printer-driver-sag-gdi printer-driver-splix sane-airscan sane-utils simple-scan system-config-printer-common system-config-printer-udev gamemode gamemode-daemon libgamemode0 libgamemodeauto0 libgamemode0:i386 libgamemodeauto0:i386"
echo "Checking nothing else would be removed..."
extra=$(apt-get -s purge $PKGS 2>/dev/null | awk '/^Purg/{print $2}' | grep -iE "zorin|gnome-shell$|gnome-session|nautilus|gnome-control-center" || true)
[ -z "$extra" ] || { echo "Stopped: would also remove $extra. Nothing changed."; exit 1; }
systemctl disable --now cups.service cups.socket cups.path cups-browsed.service 2>/dev/null || true
apt-get purge -y $PKGS
apt-get autoremove -y
systemctl mask cups.service cups.socket cups-browsed.service 2>/dev/null || true
echo "blacklist xpad" > /etc/modprobe.d/no-xbox-controller.conf
modprobe -r xpad 2>/dev/null || true
echo "Done. Printer service:"; systemctl is-active cups 2>/dev/null || true
