#!/bin/sh
# Zips the playable game (no dev tools or art sources) for itch.io or any static host.
set -e
cd "$(dirname "$0")/.."
node tools/preload.mjs
mkdir -p dist
rm -f dist/casino-empire.zip
zip -rq dist/casino-empire.zip index.html style.css theme.css title.css season.css favicon.svg og.jpg ./*.js assets
echo "dist/casino-empire.zip ($(du -h dist/casino-empire.zip | cut -f1))"
