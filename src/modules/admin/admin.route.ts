// admin.route.ts
import { Router } from "express";
import { AdminController } from "./admin.controller.js";

const router = Router();
router.get("/overview", AdminController.getOverview);

export const AdminRoutes = router;
