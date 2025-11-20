import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import { userSubscriptionService } from "./user-subscription.service";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";

const purchaseSubscriptionController = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user?.id; // From auth middleware
    const { packageId, paymentId } = req.body;

    const result = await userSubscriptionService.purchaseSubscription({
      userId,
      packageId,
      paymentId,
    });

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      message: "Subscription purchased successfully",
      data: result,
    });
  }
);

const getUserSubscriptionsController = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user?.id; // From auth middleware

    const result = await userSubscriptionService.getUserSubscriptions(userId);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: "Subscriptions retrieved successfully",
      data: result,
    });
  }
);

const getActiveSubscriptionController = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user?.id; // From auth middleware

    const result = await userSubscriptionService.getActiveSubscription(userId);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: result
        ? "Active subscription found"
        : "No active subscription found",
      data: result,
    });
  }
);

const cancelSubscriptionController = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user?.id; // From auth middleware
    const { id } = req.params;

    const result = await userSubscriptionService.cancelSubscription(id, userId);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: "Subscription cancelled successfully",
      data: result,
    });
  }
);

const getAllSubscriptionsController = catchAsync(
  async (req: Request, res: Response) => {
    const { userId, packageId, isActive } = req.query;

    const filters = {
      userId: userId as string,
      packageId: packageId as string,
      isActive: isActive === "true" ? true : isActive === "false" ? false : undefined,
    };

    const result = await userSubscriptionService.getAllSubscriptions(filters);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: "All subscriptions retrieved successfully",
      data: result,
    });
  }
);


export const userSubscriptionController = {
  purchaseSubscriptionController,
  getUserSubscriptionsController,
  getActiveSubscriptionController,
  cancelSubscriptionController,
  getAllSubscriptionsController,
};