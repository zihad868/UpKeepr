// modules/alert/alert.queue.ts
import { Queue } from "bullmq";
import { redisConnection } from "../../config/redis";

const alertQueue = new Queue("alert", {
  connection: redisConnection!,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: true,
    removeOnFail: false, // Keep failed jobs for inspection
  },
});

export default alertQueue;
