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
- Check the calculations independently and record, as two separate checks, whether each answer is **complete** (every requested value returned) and **correct** (arithmetic and concepts right), plus whether it is empty or truncated.
- Report **time to the first complete, correct answer** for each model and task, and "not reached" where no run got there. In the December 28 run, Mistral did not reach a correct answer on either calculation task (identical answers on both runs at temperature 0), Qwen reached it at about 12 s and 21 s, and on the bond explanation Mistral was correct at 1.0 s against Qwen's 21.3 s.
- Add a **calculator-tool variant**: give each model a calculator tool, or route arithmetic to code, and check whether the smaller model then matches the larger one on correctness.

The scoring split and the time-to-correct-answer question came from reader comments on the LinkedIn post.
- Publish the exact prompts, settings, visible answers, raw timings, and limitations here when the experiment is complete.

The existing [benchmark code](../../benchmarks/finance/README.md) measures model-default reasoning. It will need an explicit reasoning-mode comparison before this experiment can run.

## Completion checklist

- [ ] Implement and test the explicit reasoning settings.
- [ ] Implement the two-part scoring (complete, correct) and the calculator-tool variant.
- [ ] Run both modes and save complete measurements.
- [ ] Check the requested answers and compare latency.
- [ ] Replace this placeholder with the full write-up and raw results.
- [ ] Add the LinkedIn follow-up link after publication.

This is a plan, not a claim that disabling reasoning will improve speed or preserve answer quality.
