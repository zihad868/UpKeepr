import { Shift } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";

const createShift = async (payload: Shift) => {
  // Check if the user exists
  const userExists = await prisma.user.findUnique({
    where: { id: payload.createdById },
  });

  if (!userExists) {
    throw new ApiError(400, "User not found");
  }

  const shift = await prisma.shift.create({
    data: payload,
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

const updateShift = async (id: string, payload: Partial<Shift>) => {
  const shift = await prisma.shift.update({
    where: {
      id,
    },
    data: payload,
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

export const ShiftServices = {
  createShift,
  getAllShifts,
  getSingleShift,
  updateShift,
  deleteShift,
};
