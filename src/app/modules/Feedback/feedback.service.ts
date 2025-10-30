import { Feedback } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors"

const createFeedback = async (payload: Feedback) => {
  const feedback = await prisma.feedback.create({
    data: payload,
  });
  return feedback;
};

const getAllFeedbacks = async (query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  const totalCount = await prisma.feedback.count({
    where: whereConditions,
  });

  const feedbacks = await prisma.feedback.findMany({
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
    data: feedbacks,
  };
};

const getSingleFeedback = async (id: string) => {
  const feedback = await prisma.feedback.findUnique({
    where: {
      id,
    },
  });

  if (!feedback) {
    throw new ApiError(400, "Feedback not found");
  }

  return feedback;
};

const updateFeedback = async (id: string, payload: Partial<Feedback>) => {
  const feedback = await prisma.feedback.update({
    where: {
      id,
    },
    data: payload,
  });

  return feedback;
};

const deleteFeedback = async (id: string) => {
  const feedback = await prisma.feedback.findUnique({
    where: {
      id,
    },
  });

  if (!feedback) {
    throw new ApiError(400, "Feedback not found");
  }

  await prisma.feedback.delete({
    where: {
      id,
    },
  });

  return feedback;
};

export const FeedbackServices = {
  createFeedback,
  getAllFeedbacks,
  getSingleFeedback,
  updateFeedback,
  deleteFeedback,
};