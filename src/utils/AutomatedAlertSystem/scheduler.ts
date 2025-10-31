// modules/alert/scheduler.ts
import prisma from "../../shared/prisma";
import alertQueue from "./alert.queue";
import { scheduleShiftAlerts } from "./alert.service";

const SCAN_INTERVAL = 60 * 1000;
const MAX_PAST = 24 * 60 * 60 * 1000;

const scanAndSchedule = async () => {
  const now = new Date();
  const earliest = new Date(now.getTime() - MAX_PAST);
  const shifts = await prisma.shift.findMany({
    where: {
      AND: [{ endTime: { gt: now } }, { startTime: { gte: earliest } }],
    },
  });

  const existingJobs = new Set(
    (await alertQueue.getRepeatableJobs()).map((j) => j.id)
  );

  for (const s of shifts) {
    if (!existingJobs.has(`alert:shift:${s.id}`))
      await scheduleShiftAlerts(s.id);
  }
};

export const startScheduler = async () => {
  await scanAndSchedule();
  setInterval(scanAndSchedule, SCAN_INTERVAL);
};
