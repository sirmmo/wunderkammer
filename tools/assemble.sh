#!/bin/sh
# Assembles a build of Wunderkammer into a folder (for the site, Wavedash and itch.io alike):
#   sh tools/assemble.sh <folder>
# the page, the terms and the privacy policy, its code, the engine's modules, the game folder, the fonts and icons, and the data:
# artworks.json (and artworks-long.json, both sets, for the long campaign), stats.json, the credits
# and the open-data exports, with the works' images and raw
# records packed (tools/pack-assets.mjs) instead of data/img/ and data/raw/, one file per work.
# The service worker is not copied: the site adds it (Pages workflow); the platforms do without.
set -e
cd "$(dirname "$0")/.."
out=${1:?usage: sh tools/assemble.sh <folder>}
mkdir -p "$out/vendor/opencurator" "$out/data"
cp -r index.html terms.html privacy.html style.css manifest.webmanifest icons js game fonts "$out/"
cp -r vendor/opencurator/src vendor/opencurator/LICENSE vendor/opencurator/VERSION "$out/vendor/opencurator/"
cp -r data/artworks.json data/stats.json data/CREDITS.md data/export "$out/data/"
[ ! -f data/artworks-long.json ] || cp data/artworks-long.json "$out/data/"
node tools/pack-assets.mjs data "$out/data/packs"
