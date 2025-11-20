import { Shift, ShiftStatus } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";

import {
  scheduleShiftAlerts,
  removeShiftAlerts,
} from "../../../utils/AutomatedAlertSystem/alert.service";
import { TShiftPayload } from "./shift.interface";
import httpStatus from "http-status";

export const createShift = async (
  createdById: string,
  payload: TShiftPayload
) => {
  const userExists = await prisma.user.findUnique({
    where: { id: createdById },
  });
  if (!userExists) throw new ApiError(httpStatus.NOT_FOUND, "User not found");

  // ---------- 4. Create ----------
  const shift = await prisma.shift.create({
    data: {
      name: payload.name,
      description: payload.description,
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      location: payload.location,
      department: payload.department,
      maxSlots: payload.maxSlots ?? 1,
      moneyPaid: payload.moneyPaid ?? 0,
      createdById: userExists.id,
    },
  });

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

const updateShift = async (id: string, payload: Partial<TShiftPayload>) => {
  // Verify shift exists
  const existingShift = await prisma.shift.findUnique({
    where: { id },
  });
  
  if (!existingShift) {
    throw new ApiError(httpStatus.NOT_FOUND, "Shift not found");
  }

  // Prepare the data object with proper transformations
  const updateData: any = { ...payload };
  
  if (payload.startTime) {
    updateData.startTime = new Date(payload.startTime);
  }
  
  if (payload.endTime) {
    updateData.endTime = new Date(payload.endTime);
  }
  
  if (payload.date) {
    updateData.date = new Date(payload.date);
  }

  const shift = await prisma.shift.update({
    where: { id },
    data: updateData,
  });

  // Rest of your code...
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

    // Optional: Prevent setting start time in the past
    if (newStartTime < new Date()) {
      throw new ApiError(400, "Start time cannot be in the past");
    }

    updateData.startTime = newStartTime;

    // Shift start hole status WORKING hobe
    if (
      existingShift.status === ShiftStatus.OPEN ||
      existingShift.status === ShiftStatus.FILLED
    ) {
      newStatus = ShiftStatus.WORKING; // ✅ FIXED: FILLED theke WORKING kora holo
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
    newStatus = ShiftStatus.COMPLETED; // ✅ Shift end hole COMPLETED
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
      startTime: "asc",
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
