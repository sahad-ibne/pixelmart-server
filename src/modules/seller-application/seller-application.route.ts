import { Router } from "express";
import { SellerApplicationController } from "./seller-application.controller.js";

import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";
import { requireActiveUser } from "../../middlewares/requireActiveUser.js";
import { requireAdmin } from "../../middlewares/requireRole.js";

const router = Router();

// Logged-in Buyer flows
router.post(
  "/",
  requireAuthenticatedUser,
  requireActiveUser,
  SellerApplicationController.submitApplication,
);

router.get(
  "/me",
  requireAuthenticatedUser,
  SellerApplicationController.getMyApplication,
);

// Admin review flows
router.get(
  "/",
  requireAuthenticatedUser,
  requireAdmin,
  SellerApplicationController.getAllApplicationsForAdmin,
);

router.patch(
  "/:id/review",
  requireAuthenticatedUser,
  requireAdmin,
  SellerApplicationController.reviewApplication,
);

export const SellerApplicationRoutes = router;
