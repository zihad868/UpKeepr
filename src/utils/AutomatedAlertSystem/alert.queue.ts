import * as BullMQ from "bullmq";
import { redisConnection } from "../../config/redis";

// QueueScheduler is required for repeatable jobs to be processed reliably
// use a dynamic access to avoid potential typing mismatch across bullmq versions
const alertQueueScheduler = new (BullMQ as any).QueueScheduler("alert", {
  connection: redisConnection,
});

const alertQueue = new (BullMQ as any).Queue("alert", {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

export { alertQueueScheduler };
export default alertQueue;
