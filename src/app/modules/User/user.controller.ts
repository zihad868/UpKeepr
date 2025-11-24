import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { userService } from "./user.services";
import { Request, Response } from "express";
import pick from "../../../shared/pick";
import { userFilterableFields } from "./user.costant";
import { UploadServices } from "../../utils/cloudinary.service";
import prisma from "../../../shared/prisma";

const createUser = catchAsync(async (req: Request, res: Response) => {
  const files = req.files as Record<string, Express.Multer.File[]>;

  let profileImageUrl: string | undefined;
  let signatureUrl: string | undefined;

  try {
    // Upload profile image to Cloudinary if provided
    if (files?.profileImage && files.profileImage[0]) {
      profileImageUrl = await UploadServices.uploadFile(files.profileImage[0]);
    }

    // Upload signature to Cloudinary if provided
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
  } catch (error) {
    // Cleanup uploaded files if user creation fails
    if (profileImageUrl) {
      try {
        const publicId = extractPublicIdFromUrl(profileImageUrl);
        await UploadServices.deleteFromCloudinary(publicId);
      } catch (cleanupError) {
        console.error('Failed to cleanup profile image:', cleanupError);
      }
    }
    if (signatureUrl) {
      try {
        const publicId = extractPublicIdFromUrl(signatureUrl);
        await UploadServices.deleteFromCloudinary(publicId);
      } catch (cleanupError) {
        console.error('Failed to cleanup signature:', cleanupError);
      }
    }
    throw error;
  }
});

// const updateProfile = catchAsync(
//   async (req: Request & { user?: any }, res: Response) => {
//     const files = req.files as Record<string, Express.Multer.File[]>;
//     const userId = req?.user.id;

//     let profileImageUrl: string | undefined;
//     let signatureUrl: string | undefined;

//     try {
//       // Get existing user data to delete old images
//       const existingUser = await userService.getUsersFromDb(userId);

//       // Upload new profile image to Cloudinary if provided
//       if (files?.profileImage && files.profileImage[0]) {
//         profileImageUrl = await UploadServices.uploadFile(files.profileImage[0]);
        
//         // Delete old profile image if exists
//         if (existingUser?.profileImage) {
//           try {
//             const publicId = extractPublicIdFromUrl(existingUser.profileImage);
//             await UploadServices.deleteFromCloudinary(publicId);
//           } catch (error) {
//             console.error('Failed to delete old profile image:', error);
//           }
//         }
//       }

//       // Upload new signature to Cloudinary if provided
//       if (files?.signatureImage && files.signatureImage[0]) {
//         signatureUrl = await UploadServices.uploadFile(files.signatureImage[0]);
        
//         // Delete old signature if exists
//         if (existingUser?.signature) {
//           try {
//             const publicId = extractPublicIdFromUrl(existingUser.signature);
//             await UploadServices.deleteFromCloudinary(publicId);
//           } catch (error) {
//             console.error('Failed to delete old signature:', error);
//           }
//         }
//       }

//       const parsedData = req.body.data ? JSON.parse(req.body.data) : req.body;

//       const data = {
//         ...parsedData,
//         ...(profileImageUrl && { profileImage: profileImageUrl }),
//         ...(signatureUrl && { signature: signatureUrl }),
//       };

//       const result = await userService.updateProfile(userId, data);
      
//       sendResponse(res, {
//         statusCode: httpStatus.OK,
//         message: "Profile updated successfully!",
//         data: result,
//       });
//     } catch (error) {
//       // Cleanup newly uploaded files if update fails
//       if (profileImageUrl) {
//         try {
//           const publicId = extractPublicIdFromUrl(profileImageUrl);
//           await UploadServices.deleteFromCloudinary(publicId);
//         } catch (cleanupError) {
//           console.error('Failed to cleanup profile image:', cleanupError);
//         }
//       }
//       if (signatureUrl) {
//         try {
//           const publicId = extractPublicIdFromUrl(signatureUrl);
//           await UploadServices.deleteFromCloudinary(publicId);
//         } catch (cleanupError) {
//           console.error('Failed to cleanup signature:', cleanupError);
//         }
//       }
//       throw error;
//     }
//   }
// );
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
    let oldProfileImageUrl: string | undefined;
    let oldSignatureUrl: string | undefined;

    try {
      // Get existing user data to access old images
      const existingUser = await prisma.user.findUnique({
        where: {
          id: userId,
        },
      }) ;

      // Upload new profile image to Cloudinary if provided
      if (files?.profileImage && files.profileImage[0]) {
        // Store old URL for cleanup
        oldProfileImageUrl = existingUser?.profileImage || undefined;
        
        // Upload new image
        profileImageUrl = await UploadServices.uploadFile(files.profileImage[0]);
      }

      // Upload new signature to Cloudinary if provided
      if (files?.signatureImage && files.signatureImage[0]) {
        // Store old URL for cleanup
        oldSignatureUrl = existingUser?.signature || undefined;
        
        // Upload new signature
        signatureUrl = await UploadServices.uploadFile(files.signatureImage[0]);
      }

      const parsedData = req.body.data ? JSON.parse(req.body.data) : req.body;

      const data = {
        ...parsedData,
        ...(profileImageUrl && { profileImage: profileImageUrl }),
        ...(signatureUrl && { signature: signatureUrl }),
      };

      // Update profile in database
      const result = await userService.updateProfile(userId, data);

      // Delete old images from Cloudinary after successful update
      if (oldProfileImageUrl && profileImageUrl) {
        try {
          const publicId = extractPublicIdFromUrl(oldProfileImageUrl);
          await UploadServices.deleteFromCloudinary(publicId);
          console.log(`✅ Old profile image deleted: ${publicId}`);
        } catch (error) {
          console.error('⚠️ Failed to delete old profile image:', error);
          // Don't throw error, as update was successful
        }
      }

      if (oldSignatureUrl && signatureUrl) {
        try {
          const publicId = extractPublicIdFromUrl(oldSignatureUrl);
          await UploadServices.deleteFromCloudinary(publicId);
          console.log(`✅ Old signature deleted: ${publicId}`);
        } catch (error) {
          console.error('⚠️ Failed to delete old signature:', error);
          // Don't throw error, as update was successful
        }
      }

      sendResponse(res, {
        statusCode: httpStatus.OK,
        message: "Profile updated successfully!",
        data: result,
      });
    } catch (error) {
      // Cleanup newly uploaded files if update fails
      if (profileImageUrl) {
        try {
          const publicId = extractPublicIdFromUrl(profileImageUrl);
          await UploadServices.deleteFromCloudinary(publicId);
          console.log(`🧹 Cleaned up failed profile upload: ${publicId}`);
        } catch (cleanupError) {
          console.error('Failed to cleanup profile image:', cleanupError);
        }
      }
      
      if (signatureUrl) {
        try {
          const publicId = extractPublicIdFromUrl(signatureUrl);
          await UploadServices.deleteFromCloudinary(publicId);
          console.log(`🧹 Cleaned up failed signature upload: ${publicId}`);
        } catch (cleanupError) {
          console.error('Failed to cleanup signature:', cleanupError);
        }
      }
      
      throw error;
    }
  }
);

// Helper function to extract public_id from Cloudinary URL
// const extractPublicIdFromUrl = (url: string): string => {
//   try {
//     // Cloudinary URL format: https://res.cloudinary.com/{cloud_name}/image/upload/v{version}/{folder}/{public_id}.{format}
//     const urlParts = url.split('/');
//     const uploadIndex = urlParts.findIndex(part => part === 'upload');
    
//     if (uploadIndex === -1) {
//       throw new Error('Invalid Cloudinary URL format');
//     }
    
//     // Get everything after 'upload' excluding version (v1234567890)
//     const pathAfterUpload = urlParts.slice(uploadIndex + 1);
    
//     // Remove version if present (starts with 'v' followed by numbers)
//     const pathWithoutVersion = pathAfterUpload[0]?.startsWith('v') && !isNaN(Number(pathAfterUpload[0].substring(1)))
//       ? pathAfterUpload.slice(1)
//       : pathAfterUpload;
    
//     // Join path and remove file extension
//     const fullPath = pathWithoutVersion.join('/');
//     const publicId = fullPath.substring(0, fullPath.lastIndexOf('.')) || fullPath;
    
//     return publicId;
//   } catch (error) {
//     console.error('Error extracting public ID from URL:', url, error);
//     throw new Error('Failed to extract Cloudinary public ID');
//   }
// };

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


const extractPublicIdFromUrl = (url: string): string => {
  const parts = url.split('/');
  const filename = parts[parts.length - 1];
  const publicId = parts.slice(-3, -1).join('/') + '/' + filename.split('.')[0];
  return publicId;
};

