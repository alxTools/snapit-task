#!/bin/sh
# Kasm runs this as kasm-user after the desktop is ready.
export DISPLAY=${DISPLAY:-:1}
/usr/bin/desktop_ready
sleep 0.4
# Fill a 16:10 Kasm display with the complete Arsenal gallery. If the VNC
# output uses another mode, keep the Kasm default instead of failing startup.
if command -v xrandr >/dev/null 2>&1; then
  xrandr --output VNC-0 --mode 1680x1050 >/dev/null 2>&1 || true
  sleep 0.5
fi
# Keep the SnapIt geometry dark even behind the operator board.
xfconf-query -c xfce4-desktop -p /backdrop/screen0/monitor0/workspace0/last-image -s /usr/share/backgrounds/bg_default.png 2>/dev/null || true
/usr/local/bin/snapit-arsenal >/dev/null 2>&1 &
