import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

const records = new Map();
let points = [{ id: 1, payload: { text: 'Legacy Java resume' } }];
let rejectCommit = false;

function snapshot(key) {
  return { get: (field) => records.get(key)?.[field] };
}

mock.module('firebase-admin/firestore', {
  namedExports: {
    FieldValue: { serverTimestamp: () => 123 },
    getFirestore: () => ({
      collection: (name) => ({
        doc: (id) => ({
          key: `${name}/${id}`,
          get: async () => snapshot(`${name}/${id}`),
        }),
      }),
      async runTransaction(operation) {
        const writes = [];
        const result = await operation({
          get: async (ref) => snapshot(ref.key),
          set: (ref, value) => writes.push([ref.key, value]),
        });
        if (rejectCommit) throw new Error('Metadata transaction failed');
        for (const [key, value] of writes) records.set(key, value);
        return result;
      },
    }),
  },
});

function matchesVersion(point, filter) {
  const condition = filter.must[0];
  return condition.is_empty ? point.payload.version == null :
    point.payload.version === condition.match.value;
}

mock.module('@qdrant/js-client-rest', {
  namedExports: {
    QdrantClient: class {
      async collectionExists(name) {
        return { exists: name === 'resume_user' };
      }
      async upsert(_, options) {
        assert.equal(options.wait, true);
        points.push(...options.points);
      }
      async query(_, { filter }) {
        return { points: points.filter((point) => matchesVersion(point, filter)) };
      }
      async delete(_, { filter }) {
        points = points.filter((point) => !matchesVersion(point, filter));
      }
    },
  },
});

mock.module('../src/services/embeddings.js', {
  namedExports: { embeddings: { embedDocuments: async (texts) => texts.map(() => [1]) } },
});

const { replaceResumeIndex, searchResume } = await import('../src/services/qdrant.js');

test('resume search keeps a legacy index until the replacement commits and ignores staged failures', async () => {
  const queries = [{ text: 'skills', limit: 5 }];
  assert.deepEqual(await searchResume('user', queries), { chunks: ['Legacy Java resume'], version: null });

  await replaceResumeIndex('user', 'Current.pdf', ['Current TypeScript resume'], [[1]]);
  const active = await searchResume('user', queries);
  assert.deepEqual(active.chunks, ['Current TypeScript resume']);
  assert.equal(records.get('resumes/user').fileName, 'Current.pdf');
  assert.equal(points.length, 1);

  rejectCommit = true;
  await assert.rejects(replaceResumeIndex('user', 'Rejected.pdf', ['Unpublished Python resume'], [[1]]));
  assert.deepEqual(await searchResume('user', queries), active);
  assert.equal(records.get('resumes/user').fileName, 'Current.pdf');
});

test('a missing collection returns a resume-required error', async () => {
  await assert.rejects(searchResume('new-user', [{ text: 'skills', limit: 5 }]), { status: 409 });
});
