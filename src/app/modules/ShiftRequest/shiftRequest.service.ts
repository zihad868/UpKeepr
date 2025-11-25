import { ShiftRequest, ShiftRequestStatus, ShiftStatus } from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import { NotificationServices } from "../Notification/notification.service";
import { scheduleShiftAlerts } from "../../../utils/AutomatedAlertSystem/alert.service";

const createShiftRequest = async (payload: ShiftRequest) => {
  const shiftData = await prisma.shift.findUnique({
    where: { id: payload.shiftId },
  });

  if (!shiftData) {
    throw new ApiError(400, "Shift not found");
  }

  const shift = await prisma.shiftRequest.findUnique({
    where: {
      shiftId_userId: { shiftId: payload.shiftId, userId: payload.userId },
    },
  });

  const manager = await prisma.user.findUnique({
    where: { id: shiftData.createdById },
  });

  if (!manager) {
    throw new ApiError(httpStatus.NOT_FOUND, "Manager not found");
  }

  console.log("shift", shift);
  console.log(payload);

  if (shift) {
    throw new ApiError(400, "You have already requested for this shift");
  }

  const shiftRequest = await prisma.$transaction(async (tx) => {
    const shiftRequest = await prisma.shiftRequest.create({
      data: payload,
    });

    // send approval notification
    await NotificationServices.createNotification(
      tx,
      payload.userId,
      payload.shiftId,
      "REQUEST_SHIFT",
      manager.fcmTokens || "",
      manager.id
    );

    return shiftRequest;
  });

  return shiftRequest;
};

const getAllShiftRequests = async (query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  const totalCount = await prisma.shiftRequest.count({
    where: whereConditions,
  });

  const shiftRequests = await prisma.shiftRequest.findMany({
    where: whereConditions,
    skip,
    take,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  return {
    meta: {
      page: Number(page),
      limit: Number(limit),
      totalCount,
      totalPages: Math.ceil(totalCount / Number(limit)),
    },
    data: shiftRequests,
  };
};

const getSingleShiftRequest = async (id: string) => {
  const shiftRequest = await prisma.shiftRequest.findUnique({
    where: {
      id,
    },
  });

  if (!shiftRequest) {
    throw new ApiError(400, "ShiftRequest not found");
  }

  return shiftRequest;
};

const getMyShiftRequests = async (userId: string) => {
  const shiftRequests = await prisma.shiftRequest.findMany({
    where: {
      userId,
    },
  });

  return shiftRequests;
};

const updateShiftRequest = async (
  id: string,
  payload: Partial<ShiftRequest>
) => {
  const shiftRequest = await prisma.shiftRequest.update({
    where: {
      id,
    },
    data: payload,
  });

  return shiftRequest;
};

const deleteShiftRequest = async (id: string) => {
  const shiftRequest = await prisma.shiftRequest.findUnique({
    where: {
      id,
    },
  });

  if (!shiftRequest) {
    throw new ApiError(400, "ShiftRequest not found");
  }

  await prisma.shiftRequest.delete({
    where: {
      id,
    },
  });

  return shiftRequest;
};

const approveRejectShiftRequest = async (
  requestId: string,
  action: "APPROVE" | "REJECT"
) => {
  console.log(requestId, action);

  return await prisma.$transaction(async (tx) => {
    // 1. Get the request with shift details
    const request = await tx.shiftRequest.findUnique({
      where: { id: requestId },
      include: { shift: true, user: true },
    });

    if (!request) {
      throw new ApiError(httpStatus.NOT_FOUND, "Shift request not found");
    }

    if (request.status !== ShiftRequestStatus.PENDING) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        "This request is already processed"
      );
    }

    const shift = request.shift;

    // 2. Handle APPROVE
    if (action === "APPROVE") {
      // Update shift: assign user + increment filled slots
      await tx.shift.update({
        where: { id: shift.id },
        data: {
          assignedToId: request.userId,
          filledSlots: { increment: 1 },
          status: ShiftStatus.FILLED, // Update the shift status to WORKING
          alertsScheduled: true, // Mark as scheduled to prevent duplicate scheduling
        },
      });

      // Update request
      await tx.shiftRequest.update({
        where: { id: requestId },
        data: {
          status: ShiftRequestStatus.APPROVED,
          respondedAt: new Date(),
        },
      });

      // send approval notification
      await NotificationServices.createNotification(
        tx,
        request.userId,
        shift.id,
        "SHIFT_REQUEST_APPROVED",
        request.user.fcmTokens || ""
      );

      // Schedule automated shift alerts (15 min after start, then every 2 hours)
      try {
        await scheduleShiftAlerts(shift.id);
        console.log(`Shift alerts scheduled for shift ${shift.id}`);
      } catch (error) {
        console.error(`Failed to schedule shift alerts for ${shift.id}:`, error);
        // Don't fail the approval if scheduling fails
      }

      return {
        message: "Shift request approved successfully",
        data: {
          requestId,
          status: ShiftRequestStatus.APPROVED,
          assignedTo: request.userId,
        },
      };
    }

    // 3. Handle REJECT
    if (action === "REJECT") {
      await tx.shiftRequest.update({
        where: { id: requestId },
        data: {
          status: ShiftRequestStatus.REJECTED,
          respondedAt: new Date(),
        },
      });

      // send approval notification
      await NotificationServices.createNotification(
        tx,
        request.userId,
        shift.id,
        "SHIFT_REQUEST_REJECTED",
        request.user.fcmTokens || ""
      );

      return {
        message: "Shift request rejected",
        data: { requestId, status: ShiftRequestStatus.REJECTED },
      };
    }

    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Invalid action. Use APPROVE or REJECT"
    );
  });
};

export const ShiftRequestServices = {
  createShiftRequest,
  getAllShiftRequests,
  getSingleShiftRequest,
  updateShiftRequest,
  deleteShiftRequest,
  approveRejectShiftRequest,
  getMyShiftRequests,
};
