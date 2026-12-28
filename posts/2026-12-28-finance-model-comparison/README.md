# Finance speed comparison: Mistral 7B vs Qwen 27B

Follow-up to [my LinkedIn post about hidden LLM tokens](https://www.linkedin.com/posts/jhourihane_llmops-mlops-cloudarchitecture-share-7536135419546157057-eAMP/).

Measured December 28, 2026, 19:00–19:03 UTC. Mistral completed these short tasks faster. Qwen supplied the correct requested numbers in the two calculation tasks; Mistral made an arithmetic error in one and omitted the calculated values in the other. Both explained the direction of bond-price changes correctly.

This is a small comparison of the local chat experience with model-default reasoning, not a general finance-ability ranking or an isolated hardware-throughput benchmark.

## Side-by-side results

Each cell is the mean of two sequential requests for the same topic, after the model-selection warm-up. Durations include prompt processing, generation, and transport through the laptop's existing SSH tunnel.

| Finance task | Mistral: first visible answer | Qwen: first visible answer | Mistral: complete response | Qwen: complete response |
| --- | ---: | ---: | ---: | ---: |
| Compound interest | 0.07 s | 8.00 s | 2.26 s | 12.17 s |
| Current ratio and net profit margin | 0.11 s | 17.20 s | 1.42 s | 21.16 s |
| Bond prices versus interest rates | 0.07 s | 17.81 s | 1.00 s | 21.30 s |

| Additional measurement | Mistral 7B | Qwen 27B |
| --- | ---: | ---: |
| Mean complete-response time, all six topic requests | 1.56 s | 18.21 s |
| Effective output throughput, total output tokens ÷ total request seconds | 74.9 tokens/s | 24.5 tokens/s |
| Reported output tokens per compound-interest response | 148 | 296 |
| Reported output tokens per ratios response | 119 | 520 |
| Reported output tokens per bond response | 84 | 524 |
| Separate reasoning text observed | No | Yes |

Effective throughput includes hidden reasoning tokens where reported, prompt work, and transport time. It is not a measurement of pure token-decoding speed. The models also use different tokenizers and produced different output lengths. Qwen's first generated content arrived within 0.14–0.35 seconds, but its visible answers started much later because the stream supplied reasoning first.

The first model-selection requests used the separate prompt `Reply with exactly OK.` They took 0.38 seconds for Mistral and 2.77 seconds for Qwen and are excluded above. These are observed first requests after selecting a model, not clean cold-start measurements: model files and the operating system's file cache were already available.

## Answer checks

The exact visible answer was identical across both repetitions for every model/topic pair. These checks concern the requested calculations and concepts, not a complete assessment of financial expertise or every formatting instruction.

| Task and expected result | Mistral | Qwen |
| --- | --- | --- |
| $10,000 at 5% annually for five years: balance **$12,762.82**, interest **$2,762.82** | Correct general formula, wrong evaluation: balance $13,330.25 and interest $3,330.25. | Both dollar amounts correct. |
| Current assets $240,000 / current liabilities $160,000; net profit $45,000 / revenue $300,000: **1.5 current ratio**, **15% net margin** | Supplied formulas and explanations, but omitted both requested calculated values. | Both values and formulas correct. |
| Existing fixed-rate bond, unchanged cash flows and credit risk: rising required market yields generally lower its price; coupon remains fixed | Correct direction and basic coupon/yield distinction. | Correct direction, discounting explanation, and basic coupon/yield distinction. |

The numerical references were checked independently using Python's standard-library `decimal`: `10000 * 1.05**5 = 12762.815625`, rounded to cents; `240000 / 160000 = 1.5`; `45000 / 300000 * 100 = 15`.

The useful finding is that faster completion did not ensure the requested task was completed correctly. These results support testing answer correctness alongside latency before choosing a default for finance calculations.

## Method and environment

- Host: Mac Studio reporting **Apple M5 Max**, **38,654,705,664 bytes (36 GiB)** memory; macOS 27.3 arm64.
- Runtime: MLX-LM **0.32.2**, MLX **0.32.5**, Python **3.15.3**.
- Client path: laptop → existing SSH tunnel on `127.0.0.1:18080` → Studio MLX API on loopback port 8080. Requests went directly to `/v1/chat/completions`, using the same upstream path as the chat app.
- Models: `mlx-community/Mistral-7B-Instruct-v0.3-4bit` and `mlx-community/Qwen3.8-27B-4bit`, both 4-bit with group size 64.
- Cached `main` revision observed before the run: Mistral `a4b8f870474b0eb527f466a03fbc187830d271f5`; Qwen `b935172e4bb5dcd0543774a34748fb92422e3027`. The serving command names models rather than pinning revisions, so check these again before comparing a later run.
- Same user prompts, no prior conversation history, temperature **0**, maximum **2,048 output tokens**, streaming enabled, usage counts requested, model-default reasoning. The chat UI normally allows 4,096 output tokens; none of these benchmark responses reached the lower cap.
- One model-selection warm-up per model, then two requests per topic, one request at a time. Mistral ran first, followed by Qwen. The script did not submit concurrent work; unrelated Studio activity was not instrumented.
- Prompt caching stayed enabled. First topic requests had 0–9 cached input tokens; repeats had all but one input token cached. The JSON records each count. Results therefore describe this mixture of first-use and repeated prompts, not uncached-only inference.
- Swap use was zero before and after the run. Peak memory pressure and GPU utilization were not measured.
- First generated content includes reasoning or answer text; first visible answer is the first non-whitespace answer content. Total duration ends at the stream's `[DONE]` marker.

For transparency, these are the individual complete-response durations:

| Task | Mistral run 1 | Mistral repeat | Qwen run 1 | Qwen repeat |
| --- | ---: | ---: | ---: | ---: |
| Compound interest | 1.747 s | 2.779 s | 12.290 s | 12.056 s |
| Ratios | 1.462 s | 1.381 s | 21.352 s | 20.974 s |
| Bonds | 1.021 s | 0.984 s | 21.455 s | 21.140 s |

## Reproduce and inspect

[Raw results](results.json) contain the exact prompts, visible answers, usage, finish reasons, and timings. Reasoning text is not saved; its character count records whether it was present. All 12 topic responses completed normally, with no output-token-limit truncation.

Requires Node.js 22 or newer and an OpenAI-compatible MLX-LM server with both model IDs already available. See the [benchmark setup](../../benchmarks/finance/README.md) for the tunnel and endpoint configuration. From the repository root, with the tunnel open and other clients idle:

```sh
node benchmarks/finance/benchmark.mjs posts/2026-12-28-finance-model-comparison/results-new-run.json
```

Use a fresh filename for each run. The [benchmark script](../../benchmarks/finance/benchmark.mjs) refuses to overwrite an existing results file. `npm test` includes a mock check for distinguishing reasoning latency from visible-answer latency and accounting for reported tokens.

Two repetitions of three simple prompts are too few for a statistical performance claim or a financial reliability claim. A useful next experiment is Qwen with reasoning disabled, using these same prompts and an explicit answer-check rubric, followed by a broader set of tasks. Other runtimes, quantizations, long conversations, and concurrent clients were not compared.
