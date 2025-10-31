// config/redis.ts
import { Redis } from "ioredis";

export const redisConnection = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
  enableOfflineQueue: true,
});

export const isRedisAvailable = async () => {
  try {
    await redisConnection.ping();
    return true;
  } catch {
    return false;
  }
};
