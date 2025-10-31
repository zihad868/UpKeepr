// modules/alert/alert.service.ts
import alertQueue from "./alert.queue";
import prisma from "../../shared/prisma";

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

  // If first notification time is in the past but shift hasn't ended
  const startDate =
    firstNotificationTime <= now
      ? new Date(now.getTime() + 60 * 1000) // Schedule soon (1 min from now)
      : firstNotificationTime; // Schedule at exact start+15min

  if (shift.endTime <= startDate) {
    console.log(
      `Shift ${shiftId} would end before first notification, skipping`
    );
    return null;
  }

  console.log(`Scheduling notifications for shift ${shift.name}:
    - First notification at: ${startDate}
    - Repeat every: ${THREE_HOURS / (60 * 60 * 1000)} hours
    - Until: ${shift.endTime}`);

  try {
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
          every: THREE_HOURS,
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
