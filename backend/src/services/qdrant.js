import { randomUUID } from 'node:crypto';
import { QdrantClient } from '@qdrant/js-client-rest';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { RequestError } from '../http-errors.js';
import { embeddings } from './embeddings.js';

const qdrant = new QdrantClient({
  url: process.env.QDRANT_ENDPOINT,
  apiKey: process.env.QDRANT_API_KEY,
  timeout: 10000,
});

const versionFilter = (version) => ({
  must: [version
    ? { key: 'version', match: { value: version } }
    : { is_empty: { key: 'version' } }],
});

export async function replaceResumeIndex(userId, fileName, texts, vectors) {
  if (!vectors.length || vectors.length !== texts.length) {
    throw new Error('The resume embedding is incomplete.');
  }
  const collection = `resume_${userId}`;
  const { exists } = await qdrant.collectionExists(collection);
  if (!exists) {
    try {
      await qdrant.createCollection(collection, {
        vectors: { size: 384, distance: 'Cosine' },
      });
    } catch (err) {
      if (!(await qdrant.collectionExists(collection)).exists) throw err;
    }
  }

  const version = randomUUID();
  const points = vectors.map((vector, index) => ({
    id: randomUUID(),
    vector,
    payload: { version, text: texts[index] },
  }));
  await qdrant.upsert(collection, { points, wait: true });

  const db = getFirestore();
  const resume = db.collection('resumes').doc(userId);
  const index = db.collection('resumeIndexes').doc(userId);
  const user = db.collection('users').doc(userId);
  const previousVersion = await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(index);
    transaction.set(index, { version });
    transaction.set(resume, {
      userId,
      fileName,
      uploadedAt: FieldValue.serverTimestamp(),
    });
    transaction.set(user, { uid: userId, hasResume: true }, { merge: true });
    return snapshot.get('version') ?? null;
  });

  try {
    await qdrant.delete(collection, { filter: versionFilter(previousVersion), wait: true });
  } catch (err) {
    // The Firestore version already prevents the prior vectors from being served.
    console.warn('Previous resume vector cleanup failed', err.name);
  }
}

export async function searchResume(userId, queries) {
  const collection = `resume_${userId}`;
  if (!(await qdrant.collectionExists(collection)).exists) {
    throw new RequestError(409, 'Upload your resume before using AI features.');
  }
  const vectors = await embeddings.embedDocuments(queries.map(({ text }) => text));
  const index = getFirestore().collection('resumeIndexes').doc(userId);
  const readVersion = async () => (await index.get()).get('version') ?? null;
  const search = async (version) => {
    const results = await Promise.all(queries.map(({ limit }, index) => qdrant.query(collection, {
      query: vectors[index],
      limit,
      filter: versionFilter(version),
      with_payload: ['text'],
    })));
    return [...new Set(results.flatMap(({ points }) => points.map((point) => point.payload?.text))
      .filter((text) => typeof text === 'string' && text.trim()))];
  };

  let version = await readVersion();
  let chunks = await search(version);
  if (!chunks.length) {
    const currentVersion = await readVersion();
    if (currentVersion !== version) {
      version = currentVersion;
      chunks = await search(version);
    }
  }
  if (!chunks.length) throw new RequestError(409, 'No indexed resume was found. Upload your resume and try again.');
  return { chunks, version };
}
