import express from "express";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import { notificationController } from "./notification.controller";

const router = express.Router();

router.get(
  "/professional-notification",
  auth(UserRole.PROFESSIONAL),
  notificationController.getProfessionalNotifications
);

router.get(
  "/discrepancy-notification",
  auth(UserRole.MANAGER, UserRole.SUPER_ADMIN),
  notificationController.getDiscrepancyNotification
);

router.post(
  "/discrepancy-notification",
  auth(UserRole.PROFESSIONAL),
  notificationController.createAlertNotification
);

export const NotificationRoutes = router;
