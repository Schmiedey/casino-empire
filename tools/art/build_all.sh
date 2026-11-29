#!/bin/bash
# Renders every asset, retrying after the occasional Metal crash (finished frames are skipped), then packs.
cd "$(dirname "$0")"
PY=$(command -v python3.14 || command -v python3); $PY textures.py  # needs numpy and Pillow
for g in "$@"; do
  for attempt in 1 2 3 4 5; do
    blender -b --factory-startup -P render.py -- $g > out/log_$g.txt 2>&1 && ! grep -q "Traceback" out/log_$g.txt && { echo "$g ok"; break; }
    echo "$g failed attempt $attempt"; grep -A4 Traceback out/log_$g.txt | head -n 8
  done
done
