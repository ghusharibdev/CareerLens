import { createClient } from 'redis';

let client;
let connection;

async function getClient() {
  if (!process.env.REDIS_URL) return null;
  if (client?.isReady) return client;
  if (!connection) {
    client = createClient({
      url: process.env.REDIS_URL,
      disableOfflineQueue: true,
      socket: { connectTimeout: 2000, reconnectStrategy: false },
    });
    client.on('error', (err) => console.warn('Chat history store unavailable', err.name));
    connection = client.connect().finally(() => { connection = undefined; });
  }
  return connection;
}

export async function getHistory(conversationId) {
  try {
    const redis = await getClient();
    if (!redis) return [];
    const entries = await redis.lRange(`chat:${conversationId}`, -10, -1);
    return entries.map((entry) => JSON.parse(entry));
  } catch {
    return [];
  }
}

export async function appendHistory(conversationId, entry) {
  try {
    const redis = await getClient();
    if (!redis) return;
    const key = `chat:${conversationId}`;
    await redis.multi().rPush(key, JSON.stringify(entry)).lTrim(key, -10, -1).expire(key, 3600).exec();
  } catch {
    // Chat can still answer from the current resume when history is unavailable.
  }
}
