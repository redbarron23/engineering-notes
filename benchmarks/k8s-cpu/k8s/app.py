"""CPU lab app: a fixed CPU cost per request plus a small background cost per pod.

WORK_ITERATIONS  sha256 rounds per request (the per-request cost)
IDLE_ITERATIONS  sha256 rounds every 100 ms in a background thread (stands in for the
                 runtime, sidecars and health checks: the per-pod overhead)
"""
import hashlib
import os
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

WORK = int(os.environ.get("WORK_ITERATIONS", "2000"))
IDLE = int(os.environ.get("IDLE_ITERATIONS", "3000"))


def burn(n: int) -> str:
    h = b"cpu-lab"
    for _ in range(n):
        h = hashlib.sha256(h).digest()
    return h.hex()[:8]


def background() -> None:
    while True:
        burn(IDLE)
        time.sleep(0.1)


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        body = burn(WORK).encode() if self.path != "/healthz" else b"ok"
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):  # keep logs quiet
        pass


if __name__ == "__main__":
    threading.Thread(target=background, daemon=True).start()
    ThreadingHTTPServer(("0.0.0.0", int(os.environ.get("PORT", "8080"))), Handler).serve_forever()
