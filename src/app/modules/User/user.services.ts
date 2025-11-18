import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";
import { IUser, IUserFilterRequest } from "./user.interface";
import * as bcrypt from "bcrypt";
import { IPaginationOptions } from "../../../interfaces/paginations";
import { paginationHelper } from "../../../helpers/paginationHelper";
import { Prisma, ShiftStatus, User, UserRole, UserStatus } from "@prisma/client";
import { userSearchAbleFields } from "./user.costant";
import config from "../../../config";
import httpStatus from "http-status";
import { sendEmail } from "../../utils/sendEmail";
import { html } from "../../utils/emailverification";

// Create a new user in the database.
const createUserIntoDb = async (payload: Partial<User>) => {
  // First, create user in transaction (fast operation)
  const user = await prisma.$transaction(async (transactionClient) => {
    // Check if user already exists
    const existingUser = await transactionClient.user.findFirst({
      where: {
        email: payload.email,
      },
    });

    if (existingUser) {
      throw new ApiError(
        httpStatus.CONFLICT,
        `User with this email ${payload.email} already exists`
      );
    }

    // Verify password is provided
    if (!payload.password) {
      throw new ApiError(httpStatus.BAD_REQUEST, "Password is required");
    }

    // Validate required fields
    if (!payload.name || !payload.email) {
      throw new ApiError(httpStatus.BAD_REQUEST, "Name and email are required");
    }

    // Validate terms and consent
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

    // Hash password
    const hashedPassword: string = await bcrypt.hash(
      payload.password,
      Number(config.bcrypt_salt_rounds) || 12
    );

    // Generate OTP for email verification
    const otp = Math.floor(100000 + Math.random() * 900000);

    // Create user
    const newUser = await transactionClient.user.create({
      data: {
        name: payload.name,
        email: payload.email,
        phoneNumber: payload.phoneNumber,
        profileImage: payload.profileImage,
        password: hashedPassword,
        role: payload.role || UserRole.PROFESSIONAL,
        company: payload.company,
        branch: payload.branch,
        experience: payload.experience,
        department: payload.department,
        address: payload.address,
        staffCode: payload.staffCode,
        signature: payload.signature,
        fcmToken: payload.fcmToken,
        haveSmartId: payload.haveSmartId || false,
        otp: otp,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes
        isAgreeTerms: payload.isAgreeTerms,
        isAgreeConsent: payload.isAgreeConsent,
        isVerified: false,
        status: "INACTIVE", // Will be ACTIVE after OTP verification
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
        address: true,
        staffCode: true,
        haveSmartId: true,
        isAgreeTerms: true,
        isAgreeConsent: true,
        isVerified: true,
        status: true,
        otp: true, // Include OTP to send in email
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!newUser) {
      throw new ApiError(
        httpStatus.INTERNAL_SERVER_ERROR,
        "Failed to create user"
      );
    }

    return newUser;
  });

  // Send OTP email OUTSIDE the transaction (slow operation)
  try {
    await sendEmail("Verify Your Email", user.email, html(user.otp!));
  } catch (emailError) {
    console.error("Failed to send OTP email:", emailError);
    // Don't throw error here - user is already created
    // You can implement retry logic or queue the email later
  }

  // Remove OTP from response for security
  const { otp, ...userWithoutOtp } = user;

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

const managerStats = async (userId: string) => {const managerStats = async (userId: string) => {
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
  const inactiveEmployeesMap = new Map<string, any>();
  const statusCount: Record<string, number> = {};

  shifts.forEach((shift) => {
    // Count by status
    statusCount[shift.status] = (statusCount[shift.status] || 0) + 1;

    // Count unique employees with details
    if (shift.assignedTo) {
      if (shift.status === ShiftStatus.WORKING) {
        activeEmployeesMap.set(shift.assignedTo.id, shift.assignedTo);
      }
      if (
        shift.status === ShiftStatus.FILLED ||
        shift.status === ShiftStatus.COMPLETED
      ) {
        inactiveEmployeesMap.set(shift.assignedTo.id, shift.assignedTo);
      }
    }
  });

  return {
    activeEmployees: activeEmployeesMap.size, // unique WORKING employees count
    inactiveEmployees: inactiveEmployeesMap.size, // unique FILLED/COMPLETED employees count
    totalCreatedShifts: shifts.length,
    shiftBreakdown: statusCount,
    activeEmployeeList: Array.from(activeEmployeesMap.values()), // Full details
    inactiveEmployeeList: Array.from(inactiveEmployeesMap.values()), // Full details
  };
};
  // Get all shifts created by this manager
  const shifts = await prisma.shift.findMany({
    where: {
      createdById: userId,
    },
    select: {
      id: true,
      status: true,
      assignedToId: true,
    },
  });

  // Calculate unique employees
  const activeEmployeeIds = new Set<string>();
  const inactiveEmployeeIds = new Set<string>();
  const statusCount: Record<string, number> = {};

  shifts.forEach((shift) => {
    // Count by status
    statusCount[shift.status] = (statusCount[shift.status] || 0) + 1;

    // Count unique employees
    if (shift.assignedToId) {
      if (shift.status === ShiftStatus.WORKING) {
        activeEmployeeIds.add(shift.assignedToId);
      }
      if (
        shift.status === ShiftStatus.FILLED ||
        shift.status === ShiftStatus.COMPLETED
      ) {
        inactiveEmployeeIds.add(shift.assignedToId);
      }
    }
  });

  return {
    activeEmployees: activeEmployeeIds.size, // unique WORKING employees
    inactiveEmployees: inactiveEmployeeIds.size, // unique FILLED/COMPLETED employees
    totalCreatedShifts: shifts.length,
    shiftBreakdown: statusCount,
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
};
