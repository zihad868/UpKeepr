import { Queue } from "bullmq";

// Create the queue for shift alerts. Use simple connection config from env.
const alertQueue = new Queue("alert", {
  connection: {
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT) || 6379,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

export default alertQueue;
