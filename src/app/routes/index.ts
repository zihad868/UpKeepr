import express from "express";
import { userRoutes } from "../modules/User/user.route";
import { AuthRoutes } from "../modules/Auth/auth.routes";
import { ShiftRoutes } from "../modules/Shift/shift.route";
import path from "path";
import { ShiftRequestRoutes } from "../modules/ShiftRequest/shiftRequest.route";
import { NotificationRoutes } from "../modules/Notification/notification.routes";
import { FeedbackRoutes } from "../modules/Feedback/feedback.route";
import { HelpCenterRoutes } from "../modules/HelpCenter/helpCenter.routes";

const router = express.Router();

const moduleRoutes = [
  {
    path: "/users",
    route: userRoutes,
  },
  {
    path: "/auth",
    route: AuthRoutes,
  },
  {
    path: "/shifts",
    route: ShiftRoutes,
  },
  {
    path: "/shift-requests",
    route: ShiftRequestRoutes,
  },
  {
    path: "/notifications",
    route: NotificationRoutes,
  },
  {
    path: "/feedback",
    route: FeedbackRoutes,
  },
  {
    path: "/help-center",
    route: HelpCenterRoutes,
  },
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
