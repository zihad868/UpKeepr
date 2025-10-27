import { Secret } from "jsonwebtoken"
import config from "../../../config"
import { jwtHelpers } from "../../../helpers/jwtHelpers"
import prisma from "../../../shared/prisma"
import * as bcrypt from "bcrypt"
import ApiError from "../../../errors/ApiErrors"
import { UserStatus } from "@prisma/client"
import httpStatus from "http-status"
import { sendEmail } from "../../utils/sendEmail"
import { userService } from "../User/user.services"

// user login
const loginUser = async (payload: { email: string; password: string }) => {
  const userData = await prisma.user.findUnique({
    where: {
      email: payload.email,
    },
  });

  if (!userData?.email) {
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
  const isCorrectPassword: boolean = await bcrypt.compare(
    payload.password,
    userData.password
  );

  if (!isCorrectPassword) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Password incorrect!");
  }

  if (!userData.isVerified) {
    await userService.resendOtp(userData.email);
    return {
      message:
        "Please verify your email address. A new OTP has been sent to your email.",
    };
  }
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
  
   };
};

// get user profile
const getMyProfile = async (userId: string) => {
  const userProfile = await prisma.user.findUnique({
    where: {
      id: userId,
    },
    
   
  })

  return userProfile
}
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
    "👋 Welcome to HK Academy — Let’s Get Started!",
    userData.email,
    `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; max-width: 600px; margin: 0 auto; padding: 20px;">
  <p style="margin-bottom:10px">Hello ${userData.name},</p>
  <p>Welcome to <strong>HK Academy</strong>! 🎓</p>
  <p>Your account has been created successfully, and you’re now part of our learning community.</p>
  <p><strong>Here’s what you can do next:</strong></p>
  <ul>
    <li>Explore our <a href="https://hk-academy.com/courses" style="color: #007bff; text-decoration: none;">courses and resources</a> designed for engineers and professionals</li>
    <li>Enroll in your first course and start learning right away</li>
    <li>Track your progress and manage your learning journey from your <a href="https://hk-academy.com/user-dashboard" style="color: #007bff; text-decoration: none;">User Dashboard</a></li>
  </ul>
  <p style="text-align: center;">
    <a href="https://hk-academy.com/user-dashboard" style="background-color: #007bff; color: #fff; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">👉 Go to Dashboard</a>
  </p>
  <p>We’re committed to helping you grow your skills with practical, high-quality content.</p>
  <p>If you have any questions, reach out at <a href="mailto:contact@hk-academy.com" style="color: #007bff; text-decoration: none;">contact@hk-academy.com</a> — I’d be happy to help.</p>
  <p>Excited to have you on board 🚀</p>
  <p style="margin-top:10px; margin-bottom:10px;">Kind regards,</p>
  <p>Haris Kovacevic<br>Founder, HK Academy</p>
  <p>
    📧 <a href="mailto:contact@hk-academy.com" style="color: #007bff; text-decoration: none;">contact@hk-academy.com</a><br>
    🌐 <a href="https://hk-academy.com" style="color: #007bff; text-decoration: none;">https://hk-academy.com</a>
  </p>
</div>
    
    `
  );
  return {
    message: "OTP verified successfully.",
    data: {
      role: userData.role,
      isVerified: userData.isVerified,
      token:accessToken},
  };
};

// change password

const changePassword = async (
  userToken: string,
  newPassword: string,
  oldPassword: string
) => {
  const decodedToken = jwtHelpers.verifyToken(userToken, config.jwt.jwt_secret!)

  const user = await prisma.user.findUnique({
    where: { id: decodedToken?.id },
  })

  if (!user) {
    throw new ApiError(404, "User not found")
  }

  const isPasswordValid = await bcrypt.compare(oldPassword, user?.password)

  if (!isPasswordValid) {
    throw new ApiError(401, "Incorrect old password")
  }

  const hashedPassword = await bcrypt.hash(newPassword, 12)

  const result = await prisma.user.update({
    where: {
      id: decodedToken.id,
    },
    data: {
      password: hashedPassword,
    },
  })
  return { message: "Password changed successfully" }
}

const forgotPassword = async (payload: { email: string }) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: {
      email: payload.email,
    },
  })

  const resetPassToken = jwtHelpers.generateToken(
    { email: userData.email, role: userData.role, id: userData.id },
    config.jwt.reset_pass_secret as Secret,
    config.jwt.reset_pass_token_expires_in as string
  )

  const resetPassLink =
    config.reset_pass_link + `?userId=${userData.id}&token=${resetPassToken}`

  await sendEmail(
    userData.email,
    "Reset Your Password",
    `
     <div style="font-family: Arial, sans-serif; line-height: 1.6;">
          <p>Dear ${userData.name},</p>
          
          <p>We received a request to reset your password. Click the button below to reset your password:</p>
          
          <a href="${resetPassLink}" style="text-decoration: none;">
            <button style="background-color: #007BFF; color: white; padding: 10px 20px; border: none; border-radius: 5px; font-size: 16px; cursor: pointer;">
              Reset Password
            </button>
          </a>
          
          <p>If you did not request a password reset, please ignore this email or contact support if you have any concerns.</p>
          
          <p>Thank you</p>
</div>

      `
  )
  return { message: "Reset password link sent via your email successfully" }
}

// reset password
const resetPassword = async (token: string, payload: { password: string }) => {
  const isValidToken = jwtHelpers.verifyToken(
    token,
    config.jwt.reset_pass_secret as Secret
  )

  if (!isValidToken) {
    throw new ApiError(httpStatus.FORBIDDEN, "Forbidden!")
  }

  const userData = await prisma.user.findUniqueOrThrow({
    where: {
      id: isValidToken.id,
    },
  })

  // hash password
  const password = await bcrypt.hash(payload.password, 12)

  // update into database
  await prisma.user.update({
    where: {
      id: userData.id,
    },
    data: {
      password,
    },
  })
  return { message: "Password reset successfully" }
}

export const AuthServices = {
  loginUser,
  getMyProfile,
  verifyOtp,
  changePassword,
  forgotPassword,
  resetPassword,
}
