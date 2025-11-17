// utils/date.ts
export const toUtcDate = (iso: string): Date => {
  // Force UTC interpretation – removes local-offset surprises
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid ISO string: ${iso}`);
  }
  // Convert to UTC midnight for the date part (optional, keeps semantics)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
};

export const toUtcDateTime = (iso: string): Date => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Invalid ISO string: ${iso}`);
  }
  // Preserve the exact UTC moment
  return new Date(d.toISOString());
};