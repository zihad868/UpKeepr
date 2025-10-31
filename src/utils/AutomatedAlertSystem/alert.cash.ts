import { redisConnection } from "../../config/redis";

// If Redis is not available we silently no-op so the app still works.
const getRedis = () => redisConnection || null;

export const setRecipientsCache = async (key: string, recipients: string[]) => {
  const redis = getRedis();
  if (!redis) return; // no-op when Redis unavailable
  try {
    await redis.set(key, JSON.stringify(recipients));
  } catch (err) {
    console.warn("Failed to set recipients cache", err);
  }
};

export const getRecipientsCache = async (key: string) => {
  const redis = getRedis();
  if (!redis) return [] as string[];
  try {
    const raw = await redis.get(key);
    if (!raw) return [] as string[];
    return JSON.parse(raw) as string[];
  } catch (err) {
    console.warn("Failed to read recipients cache", err);
    return [] as string[];
  }
};

export const clearRecipientsCache = async (key: string) => {
  const redis = getRedis();
  if (!redis) return;
  try {
    await redis.del(key);
  } catch (err) {
    console.warn("Failed to clear recipients cache", err);
  }
};

export default {
  setRecipientsCache,
  getRecipientsCache,
  clearRecipientsCache,
};
