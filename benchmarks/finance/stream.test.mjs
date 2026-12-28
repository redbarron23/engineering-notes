import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streamEvents } from './stream.mjs';

test('SSE events survive byte boundaries, Unicode, CRLF and multiline data', async () => {
  const bytes = new TextEncoder().encode(': heartbeat\r\n\r\ndata: {"text":\r\ndata: "🌍"}\r\n\r\ndata: [DONE]\n\n');
  const body = new ReadableStream({ start(controller) {
    for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
    controller.close();
  } });
  const events = await Array.fromAsync(streamEvents(body));
  assert.deepEqual(JSON.parse(events[0]), { text: '🌍' });
  assert.equal(events[1], '[DONE]');
  await assert.rejects(Array.fromAsync(streamEvents(new Response('data: {"partial":').body)), /ended during an event/);
});
