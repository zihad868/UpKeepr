import alertQueue from "./alert.queue";
import prisma from "../../shared/prisma";
import alertService from "./alert.service";

const SCAN_INTERVAL_MS = 60 * 1000; // scan every minute
// Do not schedule shifts that started too far in the past. This prevents scheduling
// for stale or misconfigured shifts (e.g. startTime months ago but endTime in future).
const MAX_PAST_START_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Scan DB for active/future shifts and schedule per-shift alert repeatable jobs.
 */
const scanAndSchedule = async () => {
  const now = new Date();

  // Find shifts that haven't ended yet and whose startTime is not older than MAX_PAST_START_MS
  const earliestAllowedStart = new Date(now.getTime() - MAX_PAST_START_MS);
  const shifts = await prisma.shift.findMany({
    where: {
      AND: [
        { endTime: { gt: now } },
        { startTime: { gte: earliestAllowedStart } },
      ],
    },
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
