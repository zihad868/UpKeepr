import prisma from "../../shared/prisma";
import alertQueue from "./alert.queue";
import { scheduleShiftAlerts } from "./alert.service";

const SCAN_INTERVAL = 60 * 1000; // 1 minute

const scanAndSchedule = async () => {
  console.log(`Scanning for active shifts [${new Date().toISOString()}] `);

  const now = new Date();
  const inFiveMinutes = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes from now

  // Fetch shifts that will start within the next 5 minutes
  let shifts: Array<any> = [];
  try {
    shifts = await prisma.shift.findMany({
      where: {
        startTime: {
          gte: now, // Starts from now onward
          lte: inFiveMinutes, // And within next 5 minutes
        },
        endTime: {
          gt: now, // And hasn't ended yet
        },
        alertsScheduled: false, // Alerts not yet scheduled
      },
    });
  } catch (err) {
    // Do not crash the process when DB is unreachable; log and retry on next scan
    console.error("Failed to load shifts for scheduling (will retry):", err);
    return;
  }

  console.log("shifts", shifts);

  let existingJobs = new Set<string>();
  try {
    const jobs = await alertQueue.getRepeatableJobs();
    const ids = jobs.map((j) => j.id).filter((x): x is string => !!x);
    existingJobs = new Set(ids);
  } catch (err) {
    console.warn(
      "Failed to fetch existing repeatable jobs from queue (continuing):",
      err
    );
  }

  for (const s of shifts) {
    try {
      console.log(
        `Scheduling alert for shift ${s.id} - ${new Date().toLocaleString(
          "en-BD",
          { timeZone: "Asia/Dhaka" }
        )}`
      );

      if (!existingJobs.has(`alert:shift:${s.id}`)) {
        await scheduleShiftAlerts(s.id);
      }

      try {
        await prisma.shift.update({
          where: { id: s.id },
          data: {
            alertsScheduled: true,
          },
        });
      } catch (updateErr) {
        // Don't let a transient DB update error stop scheduling other shifts
        console.warn(
          `Failed to mark alertsScheduled for shift ${s.id}:`,
          updateErr
        );
      }
    } catch (shiftErr) {
      console.error(`Error scheduling alerts for shift ${s.id}:`, shiftErr);
    }
  }
};

export const startScheduler = async () => {
  try {
    await scanAndSchedule();
  } catch (err) {
    console.error("Initial scanAndSchedule failed:", err);
  }

  setInterval(async () => {
    try {
      await scanAndSchedule();
    } catch (err) {
      console.error(
        "Scheduled scanAndSchedule error (will continue polling):",
        err
      );
    }
  }, SCAN_INTERVAL);
};
