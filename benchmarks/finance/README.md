# Finance benchmark

Compares the two model IDs recorded in the [December 28 write-up](../../posts/2026-12-28-finance-model-comparison/README.md), one request at a time. The runner records a separate first request after selecting each model, followed by two requests for each of three educational finance topics.

Requires Node.js 22 or newer and an OpenAI-compatible MLX-LM server supporting streaming with `stream_options.include_usage`. There are no dependencies to install. The recorded run used MLX-LM 0.32.2 and MLX 0.32.5. Both models must already be available on the server; selecting a missing model may cause a download depending on the server configuration. Confirm the exact IDs in `benchmark.mjs` against your server before running.

The default endpoint is `http://127.0.0.1:18080/v1`. For a model server listening on the Studio's loopback port 8080, open a laptop SSH tunnel in another terminal, replacing `USER@STUDIO` with your own SSH destination:

```sh
ssh -N -L 127.0.0.1:18080:127.0.0.1:8080 USER@STUDIO
```

From the repository root, with other inference clients idle:

```sh
node benchmarks/finance/benchmark.mjs posts/2026-12-28-finance-model-comparison/results-new-run.json
```

Or use a different trusted endpoint:

```sh
LLM_BASE_URL=http://127.0.0.1:8080/v1 node benchmarks/finance/benchmark.mjs posts/2026-12-28-finance-model-comparison/results-new-run.json
```

Use a fresh output filename; the runner refuses to overwrite an existing file. It requests temperature 0, a maximum of 2,048 output tokens, default model reasoning, and streamed usage counts. It stops on an empty or truncated topic answer. A failed run retains completed measurements and an error field; do not compare incomplete runs as successful answers.

The JSON contains exact prompts and visible answers, first generated-content latency, first visible-answer latency, total duration, reported token counts, and reasoning character counts. Reasoning text is not saved. Effective tokens per second includes prompt processing, transport, and any reported reasoning tokens; it is not isolated decoding speed.

```sh
npm test
```

The checks use local mocks to verify timing/token accounting and fragmented stream decoding. They do not assess answer correctness; the published report documents the independent calculation checks.
