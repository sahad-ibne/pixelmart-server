// admin.route.ts
import { Router } from "express";
import { AdminController } from "./admin.controller.js";
import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";
import { requireAdmin } from "../../middlewares/requireRole.js";

const router = Router();
router.get("/overview", AdminController.getOverview);
router.get("/users", AdminController.getUsers);
router.put("/users/:id/role", AdminController.changeUserRole);
router.put("/users/:id/status", AdminController.changeUserStatus);

router.get(
  "/reviews",
  requireAuthenticatedUser,
  requireAdmin,
  AdminController.getReviews,
);
router.delete(
  "/reviews/:id",
  requireAuthenticatedUser,
  requireAdmin,
  AdminController.removeReview,
);

// Order Management (read-only monitoring; Admins must not manually mark unverified orders as paid)
router.get(
  "/orders",
  requireAuthenticatedUser,
  requireAdmin,
  AdminController.getOrders,
);
router.get(
  "/orders/:id",
  requireAuthenticatedUser,
  requireAdmin,
  AdminController.getOrderDetails,
);

export const AdminRoutes = router;
