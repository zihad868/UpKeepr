import express from "express";
import { UserRole } from "@prisma/client";
import { subscriptionPackageController } from "./subscription.controller";
import auth from "../../middlewares/auth";

const router = express.Router();



router.post(
  "/",
  // auth(UserRole.SUPER_ADMIN),
  auth(),
  subscriptionPackageController.createPackageController
);

router.get(
  "/",
  subscriptionPackageController.getAllPackagesController
);

router.get(
  "/:id",
  subscriptionPackageController.getPackageByIdController
);

router.patch(
  "/:id",
  auth(UserRole.SUPER_ADMIN),
  subscriptionPackageController.updatePackageController
);

router.delete(
  "/:id",
  auth(UserRole.SUPER_ADMIN),
  subscriptionPackageController.deletePackageController
);

export const SubscriptionPackageRoutes = router;

