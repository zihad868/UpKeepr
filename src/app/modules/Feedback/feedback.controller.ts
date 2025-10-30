import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { FeedbackServices } from "./feedback.service"

const createFeedback = catchAsync(async (req, res) => {
  const userId = req.user.id
  const feedback = await FeedbackServices.createFeedback({
    ...req.body,
    userId
  })

  sendResponse(res, {
    statusCode: 200,
    message: "Feedback created successfully",
    data: feedback,
  })
})

const getAllFeedbacks = catchAsync(async (req, res) => {
  const feedbacks = await FeedbackServices.getAllFeedbacks(req.query)

  sendResponse(res, {
    statusCode: 200,
    message: "Feedbacks retrieved successfully",
    data: feedbacks,
  })
})

const getSingleFeedback = catchAsync(async (req, res) => {
  const feedback = await FeedbackServices.getSingleFeedback(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "Feedback retrieved successfully",
    data: feedback,
  })
})

const updateFeedback = catchAsync(async (req, res) => {
  const feedback = await FeedbackServices.updateFeedback(req.params.id, req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "Feedback updated successfully",
    data: feedback,
  })
})

const deleteFeedback = catchAsync(async (req, res) => {
  const feedback = await FeedbackServices.deleteFeedback(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "Feedback deleted successfully",
    data: feedback,
  })
})

export const FeedbackControllers = {
  createFeedback,
  getAllFeedbacks,
  getSingleFeedback,
  updateFeedback,
  deleteFeedback,
}
