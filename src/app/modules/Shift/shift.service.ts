import { Shift, ShiftStatus } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";

import {
  scheduleShiftAlerts,
  removeShiftAlerts,
} from "../../../utils/AutomatedAlertSystem/alert.service";
import { toUtcDate, toUtcDateTime } from "../../utils/date";

interface ShiftPayload {
  name: string;
  description?: string;
  date: string;          // ISO string
  startTime: string;     // ISO string
  endTime: string;       // ISO string
  location: string;
  department: string;
  maxSlots?: number;
  moneyPaid?: number;
  createdById: string;
}

export const createShift = async (payload: ShiftPayload) => {
  // ---------- 1. Normalise dates ----------
  const date = toUtcDate(payload.date);                     // 2026-01-15T00:00:00.000Z → UTC midnight
  const startTime = toUtcDateTime(payload.startTime);       // keep exact time in UTC
  const endTime = toUtcDateTime(payload.endTime);

  // ---------- 2. Optional business rule (future limit) ----------
  const MAX_YEARS_AHEAD = 5;
  const maxAllowed = new Date();
  maxAllowed.setFullYear(maxAllowed.getFullYear() + MAX_YEARS_AHEAD);

  if (date > maxAllowed) {
    throw new ApiError(400, `Shift date cannot be more than ${MAX_YEARS_AHEAD} years in the future`);
  }

  // ---------- 3. User existence ----------
  const userExists = await prisma.user.findUnique({
    where: { id: payload.createdById },
  });
  if (!userExists) throw new ApiError(400, 'User not found');

  // ---------- 4. Create ----------
  const shift = await prisma.shift.create({
    data: {
      ...payload,
      date,
      startTime,
      endTime,
      maxSlots: payload.maxSlots ?? 1,
      moneyPaid: payload.moneyPaid ?? 0,
    },
  });

  // ---------- 5. Alerts (fire-and-forget) ----------
  if (shift.startTime && shift.endTime) {
    scheduleShiftAlerts(shift.id).catch(err =>
      console.error('Failed to schedule shift alerts:', err)
    );
  }

  return shift;
};

const getAllShifts = async (query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  const totalCount = await prisma.shift.count({
    where: whereConditions,
  });

  const shifts = await prisma.shift.findMany({
    where: whereConditions,
    orderBy: {
      createdAt: "desc",
    },
    skip,
    take,
  });

  return {
    meta: {
      page: Number(page),
      limit: Number(limit),
      totalCount,
      totalPages: Math.ceil(totalCount / Number(limit)),
    },
    data: shifts,
  };
};

const getSingleShift = async (id: string) => {
  const shift = await prisma.shift.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      name: true,
      description: true,
      date: true,
      startTime: true,
      endTime: true,
      location: true,
      department: true,
      status: true,
      maxSlots: true,
      filledSlots: true,
      moneyPaid: true,
      createdById: true,
      assignedToId: true,
      createdAt: true,
      updatedAt: true,
      requests: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              profileImage: true,
              address: true,
              role: true,
              workLocation: true,
              joiningDate: true,
              designation: true,
              leavingDate: true,
              employmentType: true,
              experience: true,
              phoneNumber: true,
            },
          },
        },
      },
    },
  });

  if (!shift) {
    throw new ApiError(400, "Shift not found");
  }

  return shift;
};

const updateShift = async (id: string, payload: Partial<Shift>) => {
  const shift = await prisma.shift.update({
    where: {
      id,
    },
    data: payload,
  });

  // If start time or end time was updated, reschedule notifications
  if (payload.startTime || payload.endTime) {
    try {
      // First remove any existing scheduled notifications
      await removeShiftAlerts(id);

      // Then schedule new notifications if we have both times
      if (shift.startTime && shift.endTime) {
        await scheduleShiftAlerts(id);
      }
    } catch (err) {
      console.error("Failed to update shift alerts:", err);
      // Don't throw - notification failure shouldn't prevent shift update
    }
  }

  return shift;
};

const updateShiftStartTimeEndTime = async (id: string, payload: any) => {
  const { userId, startTime, endTime } = payload;

  // Fetch shift with relations
  const existingShift = await prisma.shift.findUnique({
    where: { id },
    include: {
      createdBy: true,
      assignedTo: true,
    },
  });

  if (!existingShift) {
    throw new ApiError(404, "Shift not found");
  }

  // Authorization: Only assigned user can update start/end time
  if (existingShift.assignedToId !== userId) {
    throw new ApiError(403, "You are not assigned to this shift");
  }

  // Prevent updates on completed or cancelled shifts
  if (
    existingShift.status === ShiftStatus.COMPLETED ||
    existingShift.status === ShiftStatus.CANCELLED
  ) {
    throw new ApiError(
      400,
      `Cannot update a ${existingShift.status.toLowerCase()} shift`
    );
  }

  const updateData: any = {};
  let newStatus: ShiftStatus = existingShift.status as ShiftStatus;

  // === HANDLE START TIME ===
  if (startTime) {
    const newStartTime = new Date(startTime);

    // Optional: Prevent setting start time in the past?
    // if (newStartTime < new Date()) { ... }

    updateData.startTime = newStartTime;

    // If shift was OPEN or FILLED (assigned), now it's in progress
    if (
      existingShift.status === ShiftStatus.OPEN ||
      existingShift.status === ShiftStatus.FILLED
    ) {
      newStatus = ShiftStatus.FILLED; // You can rename this to IN_PROGRESS if better
    }
  }

  // === HANDLE END TIME ===
  if (endTime) {
    const newEndTime = new Date(endTime);

    // Determine effective start time
    const effectiveStartTime = startTime
      ? new Date(startTime)
      : existingShift.startTime;

    if (!effectiveStartTime) {
      throw new ApiError(400, "Start time must be set before ending the shift");
    }

    if (newEndTime <= effectiveStartTime) {
      throw new ApiError(400, "End time must be after start time");
    }

    updateData.endTime = newEndTime;
    newStatus = ShiftStatus.COMPLETED;
  }

  // === UPDATE STATUS ONLY IF CHANGED ===
  if (newStatus !== existingShift.status) {
    updateData.status = newStatus;
  }

  // === FINAL UPDATE ===
  const shift = await prisma.shift.update({
    where: { id },
    data: updateData,
    include: {
      createdBy: {
        select: { id: true, name: true, email: true },
      },
      assignedTo: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  return shift;
};

const deleteShift = async (id: string) => {
  const shift = await prisma.shift.findUnique({
    where: {
      id,
    },
  });

  if (!shift) {
    throw new ApiError(400, "Shift not found");
  }

  await prisma.shift.delete({
    where: {
      id,
    },
  });

  return shift;
};

const shiftStartandEndTime = async (id: string) => {
  const shift = await prisma.shift.findUnique({
    where: {
      id,
    },
    select: {
      id: true,
      name: true,
      description: true,
      date: true,
      startTime: true,
      endTime: true,
      location: true,
      department: true,
      status: true,
      maxSlots: true,
      filledSlots: true,
      moneyPaid: true,
      createdById: true,
      assignedToId: true,
      createdAt: true,
      updatedAt: true,
      requests: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              profileImage: true,
              address: true,
              role: true,
              workLocation: true,
              joiningDate: true,
              leavingDate: true,
              employmentType: true,
              experience: true,
              phoneNumber: true,
            },
          },
        },
      },
    },
  });

  if (!shift) {
    throw new ApiError(400, "Shift not found");
  }

  return shift;
};

const getMyShiftsByDate = async (createdById: string, dateStr: string) => {
  // Parse and construct start/end of the day in UTC (or local, depending on your app's timezone policy)
  // ⚠️ Adjust timezone handling if your app uses local time (e.g., new Date(`${dateStr}T00:00:00+06:00`) for +06)

  const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
  const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

  const shifts = await prisma.shift.findMany({
    where: {
      createdById,
      date: {
        gte: startOfDay,
        lte: endOfDay,
      },
    },
    orderBy: {
      startTime: 'asc',
    },
    include: {
      assignedTo: {
        select: {
          id: true,
          name: true,
          email: true,
          profileImage: true,
          designation: true,
        },
      },
      requests: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              profileImage: true,
            },
          },
        },
      },
    },
  });

  return shifts;
};

export const ShiftServices = {
  createShift,
  getAllShifts,
  getSingleShift,
  updateShift,
  deleteShift,
  updateShiftStartTimeEndTime,
  shiftStartandEndTime,
  getMyShiftsByDate,
};
