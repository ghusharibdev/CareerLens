import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { RequestError } from '../src/http-errors.js';
import { parseMatchResult } from '../src/services/matchResult.js';

let server;
let base;
let lastUpload;

before(async () => {
  server = createApp({
    authenticate(req, res, next) {
      if (req.headers.authorization !== 'Bearer test-session') {
        return res.status(401).json({ error: 'Sign in.' });
      }
      req.user = { uid: 'test-user' };
      next();
    },
    async embedResume(buffer, uid, fileName) {
      lastUpload = { buffer, uid, fileName };
    },
    async matchJob() {
      throw new RequestError(409, 'Upload your resume before using AI features.');
    },
    async chatResume(question, uid, conversation) {
      return [question, uid, conversation].join(' ');
    },
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

function send(path, body) {
  const headers = { Authorization: 'Bearer test-session' };
  if (!(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  return fetch(base + path, {
    method: 'POST',
    headers,
    body: body instanceof FormData ? body : JSON.stringify(body),
  });
}

test('health responds without calling a provider', async () => {
  const res = await fetch(base + '/health');
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('match without an indexed resume returns a retryable error instead of a score', async () => {
  const response = await send('/api/match', { jobDescription: 'Backend developer' });
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: 'Upload your resume before using AI features.' });
});

test('chat input is validated and passed to the service with the authenticated uid', async () => {
  for (const body of [{ question: '   ' }, { question: 12 }, { question: 'Skills?', conversationId: {} }]) {
    assert.equal((await send('/api/chat', body)).status, 400);
  }
  const response = await send('/api/chat', { question: ' Skills? ', conversationId: 'thread_1' });
  assert.deepEqual(await response.json(), { success: true, answer: 'Skills? test-user thread_1' });
});

test('resume upload hands off bytes and the owner ID and rejects oversized uploads', async () => {
  const data = new FormData();
  data.set('resume', new Blob(['pdf content'], { type: 'application/pdf' }), 'Resume.pdf');
  const response = await send('/api/resume/embed', data);
  assert.equal(response.status, 200);
  assert.equal(lastUpload.uid, 'test-user');
  assert.equal(lastUpload.fileName, 'Resume.pdf');
  assert.equal(lastUpload.buffer.toString(), 'pdf content');

  const atLimit = new FormData();
  atLimit.set('resume', new Blob([new Uint8Array(5 * 1024 * 1024)]), 'At-limit.pdf');
  assert.equal((await send('/api/resume/embed', atLimit)).status, 200);

  const oversized = new FormData();
  oversized.set('resume', new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]), 'Large.pdf');
  const rejected = await send('/api/resume/embed', oversized);
  assert.equal(rejected.status, 413);
  assert.match((await rejected.json()).error, /5 MiB/);
});

test('match scores are numeric, bounded, and paired with usable lists', () => {
  const result = { matchScore: 78.5, matchedSkills: [' SQL '], skillGaps: [], talkingPoints: [], suggestedQuestions: [] };
  assert.deepEqual(parseMatchResult(JSON.stringify(result)), { ...result, matchScore: 79, matchedSkills: ['SQL'] });
  for (const overrides of [{ matchScore: '78' }, { matchScore: 200 }, { skillGaps: [42] }]) {
    assert.throws(() => parseMatchResult(JSON.stringify({ ...result, ...overrides })), { status: 502 });
  }
});
