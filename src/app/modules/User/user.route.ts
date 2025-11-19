import express from "express";
import validateRequest from "../../middlewares/validateRequest";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import { userController } from "./user.controller";
import { upload } from "../../utils/multer";

const router = express.Router();

// *!register user
router.post(
  "/register",
  upload.fields([
    { name: "profileImage", maxCount: 1 },
    { name: "signatureImage", maxCount: 1 },
  ]),
  userController.createUser
);
// *!get all  user
router.get("/", userController.getUsers);

router.get("/user-assigned-shifts", auth(), userController.getUserAssignShift);

router.get(
  "/manager-stats",
  auth(UserRole.MANAGER),
  userController.managerStats
);

router.get("/professional-stats", auth(), userController.professionalStats);

// *! update
// *!update profile user
router.patch(
  "/update-profile",
  upload.fields([
    { name: "profileImage", maxCount: 1 },
    { name: "signatureImage", maxCount: 1 },
  ]),
  auth(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.PROFESSIONAL),
  userController.updateProfile
);

// *!update  user
router.put(
  "/:idz",
  auth(UserRole.SUPER_ADMIN, UserRole.MANAGER, UserRole.PROFESSIONAL),
  userController.updateUser
);

export const userRoutes = router;
