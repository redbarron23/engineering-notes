import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { measureChat } from './benchmark.mjs';

test('benchmark distinguishes reasoning from answer latency and records reported tokens', async t => {
  let payload;
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    payload = JSON.parse(body);
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const send = data => res.write(`data: ${JSON.stringify({ model: 'test-model', ...data })}\n\n`);
    send({ choices: [{ delta: { reasoning: 'Hidden' } }] });
    setTimeout(() => {
      send({ choices: [{ delta: { content: '$12,762.82' }, finish_reason: 'stop' }] });
      send({ choices: [], usage: { prompt_tokens: 20, completion_tokens: 10, prompt_tokens_details: { cached_tokens: 5 } } });
      res.end('data: [DONE]\n\n');
    }, 10);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const run = await measureChat(`http://127.0.0.1:${server.address().port}/v1`, 'test-model', 'Example');
  assert.equal(payload.temperature, 0);
  assert.equal(payload.max_tokens, 2048);
  assert.equal(payload.stream_options.include_usage, true);
  assert.equal(run.answer, '$12,762.82');
  assert.equal(run.reasoningCharacters, 6);
  assert.ok(run.firstAnswerMs >= run.firstTokenMs);
  assert.ok(run.totalMs >= run.firstAnswerMs);
  assert.equal(run.usage.completion_tokens, 10);
  assert.equal(run.usage.prompt_tokens_details.cached_tokens, 5);
  assert.equal(run.effectiveTokensPerSecond, 10 / (run.totalMs / 1000));
});
