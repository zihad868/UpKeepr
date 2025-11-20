import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import { IPurchaseSubscription } from "../Subscription-package/subscription.interface";

const purchaseSubscription = async (data: IPurchaseSubscription) => {
  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: data.userId },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  // Check if package exists
  const package_ = await prisma.subcriptionPackage.findUnique({
    where: { id: data.packageId },
  });

  if (!package_) {
    throw new ApiError(httpStatus.NOT_FOUND, "Package not found");
  }

  // Check if user has active subscription
  const activeSubscription = await prisma.userSubscription.findFirst({
    where: {
      userId: data.userId,
      isActive: true,
      endDate: { gte: new Date() },
    },
  });

  if (activeSubscription) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "You already have an active subscription. Please wait until it expires."
    );
  }

  // Calculate end date based on package expiry days
  const startDate = new Date();
  const endDate = new Date();
  
  if (package_.expiryDays) {
    endDate.setDate(endDate.getDate() + package_.expiryDays);
  } else {
    // Default to 30 days if not specified
    endDate.setDate(endDate.getDate() + 30);
  }

  // Create subscription
  const subscription = await prisma.userSubscription.create({
    data: {
      userId: data.userId,
      packageId: data.packageId,
      paymentId: data.paymentId,
      startDate,
      endDate,
      isActive: true,
    },
    include: {
      package: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });

  // TODO: Integrate payment gateway here
  // TODO: Send confirmation email

  return subscription;
};

const getUserSubscriptions = async (userId: string) => {
  const subscriptions = await prisma.userSubscription.findMany({
    where: { userId },
    include: {
      package: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return subscriptions;
};

const getActiveSubscription = async (userId: string) => {
  const subscription = await prisma.userSubscription.findFirst({
    where: {
      userId,
      isActive: true,
      endDate: { gte: new Date() },
    },
    include: {
      package: true,
    },
  });

  return subscription;
};

const cancelSubscription = async (subscriptionId: string, userId: string) => {
  const subscription = await prisma.userSubscription.findUnique({
    where: { id: subscriptionId },
  });

  if (!subscription) {
    throw new ApiError(httpStatus.NOT_FOUND, "Subscription not found");
  }

  // Check if subscription belongs to user
  if (subscription.userId !== userId) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to cancel this subscription"
    );
  }

  if (!subscription.isActive) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Subscription is already inactive"
    );
  }

  const updatedSubscription = await prisma.userSubscription.update({
    where: { id: subscriptionId },
    data: {
      isActive: false,
      endDate: new Date(), // End immediately
    },
    include: {
      package: true,
    },
  });

  return updatedSubscription;
};

// Admin: Get all subscriptions with filters
const getAllSubscriptions = async (filters?: {
  userId?: string;
  packageId?: string;
  isActive?: boolean;
}) => {
  const where: any = {};

  if (filters?.userId) where.userId = filters.userId;
  if (filters?.packageId) where.packageId = filters.packageId;
  if (filters?.isActive !== undefined) where.isActive = filters.isActive;

  const subscriptions = await prisma.userSubscription.findMany({
    where,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
      package: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return subscriptions;
};

// Cron job: Auto-deactivate expired subscriptions
const deactivateExpiredSubscriptions = async () => {
  const expiredSubscriptions = await prisma.userSubscription.updateMany({
    where: {
      isActive: true,
      endDate: { lt: new Date() },
    },
    data: {
      isActive: false,
    },
  });

  console.log(
    `✅ Deactivated ${expiredSubscriptions.count} expired subscriptions`
  );

  return expiredSubscriptions;
};

export const userSubscriptionService = {
  purchaseSubscription,
  getUserSubscriptions,
  getActiveSubscription,
  cancelSubscription,
  getAllSubscriptions,
  deactivateExpiredSubscriptions,
};