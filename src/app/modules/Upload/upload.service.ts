import ApiError from "../../../errors/ApiErrors";
import { uploadImageToSpaces } from "../../utils/uploadImage";

const uploadFile = async (file: Express.Multer.File): Promise<string> => {
  if (!file) {
    throw new Error("No file provided");
  }

  const fileUrl = await uploadImageToSpaces(file);
  return fileUrl;
};

const uploadMultipleFiles = async (
  files: Express.Multer.File[]
): Promise<string[]> => {
  if (!files || files.length === 0) {
    throw new Error("No files uploaded");
  }

  const fileUrls = await Promise.all(
    files.map(async (file) => {
      const fileUrl = await uploadImageToSpaces(file);
      return fileUrl;
    })
  );

  return fileUrls;
};

// For backward compatibility with existing code
const uploadImages = async (req: any) => {
  const files = req.files as Express.Multer.File[];

  if (!files || files.length === 0) {
    throw new Error("No files uploaded");
  }

  // Validate that all files are images (for the legacy function)
  const imageUrls = await Promise.all(
    files.map(async (file) => {
      if (!file.mimetype.startsWith("image/")) {
        throw new ApiError(400, "File is not an image");
      }
      const imageUrl = await uploadImageToSpaces(file);
      return imageUrl;
    })
  );

  return imageUrls;
};

export const UploadServices = {
  uploadFile,
  uploadMultipleFiles,
  uploadImages,
};
