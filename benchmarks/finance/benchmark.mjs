import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { streamEvents } from './stream.mjs';

export const financePrompts = [
  { id: 'compound-interest', prompt: 'Educational finance exercise. A deposit of $10,000 earns 5% interest compounded annually for five years. No contributions, withdrawals, fees, or taxes. Calculate the ending balance and total interest earned. Show the formula and round dollar amounts to two decimal places. Answer in at most 75 words.' },
  { id: 'financial-ratios', prompt: 'Educational finance exercise. A fictional company has current assets of $240,000, current liabilities of $160,000, revenue of $300,000, and net profit of $45,000. Calculate its current ratio and net profit margin. Show both formulas and briefly explain what each measures without making an investment recommendation. Answer in at most 75 words.' },
  { id: 'bond-prices', prompt: 'Educational finance exercise. Consider an existing fixed-rate bond with unchanged promised payments and unchanged credit risk. Explain what generally happens to its market price when market interest rates rise, and why. Distinguish its fixed coupon payment from its market yield. Do not give investment advice. Answer in at most 75 words.' },
];

export async function measureChat(baseURL, model, prompt) {
  const start = performance.now();
  const response = await fetch(`${baseURL.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0, max_tokens: 2048, stream: true, stream_options: { include_usage: true } }),
    signal: AbortSignal.timeout(180_000),
  });
  assert.equal(response.status, 200, `Model server returned HTTP ${response.status}`);
  let firstTokenMs = null, firstAnswerMs = null, answer = '', reasoningCharacters = 0;
  let usage, finishReason, completed = false;
  for await (const event of streamEvents(response.body)) {
    if (event === '[DONE]') { completed = true; break; }
    const data = JSON.parse(event);
    assert.ok(!data.error, 'Model server returned a stream error');
    if (data.model) assert.equal(data.model, model, 'Wrong model returned');
    if (data.usage) usage = data.usage;
    const choice = data.choices?.[0];
    const delta = choice?.delta;
    const content = typeof delta?.content === 'string' ? delta.content : '';
    const reasoning = delta?.reasoning || delta?.reasoning_content || '';
    if (content || reasoning) firstTokenMs ??= performance.now() - start;
    answer += content;
    if (answer.trim()) firstAnswerMs ??= performance.now() - start;
    reasoningCharacters += reasoning.length;
    if (choice?.finish_reason) finishReason = choice.finish_reason;
  }
  const totalMs = performance.now() - start;
  assert.ok(completed, 'Stream ended without a completion marker');
  assert.ok(usage?.completion_tokens > 0, 'Missing completion-token usage');
  assert.ok(finishReason, 'Missing finish reason');
  return { firstTokenMs, firstAnswerMs, totalMs, usage, finishReason, reasoningCharacters, answer, effectiveTokensPerSecond: usage.completion_tokens / (totalMs / 1000) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  if (!output) throw new Error('Usage: node benchmark.mjs OUTPUT.json');
  const baseURL = process.env.LLM_BASE_URL || 'http://127.0.0.1:18080/v1';
  const report = {
    startedAt: new Date().toISOString(), baseURL,
    settings: { temperature: 0, maxTokens: 2048, repetitions: 2, reasoning: 'model default', concurrency: 1 },
    prompts: financePrompts, warmups: [], runs: [],
  };
  // Reserve a new result file; never overwrite an earlier benchmark.
  await writeFile(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  const save = () => writeFile(output, JSON.stringify(report, null, 2) + '\n');
  try {
    for (const model of ['mlx-community/Mistral-7B-Instruct-v0.3-4bit', 'mlx-community/Qwen3.8-27B-4bit']) {
      console.log(`First request after selecting ${model} (excluded from topic averages)`);
      report.warmups.push({ model, prompt: 'Reply with exactly OK.', ...await measureChat(baseURL, model, 'Reply with exactly OK.') });
      await save();
      for (const { id, prompt } of financePrompts) {
        for (let repetition = 1; repetition <= 2; repetition++) {
          const run = { model, topic: id, repetition, ...await measureChat(baseURL, model, prompt) };
          report.runs.push(run);
          await save();
          console.log(JSON.stringify({ model, topic: id, repetition, firstAnswerSeconds: run.firstAnswerMs === null ? null : +(run.firstAnswerMs / 1000).toFixed(2), totalSeconds: +(run.totalMs / 1000).toFixed(2), completionTokens: run.usage.completion_tokens, finishReason: run.finishReason }));
          assert.ok(run.answer.trim() && run.finishReason !== 'length', 'Empty or truncated answer; stop rather than compare incomplete responses');
        }
      }
    }
    report.completedAt = new Date().toISOString();
    await save();
  } catch (error) {
    report.error = error.message;
    await save();
    throw error;
  }
}
