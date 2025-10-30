import { string } from "zod";
import { setRecipientsCache } from "./alert.cash";
import alertQueue from "./alert.queue";

const AlertServices = async (shiftIds: string[]) => {
  const cashKey = `alert:${shiftIds}`;

  await setRecipientsCache(cashKey, shiftIds);

  await alertQueue.add("alert", { shiftIds, cashKey });
};
