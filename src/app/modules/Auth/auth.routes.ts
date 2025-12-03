import express from "express";
import validateRequest from "../../middlewares/validateRequest";
import { AuthController } from "./auth.controller";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";

const router = express.Router();

// user login route
router.post("/login", AuthController.loginUser);

// user logout route
router.post("/logout", auth(), AuthController.logoutUser);

router.get("/profile", auth(), AuthController.getMyProfile);
router.get(
  "/my-shifts",
  auth(),
  AuthController.getMyShifts // ← NEW ROUTE
);

router.get("/manager-shift", auth(), AuthController.getManagerShift);
router.post(
  "/verify-otp",

  AuthController.verifyOtp
);

router.put("/change-password", auth(), AuthController.changePassword);

router.patch("/toggle-fcm-token", auth(), AuthController.toggleFcmToken); // Toggle Fcm token

router.post("/forgot-password", AuthController.forgotPassword);
router.post("/verify-reset-otp", AuthController.verifyResetOtp);
router.post("/set-new-password", AuthController.setNewPassword);

router.post("/reset-password", AuthController.resetPassword);
router.post("/resend-otp", AuthController.resendOtp);
router.delete(
  "/delete-account",
  auth(), // Must be logged in
  AuthController.deleteMyAccount
);
// 

export const AuthRoutes = router;
