import prisma from "../../shared/prisma";
import alertQueue from "./alert.queue";

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

/**
 * Schedule repeatable alert job for a single shift.
 * - First run: shift.startTime + 15 minutes
 * - Repeat interval: every 3 hours
 * - End: shift.endTime
 *
 * Assumptions:
 * - Recipients are the assigned user (assignedToId) and any ShiftRequest with status APPROVED
 */
export const scheduleShiftAlerts = async (shiftId: string) => {
  const shift = await prisma.shift.findUnique({ where: { id: shiftId } });
  if (!shift) return null;
  if (!shift.startTime || !shift.endTime) return null;

  const now = new Date();
  const startPlus15 = new Date(shift.startTime.getTime() + FIFTEEN_MINUTES_MS);
  let startDate: Date;
  // If start+15 is in the past, schedule first run shortly (1 minute) so it triggers asap,
  // then repeat every 3 hours. This handles shifts where the 15-minute mark already passed.
  if (startPlus15 <= now) {
    startDate = new Date(now.getTime() + 60 * 1000); // 1 minute from now
  } else {
    startDate = startPlus15;
  }

  const endDate = shift.endTime;

  // If endDate is before startDate, nothing to schedule
  if (endDate <= startDate) return null;

  const jobId = `alert:shift:${shiftId}`;

  try {
    // Add repeatable job. BullMQ will start running from startDate, then every 3 hours until endDate
    await alertQueue.add(
      "shift-alert",
      { shiftId },
      {
        jobId,
        repeat: {
          every: THREE_HOURS_MS,
          startDate: startDate,
          endDate: endDate,
        },
        removeOnComplete: true,
      }
    );
    return jobId;
  } catch (err) {
    console.error("Failed to schedule repeatable job for shift", shiftId, err);
    return null;
  }
};

/**
 * Remove scheduled alerts for a shift (if needed)
 */
export const removeShiftAlerts = async (shiftId: string) => {
  const jobId = `alert:shift:${shiftId}`;
  try {
    const repeatables = await alertQueue.getRepeatableJobs();
    for (const r of repeatables) {
      if (r.id === jobId) {
        // remove by key
        // @ts-ignore - bullmq typings vary between versions
        await alertQueue.removeRepeatableByKey(r.key);
      }
    }
  } catch (err) {
    // ignore
  }
};

export default {
  scheduleShiftAlerts,
  removeShiftAlerts,
};
