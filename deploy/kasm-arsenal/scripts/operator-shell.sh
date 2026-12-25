#!/bin/sh
# Operator terminal: print the provenance banner, then hand this TTY to bash.
# xfce4-terminal receives only this script path via --command (no quote parsing).
set -eu
printf '\033[2J\033[H\033[1;38;2;193;255;77mSNAPIT // OPERADOR TERMINAL\033[0m\n'
printf '\033[0mFORK: alxTools/TwinDesk @ 4798395\n'
printf 'RUTA: %s\n\n' "$(pwd)"
printf '\033[2mEl repo es tuyo. La consola también.\033[0m\n\n'
exec /bin/bash -i
