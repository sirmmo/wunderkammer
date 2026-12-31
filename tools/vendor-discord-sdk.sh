#!/bin/sh
# Bundles Discord's Embedded App SDK (@discord/embedded-app-sdk, MIT) into one ES module,
# vendor/discord-sdk/sdk.mjs, for the Discord Activity (js/activity.js). It is loaded only when
# the page runs inside Discord (a `frame_id` and an `instance_id` on its address): the web build,
# itch.io and Wavedash never fetch it.
#   sh tools/vendor-discord-sdk.sh [version]     (default: the pinned one below)
# Needs Docker (the server's own node is too old): npm fetches the exact version, esbuild bundles
# the package's ES modules (it already carries its dependencies: zod, uuid, eventemitter3,
# big-integer, decimal.js-light, lodash.transform, tslib, all MIT or Unlicense).
set -e
cd "$(dirname "$0")/.."
version=${1:-2.5.0}
dst=vendor/discord-sdk
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$work:/w" -w /w node:22-slim sh -c "
  npm pack --silent @discord/embedded-app-sdk@$version >/dev/null &&
  mkdir pkg && tar xzf discord-embedded-app-sdk-$version.tgz -C pkg &&
  npx --yes esbuild@0.24.0 pkg/package/output/index.mjs --bundle --format=esm --minify --legal-comments=eof --target=es2020 --outfile=sdk.mjs"
rm -rf "$dst"
mkdir -p "$dst"
cp "$work/sdk.mjs" "$dst/sdk.mjs"
cp "$work/pkg/package/LICENSE.md" "$dst/LICENSE.md"
sum=$(sha256sum "$work/discord-embedded-app-sdk-$version.tgz" | cut -c1-64)
printf '@discord/embedded-app-sdk %s (MIT, https://github.com/discord/embedded-app-sdk)\nnpm tarball sha256 %s\nbundled %s by tools/vendor-discord-sdk.sh (esbuild 0.24.0, minified)\n' "$version" "$sum" "$(date -u +%Y-%m-%d)" > "$dst/VERSION"
cat "$dst/VERSION"
