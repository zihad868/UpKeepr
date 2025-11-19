import { UserSubscription } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors"

const createUserSubscription = async (payload: UserSubscription) => {
  const userSubscription = await prisma.userSubscription.create({
    data: payload,
  });
  return userSubscription;
};

const getAllUserSubscriptions = async (query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  const totalCount = await prisma.userSubscription.count({
    where: whereConditions,
  });

  const userSubscriptions = await prisma.userSubscription.findMany({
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
    data: userSubscriptions,
  };
};

const getSingleUserSubscription = async (id: string) => {
  const userSubscription = await prisma.userSubscription.findUnique({
    where: {
      id,
    },
  });

  if (!userSubscription) {
    throw new ApiError(400, "UserSubscription not found");
  }

  return userSubscription;
};

const updateUserSubscription = async (id: string, payload: Partial<UserSubscription>) => {
  const userSubscription = await prisma.userSubscription.update({
    where: {
      id,
    },
    data: payload,
  });

  return userSubscription;
};

const deleteUserSubscription = async (id: string) => {
  const userSubscription = await prisma.userSubscription.findUnique({
    where: {
      id,
    },
  });

  if (!userSubscription) {
    throw new ApiError(400, "UserSubscription not found");
  }

  await prisma.userSubscription.delete({
    where: {
      id,
    },
  });

  return userSubscription;
};

export const UserSubscriptionServices = {
  createUserSubscription,
  getAllUserSubscriptions,
  getSingleUserSubscription,
  updateUserSubscription,
  deleteUserSubscription,
};