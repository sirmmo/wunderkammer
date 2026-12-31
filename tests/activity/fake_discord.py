"""A stand-in for Discord, for the Activity's headless smoke (tests/activity/run.sh). Nothing real.

  http://localhost:3333/parent.html?user=alice&instance=i-1   the Discord client: it frames the game
      (GAME, the emulated proxy) with frame_id/instance_id/platform and answers the Embedded App
      SDK's postMessage RPC (parent.html). The SDK takes messages from http://localhost:3333.
  http://127.0.0.1:18090                                      Discord's API for wunderkammer-activity:
      POST /oauth2/token (checks the test client secret), GET /users/@me; and, for parent.html,
      /fake/join and /fake/participants (who has the Activity open in an instance).

    python3 tests/activity/fake_discord.py <test secret file>
"""

import json
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
SECRET = Path(sys.argv[1]).read_text().strip() if len(sys.argv) > 1 else "test-secret"
APP_ID = "1588084298362261668"
USERS = {
    # Alice has a picture of her own (the smoke serves it from the emulated CDN in parent.html);
    # Bob and Carla have none (the game shows the cabinet's crest, not Discord's default pictures).
    "alice": {"id": "300000000000000001", "username": "alice", "global_name": "Alice Ashmole", "discriminator": "0", "avatar": "a" * 32, "public_flags": 0, "bot": False, "flags": 0},
    "bob": {"id": "300000000000000002", "username": "bob", "global_name": "Bob", "discriminator": "0", "avatar": None, "public_flags": 0, "bot": False, "flags": 0},
    "carla": {"id": "300000000000000003", "username": "carla", "global_name": "Carla", "discriminator": "0", "avatar": None, "public_flags": 0, "bot": False, "flags": 0},
}
instances = {}   # instance id -> {user key: last seen}
lock = threading.Lock()
log = []


class Api(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, status, obj, ctype="application/json", extra=None):
        b = obj if isinstance(obj, bytes) else json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Access-Control-Allow-Origin", "*")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        n = int(self.headers.get("Content-Length", "0"))
        form = dict(urllib.parse.parse_qsl(self.rfile.read(n).decode()))
        if self.path == "/oauth2/token":
            ok = form.get("client_secret") == SECRET and form.get("client_id") == APP_ID and form.get("grant_type") == "authorization_code"
            who = form.get("code", "").replace("fakecode", "")
            log.append({"token_exchange": who, "secret_ok": ok})
            if not ok:
                return self.reply(401, {"error": "invalid_client"})
            if who not in USERS:
                return self.reply(400, {"error": "invalid_grant"})
            return self.reply(200, {"access_token": f"faketoken{who}", "token_type": "Bearer", "expires_in": 604800, "refresh_token": "x", "scope": "identify"})
        self.reply(404, {"error": "no"})

    def do_GET(self):
        u = urllib.parse.urlsplit(self.path)
        q = dict(urllib.parse.parse_qsl(u.query))
        if u.path == "/users/@me":
            who = self.headers.get("Authorization", "").replace("Bearer faketoken", "")
            return self.reply(200, USERS[who]) if who in USERS else self.reply(401, {"message": "401: Unauthorized"})
        if u.path in ("/fake/join", "/fake/leave", "/fake/participants"):
            with lock:
                inst = instances.setdefault(q.get("instance", ""), {})
                if u.path == "/fake/join" and q.get("user") in USERS:
                    inst[q["user"]] = time.time()
                if u.path == "/fake/leave":
                    inst.pop(q.get("user"), None)
                people = [USERS[k] for k, t in sorted(inst.items(), key=lambda kv: kv[1])]
            return self.reply(200, {"participants": people})
        if u.path == "/fake/log":
            return self.reply(200, log)
        self.reply(404, {"error": "no"})


class Parent(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        files = {"/parent.html": ("parent.html", "text/html")}
        if path not in files or not (HERE / files[path][0]).exists():
            self.send_response(404)
            self.end_headers()
            return
        b = (HERE / files[path][0]).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", files[path][1])
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)


if __name__ == "__main__":
    api = ThreadingHTTPServer(("127.0.0.1", 18090), Api)
    parent = ThreadingHTTPServer(("127.0.0.1", 3333), Parent)
    threading.Thread(target=api.serve_forever, daemon=True).start()
    print("fake Discord: client http://localhost:3333/parent.html, API http://127.0.0.1:18090", flush=True)
    parent.serve_forever()
