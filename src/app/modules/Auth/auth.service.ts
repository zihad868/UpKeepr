import { Secret } from "jsonwebtoken";
import config from "../../../config";
import { jwtHelpers } from "../../../helpers/jwtHelpers";
import prisma from "../../../shared/prisma";
import * as bcrypt from "bcrypt";
import ApiError from "../../../errors/ApiErrors";
import { ShiftRequestStatus, ShiftStatus, UserStatus } from "@prisma/client";
import httpStatus from "http-status";
import { sendEmail } from "../../utils/sendEmail";
import { userService } from "../User/user.services";
import { html } from "../../utils/emailverification";

// user login
const loginUser = async (payload: {
  email: string;
  password: string;
  fcmtoken: string;
}) => {
  const userData = await prisma.user.findUnique({
    where: { email: payload.email },
  });

  if (!userData) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "User not found! with this email " + payload.email
    );
  }

  if (!userData.password) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Password not set for this user."
    );
  }

  const isCorrectPassword = await bcrypt.compare(
    payload.password,
    userData.password
  );
  if (!isCorrectPassword) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Password incorrect!");
  }

  if (!userData.isVerified) {
    await userService.resendOtp(userData.email);
    return {
      message: "Please verify your email. A new OTP has been sent.",
    };
  }

  // -------------------------------------
  // 🟦 Handle FCM Token Storage
  // -------------------------------------
  if (payload.fcmtoken) {
    const alreadyExists = userData.fcmTokens.includes(payload.fcmtoken);
    console.log("==============already exists", alreadyExists);

    if (!alreadyExists) {
      await prisma.user.update({
        where: { id: userData.id },
        data: {
          fcmTokens: {
            push: payload.fcmtoken,
          },
        },
      });
    }
  }
  // -------------------------------------
  // Generate JWT Access Token

  const accessToken = jwtHelpers.generateToken(
    {
      id: userData.id,
      name: userData.name,
      email: userData.email,
      role: userData.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string
  );

  return {
    token: accessToken,
    role: userData.role,
    isVerified: userData.isVerified,
    id: userData.id,
    name: userData.name,
    email: userData.email,
  };
};
// get user profile
const getMyProfile = async (userId: string) => {
  const userProfile = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    include: {
      subscription: true,
    },
  });

  return userProfile;
};

const getMyShifts = async (userId: string) => {
  const [requestedShifts, assignedShifts] = await Promise.all([
    prisma.shiftRequest.findMany({
      where: { userId },
      include: {
        shift: {
          include: {
            createdBy: {
              select: { id: true, name: true, email: true, profileImage: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),

    prisma.shift.findMany({
      where: { assignedToId: userId },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true, profileImage: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  // Create maps to avoid duplicates (request takes priority over direct assignment)
  const appliedMap = new Map();
  const assignedMap = new Map();
  const workingMap = new Map();
  const completedMap = new Map();

  // Process requested shifts first (higher priority)
  requestedShifts.forEach((req) => {
    const shiftData = {
      ...req.shift,
      source: "requested" as const,
      requestStatus: req.status,
      requestedAt: req.requestedAt,
      requestId: req.id,
    };

    if (req.status === ShiftRequestStatus.PENDING) {
      appliedMap.set(req.shift.id, shiftData);
    } else if (
      req.status === ShiftRequestStatus.APPROVED &&
      req.shift.status === ShiftStatus.FILLED
    ) {
      assignedMap.set(req.shift.id, shiftData);
    } else if (
      req.status === ShiftRequestStatus.APPROVED &&
      req.shift.status === ShiftStatus.WORKING
    ) {
      workingMap.set(req.shift.id, shiftData);
    } else if (
      req.status === ShiftRequestStatus.APPROVED &&
      req.shift.status === ShiftStatus.COMPLETED
    ) {
      completedMap.set(req.shift.id, shiftData);
    }
  });

  // Process directly assigned shifts (only if not already in maps)
  assignedShifts.forEach((shift) => {
    const shiftData = {
      ...shift,
      source: "assigned" as const,
      requestStatus: "DIRECTLY_ASSIGNED" as const,
    };

    if (shift.status === ShiftStatus.FILLED && !assignedMap.has(shift.id)) {
      assignedMap.set(shift.id, shiftData);
    } else if (
      shift.status === ShiftStatus.WORKING &&
      !workingMap.has(shift.id)
    ) {
      workingMap.set(shift.id, shiftData);
    } else if (
      shift.status === ShiftStatus.COMPLETED &&
      !completedMap.has(shift.id)
    ) {
      completedMap.set(shift.id, shiftData);
    }
  });

  return {
    applied: Array.from(appliedMap.values()),
    assigned: Array.from(assignedMap.values()),
    working: Array.from(workingMap.values()),
    completed: Array.from(completedMap.values()),
  };
};

const verifyOtp = async (payload: { email: string; otp: number }) => {
  // Fetch user data by email
  const userData = await prisma.user.findUniqueOrThrow({
    where: { email: payload.email },
  });

  // Check if OTP exists and is not expired
  if (!userData.otp || !userData.expiresAt) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "OTP not found or has expired. Please request a new OTP."
    );
  }

  // Verify the OTP and its expiration
  const currentTime = new Date();
  if (userData.otp !== payload.otp || currentTime > userData.expiresAt) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Invalid or expired OTP. Please try again."
    );
  }

  // OTP is valid; allow the user to proceed
  // Optionally clear OTP and expiration after verification
  await prisma.user.update({
    where: { email: payload.email },
    data: { otp: null, expiresAt: null, isVerified: true },
  });
  const accessToken = jwtHelpers.generateToken(
    {
      id: userData.id,
      name: userData.name,
      email: userData.email,
      role: userData.role,
    },
    config.jwt.jwt_secret as Secret,
    config.jwt.expires_in as string
  );
  await sendEmail(
    "👋 Welcome to ShiftCover — Let's Get Started!",
    userData.email,
    `
  <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 20px;">
    <p style="margin-bottom:10px;">Hello ${userData.name},</p>

    <p>Welcome to <strong>ShiftCover</strong>! 🎉</p>
    <p>Your account has been successfully created. We’re excited to have you join our platform.</p>

    <p><strong>Here’s what you can do next:</strong></p>
    <ul>
      <li>Log in to your dashboard to manage your profile and settings</li>
      <li>Explore features designed to simplify scheduling and shift management</li>
      <li>Stay updated with notifications and team updates</li>
    </ul>

    <p>If you have any questions or need assistance, feel free to contact us at 
      <a href="mailto:support@shiftcover.com" style="color: #007bff; text-decoration: none;">support@shiftcover.com</a>.
    </p>

    <p>We’re glad to have you with us and look forward to supporting your team’s workflow 🚀</p>

    <p style="margin-top:10px; margin-bottom:10px;">Kind regards,</p>
    <p>The ShiftCover Team</p>
  </div>
  `
  );

  return {
    message: "OTP verified successfully.",
    data: {
      role: userData.role,
      isVerified: userData.isVerified,
      token: accessToken,
      userId: userData.id,
    },
  };
};

// change password

const changePassword = async (
  userToken: string,
  newPassword: string,
  oldPassword: string
) => {
  const decodedToken = jwtHelpers.verifyToken(
    userToken,
    config.jwt.jwt_secret!
  );

  const user = await prisma.user.findUnique({
    where: { id: decodedToken?.id },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const isPasswordValid = await bcrypt.compare(oldPassword, user?.password);

  if (!isPasswordValid) {
    throw new ApiError(401, "Incorrect old password");
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12);

  const result = await prisma.user.update({
    where: {
      id: decodedToken.id,
    },
    data: {
      password: hashedPassword,
    },
  });
  return { message: "Password changed successfully" };
};

// ---------- 1. Request OTP for password reset ----------
const forgotPassword = async (payload: { email: string }) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { email: payload.email },
  });

  // Generate a fresh OTP
  const otp = Math.floor(100000 + Math.random() * 900000); // 6-digit

  // Store OTP + expiry (15 min)
  await prisma.user.update({
    where: { email: payload.email },
    data: {
      otp,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
  });

  // Send OTP email (reuse the same HTML you use for sign-up)
  await sendEmail("Password Reset – Verify OTP", user.email, html(otp));

  return { message: "OTP sent to your email. Please verify to continue." };
};

// ---------- 2. Verify the OTP ----------
const verifyResetOtp = async (payload: { email: string; otp: number }) => {
  const user = await prisma.user.findUniqueOrThrow({
    where: { email: payload.email },
  });

  // OTP missing / expired
  if (!user.otp || !user.expiresAt) {
    throw new ApiError(httpStatus.BAD_REQUEST, "No OTP request found.");
  }

  const now = new Date();
  if (user.otp !== payload.otp || now > user.expiresAt) {
    // Clear stale OTP
    await prisma.user.update({
      where: { email: payload.email },
      data: { otp: null, expiresAt: null },
    });
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid or expired OTP.");
  }

  // OTP is valid → clear it (so it can't be reused)
  await prisma.user.update({
    where: { email: payload.email },
    data: { otp: null, expiresAt: null },
  });

  // Issue a **short-lived** JWT that will be required for the next step
  const resetToken = jwtHelpers.generateToken(
    { id: user.id, email: user.email, purpose: "password-reset" },
    config.jwt.reset_pass_secret as Secret,
    "10m" // 10 minutes – enough to set new password
  );

  return {
    message: "OTP verified. You may now set a new password.",
    resetToken,
  };
};

// ---------- 3. Set new password (after OTP verified) ----------
const setNewPassword = async (token: string, payload: { password: string }) => {
  // Verify the short-lived reset token
  const decoded = jwtHelpers.verifyToken(
    token,
    config.jwt.reset_pass_secret as Secret
  );

  if (!decoded || decoded.purpose !== "password-reset") {
    throw new ApiError(httpStatus.FORBIDDEN, "Invalid reset token.");
  }

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: decoded.id },
  });

  // Hash new password
  const hashed = await bcrypt.hash(
    payload.password,
    Number(config.bcrypt_salt_rounds) || 12
  );

  // Update DB
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed },
  });

  return { message: "Password reset successfully." };
};

// reset password
const resetPassword = async (token: string, payload: { password: string }) => {
  const isValidToken = jwtHelpers.verifyToken(
    token,
    config.jwt.reset_pass_secret as Secret
  );

  if (!isValidToken) {
    throw new ApiError(httpStatus.FORBIDDEN, "Forbidden!");
  }

  const userData = await prisma.user.findUniqueOrThrow({
    where: {
      id: isValidToken.id,
    },
  });

  // hash password
  const password = await bcrypt.hash(payload.password, 12);

  // update into database
  await prisma.user.update({
    where: {
      id: userData.id,
    },
    data: {
      password,
    },
  });
  return { message: "Password reset successfully" };
};
const resendOtp = async (email: string) => {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  // Check if user is already verified
  if (user.isVerified) {
    throw new ApiError(httpStatus.BAD_REQUEST, "User is already verified");
  }

  // Regenerate OTP
  const newOtp = Math.floor(100000 + Math.random() * 900000);

  // Update OTP and expiry time in the database
  const updatedUser = await prisma.user.update({
    where: { email },
    data: {
      otp: newOtp,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes
    },
  });

  if (!updatedUser) {
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to update OTP"
    );
  }

  // Send OTP email
  try {
    await sendEmail(
      "Verify Your Email Address",
      updatedUser.email,
      html(newOtp)
    );
  } catch (emailError) {
    console.error("Failed to send OTP email:", emailError);
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to send OTP email"
    );
  }

  return { message: "OTP has been resent to your email" };
};

const getManagerShift = async (userId: string) => {
  const shifts = await prisma.shift.findMany({
    where: {
      createdById: userId,
    },
    include: {
      assignedTo: {
        select: { id: true, name: true, email: true },
      },
      createdBy: {
        select: { id: true, name: true, email: true },
      },
    },
  });

  return shifts;
};
const logoutUser = async (userId: string, fcmToken?: string) => {
  // Find the user
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { fcmTokens: true },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  // If fcmToken is provided, remove only that specific token
  let updatedTokens: string[] = user.fcmTokens;

  if (fcmToken) {
    // Remove only the current device's FCM token
    updatedTokens = user.fcmTokens.filter((token) => token !== fcmToken);
    console.log(`Removing FCM token for user ${userId}`);
  }

  // Update the user's FCM tokens in database
  await prisma.user.update({
    where: { id: userId },
    data: {
      fcmTokens: updatedTokens,
    },
  });

  return {
    message: "Logged out successfully",
  };
};

const toggleFcmToken = async (
  userId: string,
  fcmToken: string,
  isSave: boolean
) => {
  // Find the user
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { fcmTokens: true },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  let updatedTokens = [...user.fcmTokens];

  // Remove FCM token
  if (!isSave) {
    updatedTokens = updatedTokens.filter((token) => token !== fcmToken);
  }

  // Add FCM token
  if (isSave) {
    // Prevent duplicate tokens
    if (!updatedTokens.includes(fcmToken)) {
      updatedTokens.push(fcmToken);
    }
  }

  // Update user token list
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: { fcmTokens: updatedTokens },
    select: { id: true, fcmTokens: true },
  });

  return { updatedUser, isSave };
};

const deleteMyAccount = async (userId: string, password?: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ApiError(httpStatus.NOT_FOUND, "User not found");

  if (password) {
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) throw new ApiError(httpStatus.UNAUTHORIZED, "Incorrect password");
  }

  await prisma.$transaction([
    prisma.shiftRequest.deleteMany({ where: { userId } }),
    prisma.notification.deleteMany({ where: { userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);

  return { success: true };
};

export const AuthServices = {
  loginUser,
  getMyProfile,
  verifyOtp,
  verifyResetOtp,
  setNewPassword,
  changePassword,
  forgotPassword,
  resetPassword,
  resendOtp,

  getMyShifts,
  getManagerShift,
  logoutUser,
  toggleFcmToken,
  deleteMyAccount
};
