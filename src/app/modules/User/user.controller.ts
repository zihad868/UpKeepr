import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { userService } from "./user.services";
import { Request, Response } from "express";
import pick from "../../../shared/pick";
import { userFilterableFields } from "./user.costant";
import { UploadServices } from "../Upload/upload.service";

const createUser = catchAsync(async (req: Request, res: Response) => {
  const files = req.files as Record<string, Express.Multer.File[]>;

  let profileImageUrl: string | undefined;
  let signatureUrl: string | undefined;

  // Upload profile image if provided
  if (files?.profileImage && files.profileImage[0]) {
    profileImageUrl = await UploadServices.uploadFile(files.profileImage[0]);
  }

  // Upload signature if provided
  if (files?.signatureImage && files.signatureImage[0]) {
    signatureUrl = await UploadServices.uploadFile(files.signatureImage[0]);
  }

  const parsedData = req.body.data ? JSON.parse(req.body.data) : req.body;

  const data = {
    ...parsedData,
    ...(profileImageUrl && { profileImage: profileImageUrl }),
    ...(signatureUrl && { signature: signatureUrl }),
  };

  const result = await userService.createUserIntoDb(data);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message:
      "User created successfully! An OTP has been sent to your email address. Please verify your email to activate your account.",
    data: result,
  });
});
// get all user form db
const getUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await userService.getUsersFromDb(req.query);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Users retrieve successfully!",
    data: result,
  });
});

// get all user form db
const updateProfile = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const files = req.files as Record<string, Express.Multer.File[]>;
    const userId = req?.user.id;

    let profileImageUrl: string | undefined;
    let signatureUrl: string | undefined;

    // Upload profile image if provided
    if (files?.profileImage && files.profileImage[0]) {
      profileImageUrl = await UploadServices.uploadFile(files.profileImage[0]);
    }

    // Upload signature if provided
    if (files?.signatureImage && files.signatureImage[0]) {
      signatureUrl = await UploadServices.uploadFile(files.signatureImage[0]);
    }

    const parsedData = req.body.data ? JSON.parse(req.body.data) : req.body;

    const data = {
      ...parsedData,
      ...(profileImageUrl && { profileImage: profileImageUrl }),
      ...(signatureUrl && { signature: signatureUrl }),
    };

    const result = await userService.updateProfile(userId, data);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: "Profile updated successfully!",
      data: result,
    });
  }
);

// *! update user role and account status
const updateUser = catchAsync(async (req: Request, res: Response) => {
  const id = req.user.id;

  const result = await userService.updateUserIntoDb(req.body, id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User updated successfully!",
    data: result,
  });
});

const professionalStats = catchAsync(async (req: Request, res: Response) => {
  const id = req.user.id;

  const result = await userService.professionalStats(id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Professional stats retrieved successfully!",
    data: result,
  });
});

const managerStats = catchAsync(async (req: Request, res: Response) => {
  const id = req.user.id;

  const result = await userService.managerStats(id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Manager stats retrieved successfully!",
    data: result,
  });
});

const getUserAssignShift = catchAsync(async (req: Request, res: Response) => {
  const managerId = req.user.id;
  const professionId = req.query.professionId;

  const result = await userService.getUserAssignShift(
    managerId,
    professionId as string,
    req.query
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Retrive user assign shift successfully!",
    data: result,
  });
});

export const userController = {
  createUser,
  getUsers,
  updateProfile,
  updateUser,
  professionalStats,
  managerStats,
  getUserAssignShift,
};
