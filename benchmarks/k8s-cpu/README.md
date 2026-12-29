# Kubernetes CPU model: pods, requests per second and collinearity

Supports the LinkedIn series on predicting pod CPU with a linear model. The model is

```
cpu_cores = w_pods × pods + w_rps × requests_per_second
```

`w_pods` is the CPU each pod uses just by running (runtime, sidecars, health checks); `w_rps` is the CPU cost of one request per second. No intercept: only the app's own pods are measured.

Two ways to get data:

1. **Simulated** (seconds, no cluster): known true weights, so you can see whether a fit recovers them.
2. **Real** (about an hour on a local cluster): a small app with a fixed CPU cost per request and a background cost per pod, measured with `kubectl top`.

Requires Node.js 22 or newer for the analysis (no dependencies). The real experiment also needs `kubectl`, a local cluster (kind, minikube, Colima or Rancher Desktop) and metrics-server.

## 1. Simulated data

```sh
cd benchmarks/k8s-cpu
node simulate.mjs autoscaled 24 1 > /tmp/autoscaled.csv   # one day, pods follow traffic
node simulate.mjs designed 24 1 > /tmp/designed.csv       # load test: traffic varied at fixed pod counts
node fit.mjs /tmp/autoscaled.csv
node fit.mjs /tmp/designed.csv
```

True weights in the simulation: **0.05 cores per pod** and **0.002 cores per request/s**, plus measurement noise (σ = 0.02 cores). `fit.mjs` prints the correlation and variance inflation factor (VIF) between the two features, least-squares and ridge weights, gradient descent with and without feature scaling, a prediction for 4 pods at 800 requests/s, and a bootstrap range for each weight.

What to look for (simulated, seed 1, 24 rows):

| | Autoscaled day | Designed load test |
| --- | ---: | ---: |
| Correlation of pods and rps | 0.998 | −0.008 |
| VIF | ≈ 300 | ≈ 1 |
| Least-squares pod weight (true 0.05) | 0.022 | 0.054 |
| 90% bootstrap range of the pod weight | −0.04 to 0.07 | 0.050 to 0.058 |

With autoscaled data the per-request weight is still learned reasonably well (most of the CPU follows traffic), but the per-pod overhead is close to guesswork: across resamples it even goes negative. The designed data pins both down. Exact numbers change with the seed; the pattern doesn't. These are simulated numbers, not measurements.

Also visible: gradient descent with one learning rate diverges unless the features are rescaled (pods in single digits, rps in the hundreds), and ridge regression stabilises collinear weights by pulling them towards a compromise, which can move them away from the true values.

## 2. Real measurements on a local cluster

The app ([k8s/app.py](k8s/app.py)) burns a fixed number of SHA-256 rounds per request (`WORK_ITERATIONS`) and a smaller amount every 100 ms in the background (`IDLE_ITERATIONS`) as a stand-in for per-pod overhead. Both run in `python:3.12-slim` from a ConfigMap, so there is no image to build. A load generator ([k8s/loadgen.py](k8s/loadgen.py)) runs inside the cluster and sends a fixed rate of requests.

```sh
cd benchmarks/k8s-cpu
./collect.sh setup
./collect.sh designed ../../posts/2026-12-30-k8s-cpu-collinearity/designed.csv     # ~25 min
./collect.sh autoscaled ../../posts/2026-12-30-k8s-cpu-collinearity/autoscaled.csv # ~30 min, HPA on
node fit.mjs ../../posts/2026-12-30-k8s-cpu-collinearity/designed.csv
node fit.mjs ../../posts/2026-12-30-k8s-cpu-collinearity/autoscaled.csv
./collect.sh teardown
```

Each step holds the load for 90 s (`HOLD`), waits 40 s (`WARM`), then averages three `kubectl top` samples 15 s apart. Rows record pod count, target and achieved requests/s, CPU cores, errors and a UTC timestamp. Drop rows with errors before fitting.

Limits to state in any write-up:

- `kubectl top` reports metrics-server's recent average, not exact per-step CPU.
- On a single-node local cluster the load generator competes with the app for CPU. Keep other work idle and note the machine.
- Python's GIL caps each pod at about one core; stay below that per pod (the grid tops out at 400 requests/s).
- The per-pod overhead here is synthetic by design. Real overhead comes from your runtime, sidecars and probes, and is what this method would measure in production.
- The home-lab design keeps the Mac Studio for model inference only; run the cluster on the machine that normally hosts it, and record which one.

`npm test` (from the repository root) checks that the fit recovers known weights from designed data, that autoscaled data has a high VIF and a much wider pod-weight range, that exactly collinear data is reported as singular, and that gradient descent diverges without scaling.
