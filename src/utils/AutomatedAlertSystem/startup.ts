// startup.ts
import { isRedisAvailable, redisConnection } from "../../config/redis";
import { AlertSystemFallback } from "./fallback";
import "./alert.worker";
import { startScheduler } from "./scheduler";
import alertQueue from "./alert.queue";

export const startup = async () => {
  if (await isRedisAvailable()) {
    console.log("Redis available, starting alert system...");
    try {
      // Note: QueueScheduler is deprecated in BullMQ v3+
      // Repeatable jobs are now automatically handled by Workers
      // No separate scheduler initialization needed

      // Initialize the shift scanner
      await startScheduler();
      console.log("Alert system started successfully");

      // Check for any existing jobs
      const jobs = await alertQueue.getRepeatableJobs();
      console.log(`Found ${jobs.length} existing repeatable jobs`);

      // Log the next processing times
      for (const job of jobs) {
        if (job.next) {
          const nextRun = new Date(job.next);
          console.log(`Job ${job.id} next run: ${nextRun.toLocaleString()}`);
        }
      }
    } catch (error) {
      console.error("Failed to initialize alert system:", error);
      throw error;
    }
  } else {
    console.warn("Redis unavailable, starting fallback alert system...");
    const fallback = AlertSystemFallback.getInstance();
    await fallback.start();
  }
};

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("Shutting down alert system...");
  try {
    if (await isRedisAvailable()) {
      await redisConnection.disconnect();
    }
    AlertSystemFallback.getInstance().stop();
    console.log("Alert system shutdown complete");
  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exit(1);
  }
});
