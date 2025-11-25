// modules/alert/alert.worker.ts
import { Job, Worker } from "bullmq";
import prisma from "../../shared/prisma";
import { redisConnection } from "../../config/redis";
import { NotificationServices } from "../../app/modules/Notification/notification.service";
import {
  getRecipientsCache,
  clearRecipientsCache,
  setRecipientsCache,
} from "./alert.cash";
import { removeShiftAlerts } from "./alert.service";

// For monitoring notification success rates
let totalNotifications = 0;
let successfulNotifications = 0;
let failedNotifications = 0;

// Reset counters every hour
setInterval(() => {
  console.log(`Alert Worker Stats (Last Hour):
    Total Notifications: ${totalNotifications}
    Successful: ${successfulNotifications}
    Failed: ${failedNotifications}
    Success Rate: ${(
      (successfulNotifications / totalNotifications) *
      100
    ).toFixed(2)}%
  `);
  totalNotifications = 0;
  successfulNotifications = 0;
  failedNotifications = 0;
}, 60 * 60 * 1000);

const processNotification = async (
  job: Job,
  userId: string,
  shift: any,
  managerId: string
) => {
  totalNotifications++;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fcmTokens: true, email: true },
    });

    console.log("Email to notify:", user?.email);
    console.log("User id to notify:", user?.id);

    if (!user) {
      console.warn(
        `User ${userId} not found for shift ${shift.id} notification`
      );
      failedNotifications++;
      return;
    }

    // Create notification records first
    // await prisma.$transaction(async (tx) => {
    //   // Create the main notification
    //   await tx.notification.create({
    //     data: {
    //       userId,
    //       shiftId: shift.id,
    //       notificationType: "SHIFT_ALERT",
    //     },
    //   });

    //   // Create alert notification with more details
    //   await tx.alertNotification.create({
    //     data: {
    //       userId,
    //       note: `Shift "${shift.name}" is in progress. Location: ${shift.location}`,
    //     },
    //   });
    // });

    // Then attempt FCM delivery
    await prisma.$transaction(async (tx) => {
      await NotificationServices.alertNotification(
        userId,
        shift.id,
        "SHIFT_ALERT",
        user.fcmTokens,
        managerId
      );
    });

    successfulNotifications++;
    console.log(
      `Successfully sent notification to user ${userId} for shift ${shift.id}`
    );
  } catch (err) {
    failedNotifications++;
    console.error(`Failed to process notification for user ${userId}:`, err);
    throw err; // Let BullMQ retry
  }
};

const worker = new Worker(
  "alert",
  async (job) => {
    const startTime = Date.now();
    const { shiftId, type, shiftName } = job.data;

    console.log(`Processing ${type} alert for shift ${shiftId} (${shiftName})`);

    // Load shift with all needed data
    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      select: {
        id: true,
        name: true,
        startTime: true,
        endTime: true,
        assignedToId: true,
        location: true,
        department: true,
        createdById: true,
      },
    });

    if (!shift) {
      console.log(
        `Shift ${shiftId} not found, removing scheduled notifications`
      );
      // Clean up any scheduled notifications
      const { removeShiftAlerts } = await import("./alert.service");
      await removeShiftAlerts(shiftId);
      return;
    }

    const now = new Date();
    const cacheKey = `shift:recipients:${shiftId}`;

    // If shift ended, clean up and exit
    if (shift.endTime <= now) {
      console.log(`Shift ${shiftId} has ended, cleaning up...`);
      try {
        await Promise.all([
          clearRecipientsCache(cacheKey),
          removeShiftAlerts(shiftId),
        ]);
      } catch (err) {
        console.warn("Failed cleanup for ended shift", shiftId, err);
      }
      return;
    }


    // Get recipients with retries
    let recipientsArray: string[] = [];
    let attempts = 0;
    const maxAttempts = 3;

    console.log(`[DEBUG] Shift ${shiftId} details:`, {
      assignedToId: shift.assignedToId,
      startTime: shift.startTime,
      endTime: shift.endTime,
      createdById: shift.createdById,
    });

    while (attempts < maxAttempts && recipientsArray.length === 0) {
      attempts++;

      console.log(`[DEBUG] Attempt ${attempts} to find recipients for shift ${shiftId}`);

      // Try cache first
      if (attempts === 1) {
        recipientsArray = await getRecipientsCache(cacheKey);
        console.log(`[DEBUG] Cache lookup result: ${recipientsArray.length} recipients`);
        if (recipientsArray.length > 0) break;
      }

      // Fallback to DB
      const recipientsSet = new Set<string>();

      // Get assigned user
      if (shift.assignedToId) {
        recipientsSet.add(shift.assignedToId);
        console.log(`[DEBUG] Added assigned user: ${shift.assignedToId}`);
      } else {
        console.log(`[DEBUG] No assigned user found for shift ${shiftId}`);
      }

      // Get approved requests
      const requests = await prisma.shiftRequest.findMany({
        where: {
          shiftId,
          status: "APPROVED",
        },
        select: { userId: true },
      });

      console.log(`[DEBUG] Found ${requests.length} approved shift requests`);

      for (const r of requests) {
        recipientsSet.add(r.userId);
        console.log(`[DEBUG] Added user from approved request: ${r.userId}`);
      }

      recipientsArray = Array.from(recipientsSet);

      console.log(`[DEBUG] Total recipients found: ${recipientsArray.length}`);

      // If we found recipients from DB, update cache
      if (recipientsArray.length > 0) {
        try {
          await setRecipientsCache(cacheKey, recipientsArray);
          console.log(`[DEBUG] Updated cache with ${recipientsArray.length} recipients`);
          break;
        } catch (err) {
          console.warn("Failed to update recipients cache", err);
          // Continue without caching
        }
      }

      if (attempts < maxAttempts && recipientsArray.length === 0) {
        // Wait before retry
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempts));
      }
    }

    if (recipientsArray.length === 0) {
      console.warn(
        `No recipients found for shift ${shiftId} after ${attempts} attempts`
      );
      console.warn(`[DEBUG] Shift may not have an assigned user or approved requests`);
      return;
    }

    // Process notifications in parallel with concurrency limit
    const concurrency = 3;
    const chunks = [];
    for (let i = 0; i < recipientsArray.length; i += concurrency) {
      chunks.push(recipientsArray.slice(i, i + concurrency));
    }

    for (const chunk of chunks) {
      await Promise.all(
        chunk.map((userId) =>
          processNotification(job, userId, shift, shift.createdById).catch(
            (err) => console.error(`Failed to notify user ${userId}:`, err)
          )
        )
      );
    }

    const duration = Date.now() - startTime;
    console.log(
      `Completed ${type} notifications for shift ${shiftId} in ${duration}ms`
    );
  },
  {
    connection: redisConnection!,
    concurrency: 5,
    limiter: {
      max: 50, // Maximum number of jobs processed
      duration: 1000, // Per second (rate limiting)
    },
  }
);

worker.on("completed", (job) => console.log("Alert job completed:", job.id));
worker.on("failed", (job, err) =>
  console.error("Alert job failed:", job?.id, err)
);
