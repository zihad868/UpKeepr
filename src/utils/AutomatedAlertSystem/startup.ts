import { alertQueueScheduler } from "./alert.queue";
import scheduler from "./scheduler";
import "./alert.worker"; // initialize worker

export const startup = async () => {
  // ensure queue scheduler is instantiated
  void alertQueueScheduler;

  // start scheduler to scan DB and schedule per-shift jobs
  await scheduler();

  console.log("Automated Alert System is running");
};

export default startup;
