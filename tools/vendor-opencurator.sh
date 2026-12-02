#!/bin/sh
# Copies the OpenCurator engine (https://github.com/sirmmo/opencurator) into vendor/opencurator/:
# its modules (src/), the simulator and the checker (tools/), its licence; and notes the version
# and commit in vendor/opencurator/VERSION.
#   sh tools/vendor-opencurator.sh [path to an opencurator checkout]   (default: ../opencurator,
#   or $OPENCURATOR)
# Wunderkammer changes nothing in vendor/: change the engine there, and copy it again.
set -e
cd "$(dirname "$0")/.."
src=${1:-${OPENCURATOR:-../opencurator}}
[ -f "$src/src/engine.js" ] || { echo "no OpenCurator checkout at $src" >&2; exit 1; }
dst=vendor/opencurator
rm -rf "$dst"
mkdir -p "$dst/tools"
cp -r "$src/src" "$dst/"
cp "$src/LICENSE" "$src/package.json" "$dst/"
cp "$src/tools/simulate.mjs" "$src/tools/check.mjs" "$dst/tools/"
version=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$src/package.json")
commit=$(git -C "$src" rev-parse --short=12 HEAD 2>/dev/null || echo unknown)
dirty=$(git -C "$src" status --porcelain --untracked-files=no 2>/dev/null | grep -q . && echo " (with uncommitted changes)" || true)
printf 'opencurator %s\ncommit %s%s\ncopied %s by tools/vendor-opencurator.sh\n' "$version" "$commit" "$dirty" "$(date -u +%Y-%m-%d)" > "$dst/VERSION"
cat "$dst/VERSION"
