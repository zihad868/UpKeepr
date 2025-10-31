import alertQueue from "./alert.queue";
import prisma from "../../shared/prisma";
import alertService from "./alert.service";

const SCAN_INTERVAL_MS = 60 * 1000; // scan every minute

/**
 * Scan DB for active/future shifts and schedule per-shift alert repeatable jobs.
 */
const scanAndSchedule = async () => {
  const now = new Date();

  // Find shifts that haven't ended yet
  const shifts = await prisma.shift.findMany({
    where: { endTime: { gt: now } },
    select: { id: true, startTime: true, endTime: true },
  });

  const repeatables = await alertQueue.getRepeatableJobs();
  const existingIds = new Set(repeatables.map((r: any) => r.id));

  for (const s of shifts) {
    const jobId = `alert:shift:${s.id}`;
    if (existingIds.has(jobId)) continue;
    // schedule if not already scheduled
    try {
      await alertService.scheduleShiftAlerts(s.id);
      console.log("Scheduled alerts for shift", s.id);
    } catch (err) {
      console.error("Failed to schedule shift alerts for", s.id, err);
    }
  }
};

const scheduleAlerts = async () => {
  // run initial scan
  await scanAndSchedule();

  // and then poll periodically to pick up new shifts
  setInterval(() => {
    scanAndSchedule().catch((e) => console.error("schedule scan error", e));
  }, SCAN_INTERVAL_MS);
};

export default scheduleAlerts;
