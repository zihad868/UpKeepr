// modules/alert/alert.service.ts
import alertQueue from "./alert.queue";
import prisma from "../../shared/prisma";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const THREE_HOURS = 3 * 60 * 60 * 1000;

export const scheduleShiftAlerts = async (shiftId: string) => {
  const shift = await prisma.shift.findUnique({ where: { id: shiftId } });
  if (!shift || !shift.startTime || !shift.endTime) return null;

  const startDate =
    shift.startTime.getTime() + FIFTEEN_MINUTES <= Date.now()
      ? new Date(Date.now() + 60 * 1000)
      : new Date(shift.startTime.getTime() + FIFTEEN_MINUTES);

  if (shift.endTime <= startDate) return null;

  await alertQueue.add(
    "shift-alert",
    { shiftId },
    {
      jobId: `alert:shift:${shiftId}`,
      repeat: { every: THREE_HOURS, startDate, endDate: shift.endTime },
    }
  );
};

export const removeShiftAlerts = async (shiftId: string) => {
  const jobs = await alertQueue.getRepeatableJobs();
  for (const job of jobs) {
    if (job.id === `alert:shift:${shiftId}`)
      await alertQueue.removeRepeatableByKey(job.key);
  }
};
