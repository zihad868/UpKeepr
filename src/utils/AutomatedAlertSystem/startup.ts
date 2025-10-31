import { redisConnection, isRedisAvailable } from "../../config/redis";
import { AlertSystemFallback } from "./fallback";

export const startup = async () => {
  try {
    // Verify Redis configuration
    console.log("Verifying Redis configuration...");
    const host = process.env.REDIS_HOST || "127.0.0.1";
    const port = Number(process.env.REDIS_PORT) || 6379;
    console.log(`Redis configuration: ${host}:${port}`);

    // Test Redis connection
    console.log("Testing Redis connection...");
    const redisAvailable = await isRedisAvailable();
    console.log(
      `Redis availability: ${redisAvailable ? "Connected" : "Not Connected"}`
    );

    if (redisAvailable) {
      console.log("Redis available, initializing BullMQ alert system");

      // Import and initialize BullMQ components only if Redis is available
      const { default: alertQueue } = await import("./alert.queue");
      const { default: scheduler } = await import("./scheduler");
      await import("./alert.worker"); // initialize worker

      // Start the scheduler
      await scheduler();

      console.log("BullMQ Alert System is running");
      return;
    }

    console.log("Redis not available, using fallback alert system");
    const fallbackSystem = AlertSystemFallback.getInstance();
    await fallbackSystem.start();
  } catch (err) {
    console.error("Error during alert system startup:", err);
    console.log("Falling back to basic alert system");

    // Use the fallback system
    const fallbackSystem = AlertSystemFallback.getInstance();
    await fallbackSystem.start();
  }
};

// Handle graceful shutdown
process.on("SIGTERM", async () => {
  console.log("Shutting down alert system...");
  if (await isRedisAvailable()) {
    try {
      await redisConnection?.disconnect();
    } catch (err) {
      console.error("Error disconnecting from Redis:", err);
    }
  }

  // Stop fallback system if it's running
  const fallbackSystem = AlertSystemFallback.getInstance();
  fallbackSystem.stop();
});

export default startup;
