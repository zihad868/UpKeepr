import prisma from "../../shared/prisma";
import alertQueue from "./alert.queue";
import { scheduleShiftAlerts } from "./alert.service";

const SCAN_INTERVAL = 60 * 1000; // 1 minute

const scanAndSchedule = async () => {
  console.log("Scanning and scheduling shift alerts");

  const now = new Date();

  // Fetch shifts that are currently running queue
  const shifts = await prisma.shift.findMany({
    where: {
      startTime: now,
      endTime: {
        gt: now,
      },
    },
  });

  console.log("shifts", shifts);

  const existingJobs = new Set(
    (await alertQueue.getRepeatableJobs()).map((j) => j.id)
  );

  for (const s of shifts) {
    console.log(
      `Scheduling alert for shift ${s.id} - ${new Date().toLocaleString(
        "en-BD",
        { timeZone: "Asia/Dhaka" }
      )}`
    );

    if (!existingJobs.has(`alert:shift:${s.id}`)) {
      await scheduleShiftAlerts(s.id);
    }
  }
};

export const startScheduler = async () => {
  await scanAndSchedule();
  setInterval(scanAndSchedule, SCAN_INTERVAL);
};
