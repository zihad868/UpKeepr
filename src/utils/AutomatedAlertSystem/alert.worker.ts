// modules/alert/alert.worker.ts
import { Worker } from "bullmq";
import prisma from "../../shared/prisma";
import { redisConnection } from "../../config/redis";
import { NotificationServices } from "../../app/modules/Notification/notification.service";
import { getRecipientsCache, clearRecipientsCache } from "./alert.cash";

const worker = new Worker(
  "alert",
  async (job) => {
    const { shiftId } = job.data;
    console.log(`Processing alert for shift ${shiftId}`);

    // Load shift with all needed data
    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      select: {
        id: true,
        name: true,
        startTime: true,
        endTime: true,
        assignedToId: true,
      },
    });

    if (!shift) {
      console.log(`Shift ${shiftId} not found, skipping notification`);
      return;
    }

    const now = new Date();

    const cacheKey = `shift:recipients:${shiftId}`;

    // If shift ended, clear cache and skip
    if (shift.endTime <= now) {
      try {
        await clearRecipientsCache(cacheKey);
      } catch (err) {
        console.warn(
          "Failed to clear recipients cache for ended shift",
          shiftId,
          err
        );
      }
      console.log(`Shift ${shiftId} has ended, skipping notification`);
      return;
    }

    // Try cached recipients first
    let recipientsArray = await getRecipientsCache(cacheKey);

    if (!recipientsArray || recipientsArray.length === 0) {
      // Fallback to DB
      const recipientsSet = new Set<string>();
      if (shift.assignedToId) recipientsSet.add(shift.assignedToId);
      const requests = await prisma.shiftRequest.findMany({
        where: { shiftId, status: "APPROVED" },
        select: { userId: true },
      });
      for (const r of requests) recipientsSet.add(r.userId);
      recipientsArray = Array.from(recipientsSet);
    }

    for (const userId of recipientsArray) {
      try {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        await NotificationServices.alertNotification(
          userId,
          shiftId,
          "SHIFT_ALERT",
          user?.fcmToken || ""
        );
      } catch (err) {
        console.error("Alert worker error for user", userId, err);
      }
    }
  },
  { connection: redisConnection!, concurrency: 5 }
);

worker.on("completed", (job) => console.log("Alert job completed:", job.id));
worker.on("failed", (job, err) =>
  console.error("Alert job failed:", job?.id, err)
);
