export interface TShiftPayload {
  name: string;
  description?: string;
  date: Date;
  startTime: Date;
  endTime: Date;
  location: string;
  department: string;
  maxSlots?: number;
  moneyPaid?: number;
}
