import Redis from 'ioredis';

// Room state store. Uses Redis when REDIS_URL is set, otherwise an in-memory fallback
// (good for local dev; not shared across multiple server instances).
let redis = null;
if (process.env.REDIS_URL) {
  redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2 });
  redis.on('error', (e) => console.error('Redis error:', e.message));
}

const memDocs = new Map();
const memPresence = new Map();

const docKey = (id) => `room:${id}:doc`;
const presenceKey = (id) => `room:${id}:presence`;

export async function getDoc(roomId) {
  if (redis) {
    const raw = await redis.get(docKey(roomId));
    return raw ? JSON.parse(raw) : null;
  }
  return memDocs.get(roomId) || null;
}

export async function setDoc(roomId, doc) {
  if (redis) return redis.set(docKey(roomId), JSON.stringify(doc), 'EX', 60 * 60 * 24);
  memDocs.set(roomId, doc);
}

export async function clearDoc(roomId) {
  if (redis) return redis.del(docKey(roomId));
  memDocs.delete(roomId);
}

export async function addPresence(roomId, socketId, user) {
  if (redis) return redis.hset(presenceKey(roomId), socketId, JSON.stringify(user));
  if (!memPresence.has(roomId)) memPresence.set(roomId, new Map());
  memPresence.get(roomId).set(socketId, user);
}

export async function removePresence(roomId, socketId) {
  if (redis) return redis.hdel(presenceKey(roomId), socketId);
  memPresence.get(roomId)?.delete(socketId);
}

export async function getPresence(roomId) {
  if (redis) {
    const all = await redis.hgetall(presenceKey(roomId));
    return Object.entries(all).map(([socketId, v]) => ({ socketId, ...JSON.parse(v) }));
  }
  return [...(memPresence.get(roomId) || new Map()).entries()].map(([socketId, u]) => ({ socketId, ...u }));
}
