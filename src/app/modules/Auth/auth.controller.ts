import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import { AuthServices } from "./auth.service";
import sendResponse from "../../../shared/sendResponse";
import httpStatus from "http-status";
import { string } from "zod";

const loginUser = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthServices.loginUser(req.body);
  res.cookie("token", result.token, { httpOnly: true });
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message ? result.message : "User logged in successfully",
    data: result,
  });
});
const logoutUser = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id; // auth middleware থেকে আসবে
  const { fcmToken } = req.body; // client থেকে FCM token পাঠাবে

  // FCM token remove করার জন্য service call
  await AuthServices.logoutUser(userId, fcmToken);

  // Clear the token cookie
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User successfully logged out",
    data: null,
  });
});

// get user profile
const getMyProfile = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;

  const result = await AuthServices.getMyProfile(userId);
  sendResponse(res, {
    statusCode: 201,
    message: "User profile retrieved successfully",
    data: result,
  });
});
const getMyShifts = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const result = await AuthServices.getMyShifts(userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Shifts retrieved successfully",
    data: result,
  });
});

const verifyOtp = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthServices.verifyOtp(req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: result.data,
  });
});
// change password
const changePassword = catchAsync(async (req: Request, res: Response) => {
  const userToken = req.headers.authorization;
  const { oldPassword, newPassword } = req.body;

  const result = await AuthServices.changePassword(
    userToken as string,
    newPassword,
    oldPassword
  );
  sendResponse(res, {
    statusCode: 201,
    message: "Password changed successfully",
    data: result,
  });
});

// ──────────────────────────────────────────────────────────────
// NEW: Forgot Password → Send OTP
// ──────────────────────────────────────────────────────────────
const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthServices.forgotPassword(req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: null,
  });
});

// ──────────────────────────────────────────────────────────────
// NEW: Verify Reset OTP
// ──────────────────────────────────────────────────────────────
const verifyResetOtp = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthServices.verifyResetOtp(req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: { resetToken: result.resetToken },
  });
});

// ──────────────────────────────────────────────────────────────
// NEW: Set New Password (after OTP verified)
// ──────────────────────────────────────────────────────────────
const setNewPassword = catchAsync(async (req: Request, res: Response) => {
  const token =
    req.body.resetToken || req.headers.authorization?.split(" ")[1] || "";
  const { password } = req.body;

  if (!token) {
    return sendResponse(res, {
      statusCode: httpStatus.BAD_REQUEST,
      message: "Reset token is required",
      data: null,
    });
  }

  const result = await AuthServices.setNewPassword(token, { password });
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: null,
  });
});
const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const token = req.headers.authorization || "";

  await AuthServices.resetPassword(token, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Password Reset!",
    data: null,
  });
});

const resendOtp = catchAsync(async (req, res) => {
  const { email } = req.body;
  const result = await AuthServices.resendOtp(email);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: result.message,
    data: null,
  });
});
const getManagerShift = catchAsync(async (req, res) => {
  const userId = req.user.id;
  const result = await AuthServices.getManagerShift(userId);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Manager shift retrieved successfully",
    data: result,
  });
});

const toggleFcmToken = catchAsync(async (req, res) => {
  const userId = req.user.id;

  const { fcmToken, isSave } = req.body;

  const result = await AuthServices.toggleFcmToken(userId, fcmToken, isSave);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: `FCM token ${isSave ? "added" : "removed"} successfully`,
    data: result,
  });
});

const deleteMyAccount = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user.id;
  const { password } = req.body; // Optional: require password confirmation

  const result = await AuthServices.deleteMyAccount(userId, password);

  // Clear cookie on successful deletion
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  });

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Account deleted successfully. We're sad to see you go!",
    data: result,
  });
});

export const AuthController = {
  loginUser,
  logoutUser,
  getMyProfile,
  verifyOtp,
  changePassword,
  forgotPassword,
  resetPassword,
  verifyResetOtp,
  setNewPassword,
  resendOtp,
  getMyShifts,
  getManagerShift,
  toggleFcmToken,
  deleteMyAccount,
};
