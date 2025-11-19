import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { UserSubscriptionServices } from "./userSubscription.service"

const createUserSubscription = catchAsync(async (req, res) => {
  const userSubscription = await UserSubscriptionServices.createUserSubscription(req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "UserSubscription created successfully",
    data: userSubscription,
  })
})

const getAllUserSubscriptions = catchAsync(async (req, res) => {
  const userSubscriptions = await UserSubscriptionServices.getAllUserSubscriptions(req.query)

  sendResponse(res, {
    statusCode: 200,
    message: "UserSubscriptions retrieved successfully",
    data: userSubscriptions,
  })
})

const getSingleUserSubscription = catchAsync(async (req, res) => {
  const userSubscription = await UserSubscriptionServices.getSingleUserSubscription(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "UserSubscription retrieved successfully",
    data: userSubscription,
  })
})

const updateUserSubscription = catchAsync(async (req, res) => {
  const userSubscription = await UserSubscriptionServices.updateUserSubscription(req.params.id, req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "UserSubscription updated successfully",
    data: userSubscription,
  })
})

const deleteUserSubscription = catchAsync(async (req, res) => {
  const userSubscription = await UserSubscriptionServices.deleteUserSubscription(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "UserSubscription deleted successfully",
    data: userSubscription,
  })
})

export const UserSubscriptionControllers = {
  createUserSubscription,
  getAllUserSubscriptions,
  getSingleUserSubscription,
  updateUserSubscription,
  deleteUserSubscription,
}
