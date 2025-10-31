// modules/alert/alert.worker.ts
import { Worker } from "bullmq";
import prisma from "../../shared/prisma";
import { redisConnection } from "../../config/redis";
import { NotificationServices } from "../../app/modules/Notification/notification.service";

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

    // Check if shift has ended
    const now = new Date();
    if (shift.endTime <= now) {
      console.log(`Shift ${shiftId} has ended, skipping notification`);
      return;
    }

    const recipients = new Set<string>();
    if (shift.assignedToId) recipients.add(shift.assignedToId);

    const requests = await prisma.shiftRequest.findMany({
      where: { shiftId, status: "APPROVED" },
      select: { userId: true },
    });
    requests.forEach((r) => recipients.add(r.userId));

    for (const userId of recipients) {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      await NotificationServices.alertNotification(
        userId,
        shiftId,
        "SHIFT_ALERT",
        user?.fcmToken || ""
      );
    }
  },
  { connection: redisConnection!, concurrency: 5 }
);

worker.on("completed", (job) => console.log("Alert job completed:", job.id));
worker.on("failed", (job, err) =>
  console.error("Alert job failed:", job?.id, err)
);
