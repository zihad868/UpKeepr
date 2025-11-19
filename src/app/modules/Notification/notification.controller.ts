import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { NotificationServices } from "./notification.service";

const getProfessionalNotifications = catchAsync(async (req, res) => {
  const userId = req.user.id;

  const shiftRequests = await NotificationServices.getProfessionalNotifications(
    userId,
    req.query
  );

  sendResponse(res, {
    statusCode: 200,
    message: "ShiftRequests retrieved successfully",
    data: shiftRequests,
  });
});

const createAlertNotification = catchAsync(async (req, res) => {
  const professionalId = req.user.id;

  const { managerId, shiftId, note } = req.body;

  const shiftRequests = await NotificationServices.createAlertNotification(
    professionalId,
    managerId,
    shiftId,
    note
  );

  sendResponse(res, {
    statusCode: 200,
    message: "sucessfully send notification",
    data: shiftRequests,
  });
});

const getDiscrepancyNotification = catchAsync(async (req, res) => {
  const managerId = req.user.id;

  const shiftRequests = await NotificationServices.getDiscrepancyNotification(
    managerId,
    req.query
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Discrepancy notification retive sucessfully",
    data: shiftRequests,
  });
});

export const notificationController = {
  getProfessionalNotifications,
  createAlertNotification,
  getDiscrepancyNotification,
};
