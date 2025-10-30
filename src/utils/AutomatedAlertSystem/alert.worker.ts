const worker = new Worker("alert-notification");

const workerData = {
  jobHandler: async (job: any) => {
    const { shiftIds, cashKey } = job.data;
  },
};

worker.postMessage(workerData);
