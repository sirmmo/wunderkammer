#!/bin/sh
# The Discord Activity's headless smoke: a fake Discord (client frame + API: fake_discord.py,
# parent.html), Discord's proxy emulated by nginx (nginx.conf: this checkout at `/`, the mappings
# under /.proxy/), a local Lilienstern, wunderkammer-activity, and Playwright driving three people
# in one call (smoke.mjs). Containers are named wkd-*, on the host's network, and stopped at the end.
#   sh tests/activity/run.sh [path to the wunderkammer-activity checkout]   (default ../wunderkammer-activity)
# Needs Docker and the images lilienstern-server:<tag> (LIL_IMAGE), nginx:1.27-alpine,
# python:3.12-slim and mcr.microsoft.com/playwright:v1.49.1-noble. Nothing real of Discord is used:
# the client secret is a throwaway written here.
set -e
cd "$(dirname "$0")/../.."
game=$(pwd)
svc=$(cd "${1:-../wunderkammer-activity}" && pwd)
here=$game/tests/activity
work=${WORK:-$(mktemp -d)}
mkdir -p "$work/certs" "$work/pw" "$work/shots"
LIL_IMAGE=${LIL_IMAGE:-lilienstern-server:latest}
# The production list (lilienstern deploy/server/stack.yml) and the Activity's origin: the change
# README.md (Discord) asks for. LIL_ORIGINS_NOW is the list as deployed, to show it refuses.
LIL_ORIGINS_NOW='https://ingmmo.com,https://www.fantasymaps.org,https://aotm.justplaybo.it,https://agents.ofthemultiverse.org,https://charsheet-demo.netlify.app,http://localhost,http://127.0.0.1,https://*.builds.wavedashcdn.com,https://*.itch.zone'
LIL_ORIGINS_NEW="$LIL_ORIGINS_NOW,https://1588084298362261668.discordsays.com"

fake=
cleanup() {
  docker rm -f wkd-lil wkd-lil-now wkd-svc wkd-proxy >/dev/null 2>&1 || true
  [ -z "$fake" ] || kill "$fake" 2>/dev/null || true
}
trap cleanup EXIT
cleanup

head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$work/secret"
openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=127.0.0.1 -keyout "$work/certs/key.pem" -out "$work/certs/cert.pem" 2>/dev/null
chmod 644 "$work/certs/key.pem" "$work/secret"

python3 "$here/fake_discord.py" "$work/secret" > "$work/fake.log" 2>&1 &
fake=$!
docker run -d --name wkd-lil --network host -e LIL_ADDR=127.0.0.1:18099 -e LIL_DATA= -e "LIL_ORIGINS=$LIL_ORIGINS_NEW" "$LIL_IMAGE" >/dev/null
docker run -d --name wkd-lil-now --network host -e LIL_ADDR=127.0.0.1:18098 -e LIL_DATA= -e "LIL_ORIGINS=$LIL_ORIGINS_NOW" "$LIL_IMAGE" >/dev/null
docker build -q -t wunderkammer-activity:smoke "$svc" >/dev/null
docker run -d --name wkd-svc --network host -e WK_ADDR=127.0.0.1:18080 -e WK_DISCORD_API=http://127.0.0.1:18090 \
  -v "$work/secret:/run/secrets/discord_wunderkammer_secret:ro" wunderkammer-activity:smoke >/dev/null
docker run -d --name wkd-proxy --network host -v "$here/nginx.conf:/etc/nginx/nginx.conf:ro" -v "$work/certs:/certs:ro" -v "$game:/game:ro" nginx:1.27-alpine >/dev/null
sleep 2

# Lilienstern and the Activity's origin: refused by the list as deployed, let in with it added.
ws() { curl -s -o /dev/null -w '%{http_code}' -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' \
  -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' -H 'Origin: https://1588084298362261668.discordsays.com' --max-time 3 "http://127.0.0.1:$1/ws" || true; }
now=$(ws 18098); new=$(ws 18099)
echo "Lilienstern, Origin https://1588084298362261668.discordsays.com: as deployed $now, with the origin added $new"
[ "$now" = 403 ] && [ "$new" = 101 ] || { echo "FAIL the origin check is not as expected" >&2; exit 1; }

[ -d "$work/pw/node_modules/playwright" ] || docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$work/pw:/w" -w /w node:22-slim sh -c 'npm init -y >/dev/null && npm i --silent playwright@1.49.1 >/dev/null'
cp "$here/smoke.mjs" "$work/pw/smoke.mjs"
docker run --rm --network host -v "$work/pw:/w" -v "$work/shots:/shots" -w /w -e SHOTS=/shots mcr.microsoft.com/playwright:v1.49.1-noble node smoke.mjs
status=$?
echo "screenshots: $work/shots"
exit $status
