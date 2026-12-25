#!/bin/sh
# Launch TwinDesk from the forked commit inside this Kasm workspace.
set -eu
export DISPLAY=${DISPLAY:-:1}
LINUX=/opt/snapit/arsenal/forks/TwinDesk/linux
ELECTRON="$LINUX/node_modules/electron/dist/electron"
LOG="$HOME/.snapit-twindesk.log"
if [ ! -x "$ELECTRON" ]; then echo 'SnapIt: runtime de TwinDesk no encontrado' >> "$LOG"; exit 1; fi
cd "$LINUX"
echo "[$(date -u +%FT%TZ)] launch alxTools/TwinDesk @ 4798395" >> "$LOG"
exec "$ELECTRON" --no-sandbox --disable-gpu --disable-dev-shm-usage . >> "$LOG" 2>&1
