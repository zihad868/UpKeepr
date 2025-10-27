import { ShiftRequest } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors"

const createShiftRequest = async (payload: ShiftRequest) => {
  const shiftRequest = await prisma.shiftRequest.create({
    data: payload,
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

const updateShiftRequest = async (id: string, payload: Partial<ShiftRequest>) => {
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

export const ShiftRequestServices = {
  createShiftRequest,
  getAllShiftRequests,
  getSingleShiftRequest,
  updateShiftRequest,
  deleteShiftRequest,
};