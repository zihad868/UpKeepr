import {
  Shift,
  ShiftRequestStatus,
  ShiftStatus,
  UserRole,
} from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";

import {
  scheduleShiftAlerts,
  removeShiftAlerts,
} from "../../../utils/AutomatedAlertSystem/alert.service";
import { TShiftPayload } from "./shift.interface";
import httpStatus from "http-status";
import { NotificationServices } from "../Notification/notification.service";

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
    include: {
      requests: true, // keep full request data
      _count: {
        select: {
          requests: true, // count number of requests
        },
      },
    },
  });
  // console.log(shifts);dadasdasd
  // console.log(shifts);dadas
  // console.log(shifts);dadas

  // Add totalRequests field in response
  const formattedShifts = shifts.map((shift) => ({
    ...shift,
    totalRequests: shift._count.requests,
  }));

  return {
    meta: {
      page: Number(page),
      limit: Number(limit),
      totalCount,
      totalPages: Math.ceil(totalCount / Number(limit)),
    },
    data: formattedShifts,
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
const cancelShift = async (
  shiftId: string,
  userId: string,
  userRole: UserRole,
  reason?: string
) => {
  return await prisma.$transaction(async (tx) => {
    // 1. Fetch shift with relations
    const shift = await tx.shift.findUnique({
      where: { id: shiftId },
      include: {
        createdBy: true,
        assignedTo: true,
        requests: {
          where: {
            status: ShiftRequestStatus.PENDING || ShiftRequestStatus.APPROVED,
          },
          include: {
            user: true,
          },
        },
      },
    });

    if (!shift) {
      throw new ApiError(httpStatus.NOT_FOUND, "Shift not found");
    }

    // 2. Prevent cancelling already completed shifts
    if (shift.status === ShiftStatus.COMPLETED) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "Cannot cancel a completed shift"
      );
    }

    // 3. Prevent cancelling already cancelled shifts
    if (shift.status === ShiftStatus.CANCELLED) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "This shift is already cancelled"
      );
    }

    // 4. Role-based authorization
    if (userRole === UserRole.PROFESSIONAL) {
      // Professional can only cancel their assigned shifts
      if (shift.assignedToId !== userId) {
        throw new ApiError(
          httpStatus.FORBIDDEN,
          "You are not assigned to this shift"
        );
      }

      // Professional cannot cancel if shift has already started (WORKING)
      if (shift.status === ShiftStatus.WORKING) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Cannot cancel a shift that has already started. Please contact your manager."
        );
      }

      // Professional cancellation - notify manager
      await NotificationServices.createNotification(
        tx,
        shift.createdById,
        shiftId,
        "CANCELLED_SHIFT",
        shift.createdBy.fcmTokens || [],
        shift.createdById
      );

      // Remove scheduled alerts since shift is being cancelled
      try {
        await removeShiftAlerts(shiftId);
        console.log(`Removed shift alerts for cancelled shift ${shiftId}`);
      } catch (error) {
        console.error(`Failed to remove shift alerts for ${shiftId}:`, error);
      }

      // Update shift: remove assignment and set back to OPEN
      const cancelledShift = await tx.shift.update({
        where: { id: shiftId },
        data: {
          status: ShiftStatus.OPEN,
          assignedToId: null,
          filledSlots: 0,
          alertsScheduled: false, // Reset alert scheduling flag
          description: reason
            ? `${
                shift.description || ""
              }\n\n[Professional Cancellation] Reason: ${reason}`.trim()
            : shift.description,
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      // Update the approved shift request back to CANCELLED
      await tx.shiftRequest.updateMany({
        where: {
          shiftId,
          userId,
          status: ShiftRequestStatus.APPROVED,
        },
        data: {
          status: ShiftRequestStatus.CANCELLED,
          respondedAt: new Date(),
        },
      });

      return {
        shift: cancelledShift,
        cancelledBy: "PROFESSIONAL",
        notifiedManager: true,
      };
    }

    // 5. MANAGER/SUPER_ADMIN cancellation
    else if (
      userRole === UserRole.MANAGER ||
      userRole === UserRole.SUPER_ADMIN
    ) {
      // Manager can only cancel their own created shifts
      if (shift.createdById !== userId) {
        throw new ApiError(
          httpStatus.FORBIDDEN,
          "You can only cancel shifts that you created"
        );
      }

      // Notify assigned professional if shift was filled/working
      if (shift.assignedToId && shift.assignedTo) {
        await NotificationServices.createNotification(
          tx,
          shift.assignedToId,
          shiftId,
          "SHIFT_CANCELLED_BY_MANAGER",
          shift.assignedTo.fcmTokens || []
        );
      }

      // Reject all pending shift requests
      if (shift.requests.length > 0) {
        await tx.shiftRequest.updateMany({
          where: {
            shiftId,
            status: ShiftRequestStatus.PENDING,
          },
          data: {
            status: ShiftRequestStatus.REJECTED,
            respondedAt: new Date(),
          },
        });

        // Notify each user whose request was rejected
        for (const request of shift.requests) {
          await NotificationServices.createNotification(
            tx,
            request.userId,
            shiftId,
            "SHIFT_REQUEST_REJECTED",
            request.user.fcmTokens || []
          );
        }
      }

      // Update approved request to CANCELLED if exists
      if (shift.assignedToId) {
        await tx.shiftRequest.updateMany({
          where: {
            shiftId,
            userId: shift.assignedToId,
            status: ShiftRequestStatus.APPROVED,
          },
          data: {
            status: ShiftRequestStatus.CANCELLED,
            respondedAt: new Date(),
          },
        });
      }

      // Remove scheduled alerts since shift is being cancelled
      try {
        await removeShiftAlerts(shiftId);
        console.log(`Removed shift alerts for cancelled shift ${shiftId}`);
      } catch (error) {
        console.error(`Failed to remove shift alerts for ${shiftId}:`, error);
      }

      // Update shift status to CANCELLED
      const cancelledShift = await tx.shift.update({
        where: { id: shiftId },
        data: {
          status: ShiftStatus.CANCELLED,
          assignedToId: null,
          filledSlots: 0,
          alertsScheduled: false, // Reset alert scheduling flag
          description: reason
            ? `${
                shift.description || ""
              }\n\n[Manager Cancellation] Reason: ${reason}`.trim()
            : shift.description,
        },
        include: {
          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      return {
        shift: cancelledShift,
        cancelledBy: "MANAGER",
        notifiedProfessional: shift.assignedToId ? true : false,
        rejectedRequests: shift.requests.length,
      };
    }

    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to cancel this shift"
    );
  });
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

  // Fetch user to check role
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // Authorization: Only assigned user OR manager can update start/end time
  const isAssignedProfessional = existingShift.assignedToId === userId;
  const isManager = user.role === UserRole.MANAGER;
  const isShiftCreator = existingShift.createdById === userId;

  if (!isAssignedProfessional && !isManager) {
    throw new ApiError(403, "You are not authorized to update this shift");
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

    // If manager is starting shift, allow past start times (for real-world scenarios)
    if (!isManager && newStartTime < new Date()) {
      throw new ApiError(400, "Start time cannot be in the past");
    }

    updateData.startTime = newStartTime;

    // Shift start hole status WORKING hobe
    if (
      existingShift.status === ShiftStatus.OPEN ||
      existingShift.status === ShiftStatus.FILLED
    ) {
      newStatus = ShiftStatus.WORKING;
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

    // For managers, allow some flexibility in end time validation
    if (!isManager && newEndTime <= effectiveStartTime) {
      throw new ApiError(400, "End time must be after start time");
    }

    // Additional check for managers - end time should be reasonable
    if (isManager && newEndTime <= effectiveStartTime) {
      throw new ApiError(400, "End time must be after start time");
    }

    updateData.endTime = newEndTime;
    newStatus = ShiftStatus.COMPLETED; // ✅ Shift end hole COMPLETED
  }

  // === UPDATE STATUS ONLY IF CHANGED ===
  if (newStatus !== existingShift.status) {
    updateData.status = newStatus;
  }

  // === CREATE ALERT NOTIFICATION IF MANAGER IS ACTING ON BEHALF ===
  if (isManager && !isAssignedProfessional && (startTime || endTime)) {
    const actionType =
      startTime && endTime
        ? "started and ended"
        : startTime
        ? "started"
        : "ended";

    await prisma.alertNotification.create({
      data: {
        managerId: userId,
        professionalId: existingShift.assignedToId!, // This should exist if we're updating time
        shiftId: id,
        note: `Manager ${actionType} shift on behalf of professional. Start: ${
          startTime || existingShift.startTime
        }, End: ${endTime || existingShift.endTime}`,
      },
    });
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

const ProfessionalAssignShifts = async (assignedToId: string, query: any) => {
  const { page = 1, limit = 10, date } = query;

  const whereConditions: any = {};

  whereConditions.assignedToId = assignedToId;

  const startOfDay = new Date(`${date}T00:00:00.000Z`);
  const endOfDay = new Date(`${date}T23:59:59.999Z`);

  if (date) {
    whereConditions.date = {
      gte: startOfDay,
      lte: endOfDay,
    };
  }

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const shifts = await prisma.shift.findMany({
    where: whereConditions,
    orderBy: {
      startTime: "asc",
    },
    skip,
    take,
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
  cancelShift,
  ProfessionalAssignShifts,
};
