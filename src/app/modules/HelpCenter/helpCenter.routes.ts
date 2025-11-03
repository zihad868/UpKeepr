import express from "express";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import { request } from "https";
import { helpCenterController } from "./HelpCenter.controller";

const router = express.Router();

router.post("/", auth(), helpCenterController.helpCenter);

export const HelpCenterRoutes = router;
