import { UploadApiResponse } from 'cloudinary';
import streamifier from 'streamifier';
import cloudinary from './cloudinary.config';

const uploadToCloudinary = (
  file: Express.Multer.File,
  folder: string = 'shiftcover365'
): Promise<UploadApiResponse> => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: folder,
        resource_type: 'auto',
        transformation: [
          { width: 1000, height: 1000, crop: 'limit' },
          { quality: 'auto' },
          { fetch_format: 'auto' }
        ]
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result as UploadApiResponse);
        }
      }
    );

    streamifier.createReadStream(file.buffer).pipe(uploadStream);
  });
};

const deleteFromCloudinary = async (publicId: string): Promise<void> => {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error('Error deleting from Cloudinary:', error);
    throw error;
  }
};

const uploadFile = async (file: Express.Multer.File): Promise<string> => {
  try {
    const result = await uploadToCloudinary(file, 'shiftcover365/users');
    return result.secure_url;
  } catch (error) {
    console.error('Cloudinary upload error:', error);
    throw new Error('Failed to upload file to Cloudinary');
  }
};

export const UploadServices = {
  uploadFile,
  uploadToCloudinary,
  deleteFromCloudinary,
};