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

export const notificationController = {
  getProfessionalNotifications,
};
