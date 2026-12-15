import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { QdrantClient } from '@qdrant/js-client-rest';

test('the current Qdrant SDK sends resume searches through the vector query endpoint', async () => {
  let request;
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    request = { path: req.url, body: JSON.parse(Buffer.concat(chunks).toString()) };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      result: { points: [{ id: 1, score: 0.8, payload: { text: 'Synthetic resume' } }] },
      time: 0.01,
    }));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const client = new QdrantClient({
      url: `http://127.0.0.1:${server.address().port}`,
      checkCompatibility: false,
    });
    const vector = [0.1, 0.2];
    const filter = { must: [{ key: 'version', match: { value: 'test-version' } }] };
    const result = await client.query('resume_test', {
      query: vector,
      filter,
      limit: 5,
      with_payload: ['text'],
    });
    assert.equal(request.path, '/collections/resume_test/points/query');
    assert.deepEqual(request.body.query, vector);
    assert.deepEqual(request.body.filter, filter);
    assert.equal(result.points[0].payload.text, 'Synthetic resume');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
