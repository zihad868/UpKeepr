import { Worker } from "bullmq";
import { redisOptions } from "../../config/redis";
import prisma from "../../shared/prisma";
import { NotificationServices } from "../../app/modules/Notification/notification.service";

const CONCURRENCY = 5;

const worker = new Worker(
  "alert",
  async (job) => {
    const { shiftId, type } = job.data as {
      shiftId: string;
      type: "START_REMINDER" | "ONGOING_REMINDER";
    };
    if (!shiftId) return;

    // Load shift with timing information
    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      select: {
        id: true,
        name: true,
        date: true,
        startTime: true,
        endTime: true,
        assignedToId: true,
      },
    });

    if (!shift) return;

    // Check if the shift has ended
    const now = new Date();
    if (shift.endTime && now > shift.endTime) {
      console.log(`Shift ${shiftId} has ended, skipping notification`);
      return;
    }

    // collect recipients: assignedToId + approved shift requests
    const recipients = new Set<string>();
    if (shift.assignedToId) recipients.add(shift.assignedToId);

    const approvedRequests = await prisma.shiftRequest.findMany({
      where: { shiftId: shiftId, status: "APPROVED" },
      select: { userId: true },
    });

    for (const r of approvedRequests) recipients.add(r.userId);

    if (recipients.size === 0) return;

    // For each recipient create notification and alert record
    for (const userId of Array.from(recipients)) {
      try {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        const fcmToken = user?.fcmToken;

        await prisma.$transaction(async (tx) => {
          // Create notification (sends FCM if token present)
          await NotificationServices.createNotification(
            tx as any,
            userId,
            shiftId,
            "SHIFT_ALERT",
            fcmToken || undefined
          );

          // Create an alertNotification record
          await tx.alertNotification.create({
            data: {
              userId,
              note: `Shift ${shift.name} is in progress`,
            },
          });
        });
      } catch (err) {
        console.error("Alert worker error for user", userId, err);
      }
    }
  },
  {
    connection: {
      host: process.env.REDIS_HOST || "127.0.0.1",
      port: Number(process.env.REDIS_PORT) || 6379,
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
    },
    concurrency: CONCURRENCY,
  }
);

worker.on("completed", (job) => {
  console.log("Alert job completed:", job.id, job.name);
});

worker.on("failed", (job, err) => {
  console.error("Alert job failed:", job?.id, err);
});

export default worker;
