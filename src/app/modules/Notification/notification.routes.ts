import express from "express";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import { notificationController } from "./notification.controller";

const router = express.Router();

router.get(
  "/professional-notification",
  auth(UserRole.MANAGER),
  notificationController.getProfessionalNotifications
);

router.get(
  "/discrepancy-notification",
  auth(),
  notificationController.getDiscrepancyNotification
);

router.post(
  "/discrepancy-notification",
  auth(),
  notificationController.createAlertNotification
);

export const NotificationRoutes = router;
