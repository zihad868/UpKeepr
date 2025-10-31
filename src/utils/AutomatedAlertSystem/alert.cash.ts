import { Redis } from "ioredis";
import { redisConnection } from "../../config/redis";

// Helper to ensure Redis is available
const ensureRedis = () => {
  if (!redisConnection) {
    throw new Error('Redis connection not available');
  }
  return redisConnection;
};

// set recipients cache
export const setRecipientsCache = async (key: string, recipients: string[]) => {
  const redis = ensureRedis();
  await redis.set(key, JSON.stringify(recipients));
};

// get recipients cache
export const getRecipientsCache = async (key: string) => {
  const redis = ensureRedis();
  const raw = await redis.get(key);
  if (!raw) return [] as string[];
  try {
    return JSON.parse(raw) as string[];
  } catch (err) {
    return [] as string[];
  }
};

// clear recipients cache
export const clearRecipientsCache = async (key: string) => {
  if (!key) return;
  const redis = ensureRedis();
  await redis.del(key);
};

export default {
  setRecipientsCache,
  getRecipientsCache,
  clearRecipientsCache,
};