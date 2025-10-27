import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { ShiftRequestServices } from "./shiftRequest.service"

const createShiftRequest = catchAsync(async (req, res) => {
  const shiftRequest = await ShiftRequestServices.createShiftRequest(req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest created successfully",
    data: shiftRequest,
  })
})

const getAllShiftRequests = catchAsync(async (req, res) => {
  const shiftRequests = await ShiftRequestServices.getAllShiftRequests(req.query)

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequests retrieved successfully",
    data: shiftRequests,
  })
})

const getSingleShiftRequest = catchAsync(async (req, res) => {
  const shiftRequest = await ShiftRequestServices.getSingleShiftRequest(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest retrieved successfully",
    data: shiftRequest,
  })
})

const updateShiftRequest = catchAsync(async (req, res) => {
  const shiftRequest = await ShiftRequestServices.updateShiftRequest(req.params.id, req.body)

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest updated successfully",
    data: shiftRequest,
  })
})

const deleteShiftRequest = catchAsync(async (req, res) => {
  const shiftRequest = await ShiftRequestServices.deleteShiftRequest(req.params.id)

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest deleted successfully",
    data: shiftRequest,
  })
})

export const ShiftRequestControllers = {
  createShiftRequest,
  getAllShiftRequests,
  getSingleShiftRequest,
  updateShiftRequest,
  deleteShiftRequest,
}
