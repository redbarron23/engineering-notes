# When two features move together: pods, traffic and collinearity

**Status: planned. The real cluster measurements have not been run. The numbers below are either worked examples or labelled simulation results.**

Next part of the LinkedIn series on predicting Kubernetes CPU with a linear model. The previous post added a second feature, requests per second, next to the pod count: `CPU = w₁ × pods + w₂ × rps`. It ended on a catch: if the autoscaler adds pods when traffic rises, the two features move together. How does the model know which one drives CPU?

## Question

When pods and requests per second rise together, can a model still learn the per-pod overhead and the per-request cost? What kind of data fixes it?

## Worked example (exact collinearity)

The autoscaler keeps each pod at 100 requests/s, so rps = 100 × pods. True costs: 0.05 cores per pod, 0.002 cores per request/s. Every measurement is then 0.25 cores per pod (0.05 + 100 × 0.002), and any weights with w₁ + 100 × w₂ = 0.25 fit equally well:

| Weights | 4 pods, 400 rps | 4 pods at the HPA maximum, 800 rps |
| --- | ---: | ---: |
| True: 0.05 per pod, 0.002 per request/s | 1.0 cores | **1.8 cores** |
| "All overhead": 0.25 per pod, 0 per request/s | 1.0 cores | 1.0 cores |
| "All traffic": 0 per pod, 0.0025 per request/s | 1.0 cores | 2.0 cores |

All three agree while the pattern holds and disagree as soon as it breaks.

## Simulation (not measurements)

Real autoscalers never match traffic exactly, so collinearity is rarely perfect. With one simulated day (24 hourly rows, 5% jitter in requests per pod, 0.02 cores of noise), the per-request weight is still learned, but the per-pod weight is poorly determined: least squares gave 0.022 (true 0.05) and the 90% bootstrap range ran from −0.04 to 0.07. The same number of rows from a load test at fixed pod counts gave 0.054, with a range of 0.050–0.058. Reproduce with the [simulation and fit scripts](../../benchmarks/k8s-cpu/README.md).

![Simulated: autoscaled data fits almost any pod-cost guess; load-test data has a clear minimum at the true value](collinearity-linkedin.png)

Chart for the LinkedIn post, from the same simulated data (seed 1, 24 rows each). Regenerate with `python3 make_chart.py` (needs numpy and matplotlib).

## Planned real measurement

Run the [cluster experiment](../../benchmarks/k8s-cpu/README.md#2-real-measurements-on-a-local-cluster) twice: once with the HPA on (production-like data) and once as a designed load test (1, 2 and 4 pods × 20–400 requests/s). Fit both and compare the weights, their bootstrap ranges and the prediction at the HPA maximum. Record the machine, cluster type, Kubernetes and metrics-server versions.

- [ ] Run `collect.sh designed` and `collect.sh autoscaled`; save both CSVs here
- [ ] Fit both; record correlation, VIF, weights and bootstrap ranges
- [ ] Replace the planned status with measured results and limitations
- [ ] Add the LinkedIn link after publication

## Draft post

> **Last time I ended on a catch.**
>
> If your autoscaler adds pods when traffic rises, pods and requests per second go up together.
>
> Say the autoscaler keeps each pod at about 100 requests per second. 2 pods → 200 rps. 4 pods → 400 rps. 8 pods → 800 rps.
>
> The true costs are still 0.05 cores per pod and 0.002 cores per request per second. So every measurement works out to 0.25 cores per pod: 0.05 of idle overhead plus 0.2 of traffic.
>
> The model can't see that split. Any pair of weights that adds up to the same 0.25 fits the data equally well:
> 🔹 0.25 per pod and 0 per request: "it's all overhead"
> 🔹 0 per pod and 0.0025 per request: "it's all traffic"
> 🔹 the true 0.05 and 0.002
>
> This is called collinearity: two features that move together carry the same information.
>
> Real autoscalers aren't that exact, so the model does pick an answer. But in a simulated day of autoscaled data, the per-pod cost came out at 0.022 instead of 0.05, and resampling the data put it anywhere from −0.04 to 0.07. A negative cost per pod.
>
> The predictions still look fine. Until the pattern breaks: the autoscaler hits its maximum of 4 pods and traffic climbs to 800 rps. True CPU: 1.8 cores. The "all overhead" answer says 1.0. That's exactly when you need the forecast most.
>
> What helps:
> 🔹 Give the model data where the two move separately: a load test that steps traffic at a fixed pod count, nights at minimum replicas, periods at the autoscaler's maximum. The same 24 rows from a load test pinned the per-pod cost to 0.050–0.058.
> 🔹 Check the weights against what you know. A negative cost per pod means the model is guessing.
> 🔹 Regularisation (ridge regression) steadies the weights when features overlap, but it can't create information that isn't in the data.
>
> Good data design beats a clever model. A one-hour load test is worth more than another month of production metrics where everything moves together.
>
> Next: how do you know the model will hold up next week, not just on the data it has already seen?
>
> Simulation and scripts: github.com/redbarron23/engineering-notes
> #MachineLearning #Kubernetes #LearningInPublic #MLOps

If the real measurements are ready before posting, replace the simulation sentences with measured numbers and say which they are.
