// admin.route.ts
import { Router } from "express";
import { AdminController } from "./admin.controller.js";

const router = Router();
router.get("/overview", AdminController.getOverview);
router.get("/users", AdminController.getUsers);
router.put("/users/:id/role", AdminController.changeUserRole);
router.put("/users/:id/status", AdminController.changeUserStatus);

export const AdminRoutes = router;
