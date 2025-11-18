import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { ShiftRequestServices } from "./shiftRequest.service";
import { jwtHelpers } from "../../../helpers/jwtHelpers";
import config from "../../../config";

const createShiftRequest = catchAsync(async (req, res) => {
  const userId = req.user.id;

  const payload = {
    ...req.body,
    userId,
  };

  const shiftRequest = await ShiftRequestServices.createShiftRequest(payload);

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest created successfully",
    data: shiftRequest,
  });
});

const getAllShiftRequests = catchAsync(async (req, res) => {
  const shiftRequests = await ShiftRequestServices.getAllShiftRequests(
    req.query
  );

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequests retrieved successfully",
    data: shiftRequests,
  });
});

const getSingleShiftRequest = catchAsync(async (req, res) => {
  const shiftRequest = await ShiftRequestServices.getSingleShiftRequest(
    req.params.id
  );

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest retrieved successfully",
    data: shiftRequest,
  });
});
const getMyShiftRequests = catchAsync(async (req, res) => {
  const userId = req.user.id;
  const shiftRequests = await ShiftRequestServices.getMyShiftRequests(userId);
  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequests retrieved successfully",
    data: shiftRequests,
  });
});

const updateShiftRequest = catchAsync(async (req, res) => {
  const shiftRequest = await ShiftRequestServices.updateShiftRequest(
    req.params.id,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest updated successfully",
    data: shiftRequest,
  });
});

const deleteShiftRequest = catchAsync(async (req, res) => {
  const shiftRequest = await ShiftRequestServices.deleteShiftRequest(
    req.params.id
  );

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequest deleted successfully",
    data: shiftRequest,
  });
});

const approveRejectShiftRequest = catchAsync(async (req, res) => {
  const requestId = req.params.requestId;
  const { action } = req.body;

  const result = await ShiftRequestServices.approveRejectShiftRequest(
    requestId,
    action
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: result.data,
  });
});

export const ShiftRequestControllers = {
  createShiftRequest,
  getAllShiftRequests,
  getSingleShiftRequest,
  updateShiftRequest,
  deleteShiftRequest,
  approveRejectShiftRequest,
  getMyShiftRequests,
};
