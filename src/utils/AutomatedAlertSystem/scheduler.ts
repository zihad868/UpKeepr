import prisma from "../../shared/prisma";
import alertQueue from "./alert.queue";
import { scheduleShiftAlerts } from "./alert.service";

const SCAN_INTERVAL = 60 * 1000; // 1 minute

const scanAndSchedule = async () => {
  console.log(`Scanning for active shifts [${new Date().toISOString()}] `);

  const now = new Date();
  const inFiveMinutes = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes from now

  // Fetch shifts that will start within the next 5 minutes
  const shifts = await prisma.shift.findMany({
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

    await prisma.shift.update({
      where: { id: s.id },
      data: {
        alertsScheduled: true,
      },
    });
  }
};

export const startScheduler = async () => {
  await scanAndSchedule();
  setInterval(scanAndSchedule, SCAN_INTERVAL);
};
