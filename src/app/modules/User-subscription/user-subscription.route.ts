import express from "express";
import { UserRole } from "@prisma/client";
import auth from "../../middlewares/auth";
import { userSubscriptionController } from "./user-subscription.controller";

const router = express.Router();


router.post(
  "/purchase",
  auth(UserRole.MANAGER, UserRole.PROFESSIONAL),
  userSubscriptionController.purchaseSubscriptionController
);

router.get(
  "/my-subscriptions",
  auth(UserRole.MANAGER, UserRole.PROFESSIONAL),
  userSubscriptionController.getUserSubscriptionsController
);

router.get(
  "/active",
  auth(UserRole.MANAGER, UserRole.PROFESSIONAL),
  userSubscriptionController.getActiveSubscriptionController
);

router.patch(
  "/:id/cancel",
  auth(UserRole.MANAGER, UserRole.PROFESSIONAL),
  userSubscriptionController.cancelSubscriptionController
);

// Admin: View all subscriptions
router.get(
  "/all",
  auth(UserRole.SUPER_ADMIN),
  userSubscriptionController.getAllSubscriptionsController
);

export const UserSubscriptionRoutes = router;

