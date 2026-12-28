# Qwen finance comparison: reasoning enabled versus disabled

**Status: planned. This experiment has not been run. No results or publication date are available yet.**

Follow-up to the [Mistral versus Qwen finance comparison](../2026-12-28-finance-model-comparison/README.md).

## Question

Does disabling Qwen's reasoning reduce the wait for a visible answer while preserving correctness on the same three educational finance tasks?

Model choice for this round, and the options considered (Ministral 14B, Phi-4, Gemma 4 MoE, a smaller Qwen), are recorded in the home-lab decision record [ADR 0001: model selection for the local finance benchmark](https://github.com/redbarron23/home-ai-lab/blob/main/docs/adr/0001-model-selection-finance-benchmark.md). Decision point: 2027-01-04.

## Planned comparison

- Use the same Qwen model and revision on the same Mac Studio and MLX runtime for both modes.
- Verify the installed model template supports the reasoning control and record the exact request settings.
- Reuse the original compound-interest, financial-ratio, and bond-price prompts with no conversation history.
- Keep temperature, output-token limit, repetitions, warm-up procedure, and prompt-cache treatment consistent. Run requests sequentially.
- Measure first visible-answer latency, total response time, and reported output tokens, including reasoning where reported.
- Check the calculations independently and record whether answers are correct, complete, empty, or truncated.
- Publish the exact prompts, settings, visible answers, raw timings, and limitations here when the experiment is complete.

The existing [benchmark code](../../benchmarks/finance/README.md) measures model-default reasoning. It will need an explicit reasoning-mode comparison before this experiment can run.

## Completion checklist

- [ ] Implement and test the explicit reasoning settings.
- [ ] Run both modes and save complete measurements.
- [ ] Check the requested answers and compare latency.
- [ ] Replace this placeholder with the full write-up and raw results.
- [ ] Add the LinkedIn follow-up link after publication.

This is a plan, not a claim that disabling reasoning will improve speed or preserve answer quality.
