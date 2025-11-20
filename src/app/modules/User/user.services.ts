import {
  ShiftStatus,
  User,
  UserRole
} from "@prisma/client";
import * as bcrypt from "bcrypt";
import httpStatus from "http-status";
import config from "../../../config";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import { html } from "../../utils/emailverification";
import { sendEmail } from "../../utils/sendEmail";
import { IUser } from "./user.interface";

// Create a new user in the database.
const createUserIntoDb = async (payload: Partial<User>) => {
  // ===== Pre-validation (before any DB operation) =====
  if (!payload.password) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Password is required");
  }

  if (!payload.name || !payload.email) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Name and email are required");
  }

  if (!payload.isAgreeTerms) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "You must agree to the terms and conditions"
    );
  }

  if (!payload.isAgreeConsent) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "You must agree to the consent"
    );
  }

  // ===== Check existing user (fast query) =====
  const existingUser = await prisma.user.findUnique({
    where: { email: payload.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new ApiError(
      httpStatus.CONFLICT,
      `User with this email ${payload.email} already exists`
    );
  }

  // ===== Pre-process data (before DB operation) =====
  const hashedPassword = await bcrypt.hash(
    payload.password,
    Number(config.bcrypt_salt_rounds) || 12
  );

  const otp = Math.floor(100000 + Math.random() * 900000);
  const otpExpiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

  // Handle fcmTokens - ensure it's always an array
  let fcmTokensArray: string[] = [];
  if (payload.fcmTokens) {
    if (Array.isArray(payload.fcmTokens)) {
      fcmTokensArray = payload.fcmTokens;
    } else if (typeof payload.fcmTokens === 'string') {
      fcmTokensArray = [payload.fcmTokens];
    }
  }

  // ===== Single fast DB operation (no transaction needed) =====
  const user = await prisma.user.create({
    data: {
      // Required fields
      name: payload.name,
      email: payload.email,
      password: hashedPassword,
      
      // Optional fields with defaults
      role: payload.role || UserRole.PROFESSIONAL,
      phoneNumber: payload.phoneNumber,
      profileImage: payload.profileImage,
      company: payload.company,
      branch: payload.branch,
      experience: payload.experience,
      department: payload.department,
      designation: payload.designation,
      address: payload.address,
      staffCode: payload.staffCode,
      signature: payload.signature,
      workLocation: payload.workLocation,
      employmentType: payload.employmentType,
      joiningDate: payload.joiningDate,
      leavingDate: payload.leavingDate,
      emplyeeId: payload.emplyeeId,
      
      // FCM tokens
      fcmTokens: fcmTokensArray,
      
      // Boolean fields
      haveSmartId: payload.haveSmartId || false,
      isAgreeTerms: payload.isAgreeTerms,
      isAgreeConsent: payload.isAgreeConsent,
      
      // OTP and verification
      otp: otp,
      expiresAt: otpExpiry,
      isVerified: false,
      status: "INACTIVE", // Will become ACTIVE after OTP verification
    },
    select: {
      id: true,
      name: true,
      email: true,
      phoneNumber: true,
      profileImage: true,
      signature: true,
      role: true,
      company: true,
      branch: true,
      experience: true,
      department: true,
      designation: true,
      fcmTokens: true,
      address: true,
      staffCode: true,
      workLocation: true,
      employmentType: true,
      emplyeeId: true,
      joiningDate: true,
      haveSmartId: true,
      isAgreeTerms: true,
      isAgreeConsent: true,
      isVerified: true,
      status: true,
      otp: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  // ===== Send OTP email asynchronously (non-blocking) =====
  sendEmail("Verify Your Email - ShiftCover365", user.email, html(user.otp!))
    .then(() => {
      console.log(`✅ OTP email sent successfully to ${user.email}`);
    })
    .catch((emailError) => {
      console.error(`❌ Failed to send OTP email to ${user.email}:`, emailError);
      // TODO: Implement retry logic or queue system
    });

  // ===== Remove sensitive data from response =====
  const { otp: _, ...userWithoutOtp } = user;

  return userWithoutOtp;
};
// reterive all users from the database also searcing anf filetering
const getUsersFromDb = async (query: any) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  const totalUsers = await prisma.user.count({
    where: whereConditions,
  });

  const users = await prisma.user.findMany({
    where: whereConditions,
    skip: skip,
    take: take,
    orderBy: {
      createdAt: "desc",
    },
  });

  return {
    meta: {
      page,
      limit,
      total: totalUsers,
    },
    data: users,
  };
};

// update profile by user won profile uisng token or email and id
const updateProfile = async (userId: string, payload: User) => {
  console.log(userId);
  console.log(payload);
  // Update the user profile with the new information
  const result = await prisma.user.update({
    where: {
      id: userId,
    },
    data: {
      ...(payload.name && { name: payload.name }),
      ...(payload.profileImage && { profileImage: payload.profileImage }),
      ...(payload.phoneNumber && { phoneNumber: payload.phoneNumber }),
      ...(payload.designation && { designation: payload.designation }),
      ...(payload.experience && { experience: payload.experience }),
      ...(payload.department && { department: payload.department }),
      ...(payload.joiningDate && { joiningDate: payload.joiningDate }),
      ...(payload.workLocation && { workLocation: payload.workLocation }),
      ...(payload.employmentType && { employmentType: payload.employmentType }),
      ...(payload.joiningDate && { joiningDate: payload.joiningDate }),
      ...(payload.leavingDate && { leavingDate: payload.leavingDate }),
      ...(payload.address && { address: payload.address }),
      ...(payload.signature && { signature: payload.signature }),
    },
    select: {
      id: true,
      name: true,
      profileImage: true,
      signature: true,
      phoneNumber: true,
      designation: true,
      experience: true,
      department: true,
      joiningDate: true,
      workLocation: true,
      employmentType: true,
      leavingDate: true,
      address: true,
      updatedAt: true,
    },
  });

  if (!result)
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to update user profile"
    );

  return result;
};

// update user data into database by id fir admin
const updateUserIntoDb = async (payload: IUser, id: string) => {
  const userInfo = await prisma.user.findUniqueOrThrow({
    where: {
      id: id,
    },
  });
  if (!userInfo)
    throw new ApiError(httpStatus.NOT_FOUND, "User not found with id: " + id);

  const result = await prisma.user.update({
    where: {
      id: userInfo.id,
    },
    data: payload,
    select: {
      id: true,
      name: true,
      email: true,
      profileImage: true,
      role: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!result)
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      "Failed to update user profile"
    );

  return result;
};

const resendOtp = async (email: string) => {
  // Find the user by email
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

const professionalStats = async (userId: string) => {
  const [totalApplied, totalAssigned, upcoming, working, completed] =
    await Promise.all([
      // Total Applied: যতগুলো shift এ apply করেছি (ShiftRequest থেকে)
      prisma.shiftRequest.count({
        where: {
          userId,
        },
      }),

      // Total Assigned: যতগুলো shift এ assign হয়েছি (Shift থেকে)
      prisma.shift.count({
        where: {
          assignedToId: userId,
        },
      }),

      // Upcoming: FILLED status
      prisma.shift.count({
        where: {
          assignedToId: userId,
          status: ShiftStatus.FILLED,
        },
      }),

      // Working: WORKING status
      prisma.shift.count({
        where: {
          assignedToId: userId,
          status: ShiftStatus.WORKING,
        },
      }),

      // Completed: COMPLETED status
      prisma.shift.count({
        where: {
          assignedToId: userId,
          status: ShiftStatus.COMPLETED,
        },
      }),
    ]);

  return {
    totalApplied, // মোট apply করা (ShiftRequest)
    totalAssigned, // মোট assigned হওয়া (Shift)
    upcoming, // FILLED
    working, // WORKING
    completed, // COMPLETED
  };
};

const managerStats = async (userId: string) => {
  // Get all shifts created by this manager with assignedTo user details
  const shifts = await prisma.shift.findMany({
    where: {
      createdById: userId,
    },
    select: {
      id: true,
      status: true,
      assignedToId: true,
      assignedTo: {
        select: {
          id: true,
          name: true,
          email: true,
          phoneNumber: true,
          profileImage: true,
          designation: true,
          department: true,
          staffCode: true,
          status: true,
        },
      },
    },
  });

  // Calculate unique employees with their details
  const activeEmployeesMap = new Map<string, any>();
  const filledEmployeesMap = new Map<string, any>();
  const completedEmployeesMap = new Map<string, any>();
  const statusCount: Record<string, number> = {};

  shifts.forEach((shift) => {
    // Count by status
    statusCount[shift.status] = (statusCount[shift.status] || 0) + 1;

    // Count unique employees with details
    if (shift.assignedTo) {
      // Active employees (currently working)
      if (shift.status === ShiftStatus.WORKING) {
        activeEmployeesMap.set(shift.assignedTo.id, shift.assignedTo);
      }
      
      // Filled employees (assigned but not started yet)
      if (shift.status === ShiftStatus.FILLED) {
        filledEmployeesMap.set(shift.assignedTo.id, shift.assignedTo);
      }
      
      // Completed employees (finished their shifts)
      if (shift.status === ShiftStatus.COMPLETED) {
        completedEmployeesMap.set(shift.assignedTo.id, shift.assignedTo);
      }
    }
  });

  return {
    activeEmployees: activeEmployeesMap.size, // unique WORKING employees count
    filledEmployees: filledEmployeesMap.size, // unique FILLED employees count
    completedEmployees: completedEmployeesMap.size, // unique COMPLETED employees count
    totalCreatedShifts: shifts.length,
    shiftBreakdown: statusCount,
    activeEmployeeList: Array.from(activeEmployeesMap.values()), // WORKING employees details
    filledEmployeeList: Array.from(filledEmployeesMap.values()), // FILLED employees details
    completedEmployeeList: Array.from(completedEmployeesMap.values()), // COMPLETED employees details
  };
};
const getUserAssignShift = async (
  managerId: string,
  professionId: string,
  query: any
) => {
  const { page = 1, limit = 10 } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  // Main query with pagination
  const shifts = await prisma.shift.findMany({
    where: {
      assignedToId: professionId,
      createdById: managerId,
    },
    skip,
    take,
    orderBy: {
      createdAt: "desc", // optional: order by latest
    },
  });

  // Count total for pagination metadata
  const total = await prisma.shift.count({
    where: {
      assignedToId: professionId,
      createdById: managerId,
    },
  });

  return {
    meta: {
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / Number(limit)),
    },
    data: shifts,
  };
};

export const userService = {
  createUserIntoDb,
  getUsersFromDb,
  updateProfile,
  updateUserIntoDb,
  resendOtp,
  professionalStats,
  managerStats,
  getUserAssignShift,
};
