import { v2 as cloudinary } from "cloudinary";
import config from "../../config";

// Configure Cloudinary with validation
const configureCloudinary = () => {
  const cloudName = config.CLOUDINARY_CLOUD_NAME;
  const apiKey = config.CLOUDINARY_API_KEY;
  const apiSecret = config.CLOUDINARY_API_SECRET;

  // Validate credentials
  if (!cloudName || !apiKey || !apiSecret) {
    console.error("❌ Cloudinary credentials missing:");
    console.error({
      cloud_name: cloudName ? "✓" : "✗ Missing",
      api_key: apiKey ? "✓" : "✗ Missing",
      api_secret: apiSecret ? "✓" : "✗ Missing",
    });
    throw new Error(
      "Cloudinary configuration is incomplete. Please check your environment variables."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true, // Use HTTPS URLs
  });

  console.log("✅ Cloudinary configured successfully");
};

// Initialize configuration
configureCloudinary();

export default cloudinary;