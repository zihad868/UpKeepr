// // startup.ts
// import { isRedisAvailable, redisConnection } from "../../config/redis";
// import { AlertSystemFallback } from "./fallback";
// import "./alert.worker";
// import { startScheduler } from "./scheduler";
// import alertQueue from "./alert.queue";
// // Create QueueScheduler at runtime to ensure repeatable jobs are processed.
// // Use require() to avoid TypeScript compile-time issues on some setups.
// let queueScheduler: any = null;

// export const startup = async () => {
//   if (await isRedisAvailable()) {
//     console.log("Redis available, starting alert system...");
//     try {
//       // Initialize BullMQ QueueScheduler so repeatable jobs are moved into the
//       // wait queue and processed when their startDate arrives.
//       try {
//         // eslint-disable-next-line @typescript-eslint/no-var-requires
//         const { QueueScheduler } = require("bullmq");
//         queueScheduler = new QueueScheduler("alert", {
//           connection: redisConnection,
//         });
//         queueScheduler.on("ready", () =>
//           console.log("Alert QueueScheduler ready")
//         );
//         queueScheduler.on("error", (e: Error) =>
//           console.error("QueueScheduler error:", e)
//         );
//       } catch (e) {
//         console.warn(
//           "Could not initialize QueueScheduler (continuing). If repeatable jobs don't run, ensure bullmq QueueScheduler is supported in your environment:",
//           e
//         );
//       }
//       // Initialize the shift scanner
//       await startScheduler();
//       console.log("Alert system started successfully");

//       // Check for any existing jobs
//       const jobs = await alertQueue.getRepeatableJobs();
//       console.log(`Found ${jobs.length} existing repeatable jobs`);

//       // Log the next processing times
//       for (const job of jobs) {
//         if (job.next) {
//           const nextRun = new Date(job.next);
//           console.log(`Job ${job.id} next run: ${nextRun.toLocaleString()}`);
//         }
//       }
//     } catch (error) {
//       console.error("Failed to initialize alert system:", error);
//       throw error;
//     }
//   } else {
//     console.warn("Redis unavailable, starting fallback alert system...");
//     const fallback = AlertSystemFallback.getInstance();
//     await fallback.start();
//   }
// };

// // Graceful shutdown
// process.on("SIGTERM", async () => {
//   console.log("Shutting down alert system...");
//   try {
//     if (await isRedisAvailable()) {
//       if (queueScheduler && typeof queueScheduler.close === "function") {
//         try {
//           await queueScheduler.close();
//         } catch (err) {
//           console.warn("Error closing QueueScheduler:", err);
//         }
//       }
//       await redisConnection.disconnect();
//     }
//     AlertSystemFallback.getInstance().stop();
//     console.log("Alert system shutdown complete");
//   } catch (error) {
//     console.error("Error during shutdown:", error);
//     process.exit(1);
//   }
// });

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
