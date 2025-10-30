import alertQueue from "./alert.queue";

const ONE_MINUTE_MS = 60 * 1000;

const scheduleAlerts = async () => {
  await alertQueue.add(
    "alert",
    {},
    {
      jobId: "alert",
      repeat: { every: ONE_MINUTE_MS },
      removeOnComplete: true,
      removeOnFail: false,
    }
  );
};

export default scheduleAlerts;
