import { Subscription } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors"

const createSubscription = async (payload: Subscription) => {
  const subscription = await prisma.subscription.create({
    data: payload,
  });
  return subscription;
};

const getAllSubscriptions = async (query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  const totalCount = await prisma.subscription.count({
    where: whereConditions,
  });

  const subscriptions = await prisma.subscription.findMany({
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
    data: subscriptions,
  };
};

const getSingleSubscription = async (id: string) => {
  const subscription = await prisma.subscription.findUnique({
    where: {
      id,
    },
  });

  if (!subscription) {
    throw new ApiError(400, "Subscription not found");
  }

  return subscription;
};

const updateSubscription = async (id: string, payload: Partial<Subscription>) => {
  const subscription = await prisma.subscription.update({
    where: {
      id,
    },
    data: payload,
  });

  return subscription;
};

const deleteSubscription = async (id: string) => {
  const subscription = await prisma.subscription.findUnique({
    where: {
      id,
    },
  });

  if (!subscription) {
    throw new ApiError(400, "Subscription not found");
  }

  await prisma.subscription.delete({
    where: {
      id,
    },
  });

  return subscription;
};

export const SubscriptionServices = {
  createSubscription,
  getAllSubscriptions,
  getSingleSubscription,
  updateSubscription,
  deleteSubscription,
};