// admin.route.ts
import { Router } from "express";
import { AdminController } from "./admin.controller.js";
import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifyAdmin } from "../../middlewares/requireRole.js";

const router = Router();
router.get("/overview", verifyToken, verifyAdmin, AdminController.getOverview);
router.get("/users", verifyToken, verifyAdmin, AdminController.getUsers);
router.put(
  "/users/:id/role",
  verifyToken,
  verifyAdmin,
  AdminController.changeUserRole,
);
router.put(
  "/users/:id/status",
  verifyToken,
  verifyAdmin,
  AdminController.changeUserStatus,
);

router.get(
  "/reviews",
  verifyToken,
  verifyAdmin,
  AdminController.getReviews,
);
router.delete(
  "/reviews/:id",
  verifyToken,
  verifyAdmin,
  AdminController.removeReview,
);

// Order Management (read-only monitoring; Admins must not manually mark unverified orders as paid)
router.get(
  "/orders",
  verifyToken,
  verifyAdmin,
  AdminController.getOrders,
);
router.get(
  "/orders/:id",
  verifyToken,
  verifyAdmin,
  AdminController.getOrderDetails,
);

export const AdminRoutes = router;
