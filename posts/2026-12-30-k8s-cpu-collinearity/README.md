# When two features move together: pods, traffic and collinearity

Part of a LinkedIn series on predicting Kubernetes CPU with a linear model. The previous post added a second feature, requests per second, next to the pod count:

```
cpu_cores = w_pods × pods + w_rps × requests_per_second
```

`w_pods` is the CPU each pod uses just by running (runtime, sidecars, health checks); `w_rps` is the CPU cost of one request per second. This write-up explains what happens when the two features move together, as they do when an autoscaler adds pods as traffic rises.

**Status:** the numbers below are a worked example and a **simulation** with known true weights. The real measurement on a local cluster is planned; see [Next step](#next-step-real-measurements).

![Simulated: autoscaled data fits almost any pod-cost guess; load-test data has a clear minimum at the true value](collinearity-linkedin.png)

## The problem in one example

Suppose the autoscaler holds each pod at about 100 requests per second, so rps ≈ 100 × pods. The true costs are 0.05 cores per pod and 0.002 cores per request per second, so every measurement works out to about 0.25 cores per pod (0.05 + 100 × 0.002). Any weights with w_pods + 100 × w_rps = 0.25 fit the data equally well:

| Weights | 4 pods, 400 rps | 4 pods at the HPA maximum, 800 rps |
| --- | ---: | ---: |
| True: 0.05 per pod, 0.002 per request/s | 1.0 cores | **1.8 cores** |
| "All overhead": 0.25 per pod, 0 per request/s | 1.0 cores | 1.0 cores |
| "All traffic": 0 per pod, 0.0025 per request/s | 1.0 cores | 2.0 cores |

All three agree while the pattern holds and disagree as soon as it breaks. The measurements constrain the *sum* of the two effects, not how it is split.

## Why it happens: the maths

Least squares finds the weights from the normal equations, **w = (XᵀX)⁻¹ Xᵀy**, where X holds one row (pods, rps) per measurement. With both features rescaled to the same size, the matrix XᵀX/n is

```
| 1  r |
| r  1 |
```

where r is the correlation between pods and requests per second. Its inverse is

```
1 / (1 − r²) × |  1  −r |
               | −r   1 |
```

The factor **1 / (1 − r²)** is the whole story. Near r = 0 it is about 1; as r approaches 1 it grows without limit, and it multiplies the variance of each estimated weight. That factor is the **variance inflation factor (VIF)**. With two features, VIF = 1 / (1 − r²); with more, VIFⱼ = 1 / (1 − Rⱼ²), where Rⱼ² measures how well the other features predict feature j. A common warning level is VIF > 10.

In the simulated autoscaled day, r = 0.998 and VIF ≈ 300 (the script prints 314; the exact value depends on unrounded r). The standard deviation of each weight is the square root of that inflation: the pod-cost estimate is roughly **18 times less certain** than it would be with independent features.

VIF describes uncertainty in the *estimated costs*, not fluctuations in CPU usage itself. The predictions can be accurate while the weights are not.

### The geometric picture

Plot the loss (mean squared error) over all pairs (w_pods, w_rps). With independent features it is a round bowl with one clear bottom. With collinear features it is a long, narrow valley: steep across the line w_pods + 100 × w_rps ≈ 0.25, nearly flat along it. The two directions of XᵀX have strengths 1 + r and 1 − r; at r = 0.998 that is 1.998 against 0.002, a ratio of about 1,000.

This explains two things seen in the simulation:

- **Gradient descent crawls.** It reaches the valley floor quickly (good predictions) and then barely moves along it. After 5,000 steps it had not reached the least-squares weights.
- **Ridge regression pulls towards a compromise.** Ridge adds a penalty λ to both directions, so the weak one becomes 1 − r + λ instead of nearly zero. The weights stop jumping around, but they move towards an even split, away from the true values. Ridge stabilises; it cannot add information the data doesn't contain.

## Simulation results

Simulated data, 24 rows each, seed 1, measurement noise σ = 0.02 cores. True weights: 0.05 cores per pod, 0.002 cores per request/s.

| | Autoscaled day | Load test (traffic varied at fixed pod counts) |
| --- | ---: | ---: |
| Correlation of pods and rps | 0.998 | −0.008 |
| VIF | ≈ 300 | ≈ 1 |
| Least-squares pod weight (true 0.05) | 0.022 | 0.054 |
| Least-squares rps weight (true 0.002) | 0.0023 | 0.0020 |
| 90% bootstrap range of the pod weight | −0.04 to 0.07 | 0.050 to 0.058 |
| Prediction for 4 pods at 800 rps (true 1.80) | 1.92 | 1.80 |

The per-request weight is learned reasonably well from autoscaled data, because most of the CPU follows traffic. The per-pod overhead is close to guesswork: resampling the same data even produced negative values, which are physically impossible. The load test pins down both. Exact numbers change with the seed; the pattern doesn't.

The chart above shows the same thing from another angle: for each guess of the per-pod cost, the best per-request cost is fitted to the autoscaled data, and the average prediction error is computed on both datasets. The autoscaled curve is almost flat, so it cannot tell a wrong guess from the right one. The load-test curve has a clear minimum at the true value.

## What helps

1. **Collect data where the features move separately.** A load test that steps traffic at a fixed pod count, then repeats at other pod counts. In production: nights at minimum replicas, periods at the autoscaler's maximum, or a short window with the HPA paused.
2. **Check the weights against what you know.** A negative cost per pod, or a per-request cost far from a load-test result, means the model is guessing.
3. **Measure collinearity before trusting the weights.** Correlation and VIF are cheap to compute; the bootstrap shows the spread directly.
4. **Use regularisation as a stabiliser, not a fix.** Ridge steadies collinear weights at the cost of bias.

The goal isn't simply more data. It's data that lets the model distinguish the effects.

## Reproduce

```sh
cd benchmarks/k8s-cpu
node simulate.mjs autoscaled 24 1 > /tmp/autoscaled.csv
node simulate.mjs designed 24 1 > /tmp/designed.csv
node fit.mjs /tmp/autoscaled.csv
node fit.mjs /tmp/designed.csv
```

`fit.mjs` prints the correlation and VIF, least-squares and ridge weights, gradient descent with and without feature scaling, the prediction at the HPA maximum, and bootstrap ranges. See the [benchmark README](../../benchmarks/k8s-cpu/README.md). The chart is generated by [make_chart.py](make_chart.py) (numpy and matplotlib). A [two-day study plan](LEARNING.md) walks through the concepts with exercises.

## Next step: real measurements

The [cluster experiment](../../benchmarks/k8s-cpu/README.md#2-real-measurements-on-a-local-cluster) runs a small app with a fixed CPU cost per request and a background cost per pod, measured with `kubectl top`, twice: with the HPA on (production-like) and as a designed load test (1, 2 and 4 pods × 20–400 requests/s).

- [ ] Run `collect.sh designed` and `collect.sh autoscaled`; save both CSVs here
- [ ] Fit both; record correlation, VIF, weights and bootstrap ranges
- [ ] Add measured results and limitations to this page
- [x] LinkedIn post published (link to be added)

## Limits

Simulated data with a known linear model and Gaussian noise. Real CPU measurements are noisier, may not be linear, and include effects this model ignores (payload size, cache hit rate, garbage collection). VIF assumes the linear model is correct. A one-day sample is small; more autoscaled days reduce the spread somewhat but don't remove collinearity, because the features keep moving together.
