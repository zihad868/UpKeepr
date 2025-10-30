import express from "express";
import { userRoutes } from "../modules/User/user.route";
import { AuthRoutes } from "../modules/Auth/auth.routes";
import { ShiftRoutes } from "../modules/Shift/shift.route";
import path from "path";
import { ShiftRequestRoutes } from "../modules/ShiftRequest/shiftRequest.route";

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
    route: ShiftRequestRoutes,
  },
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
