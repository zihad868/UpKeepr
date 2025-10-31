// startup.ts

import { isRedisAvailable, redisConnection } from "../../config/redis";
import { AlertSystemFallback } from "./fallback";
import "./modules/alert/alert.worker";
import { startScheduler } from "./scheduler";

export const startup = async () => {
  if (await isRedisAvailable()) {
    console.log("Redis available, starting alert system...");
    await startScheduler();
  } else {
    console.warn("Redis unavailable, starting fallback alert system...");
    const fallback = AlertSystemFallback.getInstance();
    await fallback.start();
  }
};

// Graceful shutdown
process.on("SIGTERM", async () => {
  if (await isRedisAvailable()) await redisConnection.disconnect();
  AlertSystemFallback.getInstance().stop();
});
