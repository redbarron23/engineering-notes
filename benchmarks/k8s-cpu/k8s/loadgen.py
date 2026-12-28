"""Open-loop load generator (stdlib only): send RATE requests/s to URL for SECONDS.
Prints one line: target_rps,achieved_rps,errors
Usage: python loadgen.py URL RATE SECONDS
"""
import sys
import threading
import time
import urllib.request

url, rate, seconds = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
workers = max(1, min(64, int(rate // 10) + 1))
ok = 0
errors = 0
lock = threading.Lock()
start = time.monotonic()


def worker(offset: float) -> None:
    global ok, errors
    interval = workers / rate
    nxt = start + offset * interval
    while nxt < start + seconds:
        delay = nxt - time.monotonic()
        if delay > 0:
            time.sleep(delay)
        try:
            with urllib.request.urlopen(url, timeout=5) as r:
                r.read()
            with lock:
                ok += 1
        except Exception:
            with lock:
                errors += 1
        nxt += interval


threads = [threading.Thread(target=worker, args=(i / workers,)) for i in range(workers)]
for t in threads:
    t.start()
for t in threads:
    t.join()
elapsed = time.monotonic() - start
print(f"{rate:g},{ok / elapsed:.1f},{errors}", flush=True)
