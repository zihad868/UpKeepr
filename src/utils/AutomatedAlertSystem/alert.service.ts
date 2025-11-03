// modules/alert/alert.service.ts
import alertQueue from "./alert.queue";
import prisma from "../../shared/prisma";
import { setRecipientsCache } from "./alert.cash";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const THREE_HOURS = 3 * 60 * 60 * 1000;

export const scheduleShiftAlerts = async (shiftId: string) => {
  console.log(`Scheduling alerts for shift ${shiftId}`);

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

  if (!shift || !shift.startTime || !shift.endTime) {
    console.log(`Invalid shift data for ${shiftId}, cannot schedule`);
    return null;
  }

  // Calculate first notification time (start + 15min)
  const firstNotificationTime = new Date(
    shift.startTime.getTime() + FIFTEEN_MINUTES
  );
  const now = new Date();

  const testMode = process.env.NODE_ENV === "development";
  const repeatInterval = testMode ? 3 * 60 * 1000 : THREE_HOURS; // 3 minutes in test mode

  // Calculate the actual startDate:
  // - In test mode use now + 1 minute to make testing fast
  // - Otherwise use startTime + 15min (or soon if that's already in the past)
  const startDate = testMode
    ? new Date(now.getTime() + 60 * 1000)
    : firstNotificationTime <= now
    ? new Date(now.getTime() + 60 * 1000)
    : firstNotificationTime;

  if (shift.endTime <= startDate) {
    console.log(
      `Shift ${shiftId} would end before first notification, skipping`
    );
    return null;
  }

  console.log(`Scheduling notifications for shift ${shift.name}:
    - First notification at: ${startDate}
    - Repeat every: ${
      testMode ? "3 minutes (test)" : THREE_HOURS / (60 * 60 * 1000) + " hours"
    }
    - Until: ${shift.endTime}`);

  try {
    // compute recipients and cache them in Redis for fast access by worker
    try {
      const recipientsSet = new Set<string>();
      if (shift.assignedToId) recipientsSet.add(shift.assignedToId);
      const approved = await prisma.shiftRequest.findMany({
        where: { shiftId: shift.id, status: "APPROVED" },
        select: { userId: true },
      });
      for (const r of approved) recipientsSet.add(r.userId);
      const recipientsArray = Array.from(recipientsSet);
      if (recipientsArray.length > 0) {
        await setRecipientsCache(
          `shift:recipients:${shift.id}`,
          recipientsArray
        );
      }
    } catch (err) {
      console.warn(
        "Failed to compute/cache recipients for shift",
        shift.id,
        err
      );
    }
    // Add repeatable job with precise timing
    await alertQueue.add(
      "shift-alert",
      {
        shiftId,
        type: "SHIFT_ALERT",
        shiftName: shift.name,
      },
      {
        jobId: `alert:shift:${shiftId}`,
        repeat: {
          every: repeatInterval,
          startDate: startDate,
          endDate: shift.endTime,
        },
        removeOnComplete: true,
      }
    );

    console.log(`Successfully scheduled alerts for shift ${shiftId}`);
    return `alert:shift:${shiftId}`;
  } catch (err) {
    console.error(`Failed to schedule alerts for shift ${shiftId}:`, err);
    return null;
  }
};

export const removeShiftAlerts = async (shiftId: string) => {
  const jobs = await alertQueue.getRepeatableJobs();
  for (const job of jobs) {
    if (job.id === `alert:shift:${shiftId}`)
      await alertQueue.removeRepeatableByKey(job.key);
  }
};

// exported for external callers that want to clear cache manually
export const clearShiftRecipientsCache = async (shiftId: string) => {
  try {
    const { clearRecipientsCache } = await import("./alert.cash");
    await clearRecipientsCache(`shift:recipients:${shiftId}`);
  } catch (err) {
    console.warn("Failed to clear recipients cache for shift", shiftId, err);
  }
};
