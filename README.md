# Engineering notes

Full write-ups, measurements, and reproducible examples behind my LinkedIn posts. Each post has its own dated directory; shared experiment code lives under `benchmarks/`.

| Date | Post | Supporting material |
| --- | --- | --- |
| 2026-12-28 | [Finance speed comparison: Mistral 7B vs Qwen 27B](posts/2026-12-28-finance-model-comparison/README.md) | [Raw results](posts/2026-12-28-finance-model-comparison/results.json) · [Benchmark code](benchmarks/finance/README.md) |
| 2026-12-30 | [When two features move together: pods, traffic and collinearity](posts/2026-12-30-k8s-cpu-collinearity/README.md) | [Simulation, fit and cluster scripts](benchmarks/k8s-cpu/README.md) · [Two-day study plan](posts/2026-12-30-k8s-cpu-collinearity/LEARNING.md) · real cluster measurements pending |
| Planned | [Qwen finance comparison: reasoning enabled versus disabled](posts/planned-qwen-reasoning-comparison/README.md) | Experiment outline; results pending |

The finance comparison follows [my earlier LinkedIn post about hidden LLM tokens](https://www.linkedin.com/posts/jhourihane_llmops-mlops-cloudarchitecture-share-7536135419546157057-eAMP/).

The write-ups distinguish measured results from observations and document limitations. The finance experiment is a small educational test, not investment advice or a general financial-reliability assessment.

## Run the checks

Requires Node.js 22 or newer. There are no dependencies to install.

```sh
npm test
```

The tests use a local mock server and do not contact an inference server or download models. See each benchmark's README before running a real experiment.
