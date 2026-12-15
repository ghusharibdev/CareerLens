import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { after, before, test } from 'node:test';

let server;
let complete;
let sent = [];
let queued = [];

before(async () => {
  server = createServer(async (req, res) => {
    const buffers = [];
    for await (const chunk of req) buffers.push(chunk);
    sent.push(JSON.parse(Buffer.concat(buffers).toString()));
    const { status, body } = queued.shift();
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  process.env.GROQ_API_KEY = 'local-test';
  process.env.GROQ_BASE_URL = `http://127.0.0.1:${server.address().port}`;
  delete process.env.GROQ_MATCH_MODEL;
  delete process.env.GROQ_CHAT_MODEL;
  ({ complete } = await import('../src/services/groq.js'));
});

after(() => new Promise((resolve) => server.close(resolve)));

const accepted = { status: 200, body: { choices: [{ message: { content: '{"matchScore":80}' } }] } };
const limit = { status: 429, body: { error: { message: 'Rate limit', code: 'rate_limit_exceeded' } } };
const messages = [{ role: 'user', content: 'Synthetic resume and job description' }];

test('latest free model preserves JSON mode with a stable fallback on rate limits', async () => {
  sent = [];
  queued = [limit, accepted];
  assert.equal(await complete('match', messages, {
    response_format: { type: 'json_object' }, max_completion_tokens: 1400,
  }), '{"matchScore":80}');
  assert.deepEqual(sent.map(({ model, reasoning_effort, response_format }) => ({
    model, reasoning_effort, response_format,
  })), [
    { model: 'qwen/qwen3.8-27b', reasoning_effort: 'none', response_format: { type: 'json_object' } },
    { model: 'openai/gpt-oss-120b', reasoning_effort: 'low', response_format: { type: 'json_object' } },
  ]);
});

test('both chat models exhausting their free quota returns a recoverable 429', async () => {
  sent = [];
  queued = [limit, limit];
  await assert.rejects(complete('chat', messages, {}), { status: 429 });
  assert.deepEqual(sent.map((request) => request.model), ['qwen/qwen3.8-27b', 'openai/gpt-oss-20b']);
});

test('invalid credentials do not trigger a fallback request', async () => {
  sent = [];
  queued = [{ status: 401, body: { error: { message: 'Invalid key' } } }];
  await assert.rejects(complete('chat', messages, {}), { status: 401 });
  assert.equal(sent.length, 1);
});

test('multibyte input and resume excerpts fit within their payload budget', async () => {
  const { limitInput, resumeInput } = await import('../src/services/groq.js');
  const question = limitInput('学習'.repeat(3000), 2000);
  assert.ok(Buffer.byteLength(question) <= 2000);
  const modelInput = resumeInput({ question }, ['é'.repeat(700), 'Cloud APIs', 'ñ'.repeat(4000)]);
  assert.ok(Buffer.byteLength(modelInput) <= 5500);
  assert.deepEqual(JSON.parse(modelInput).resumeExcerpts, ['é'.repeat(700), 'Cloud APIs']);
});
