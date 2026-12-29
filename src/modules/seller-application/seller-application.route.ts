import { Router } from "express";
import { SellerApplicationController } from "./seller-application.controller.js";

import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifyActiveUser } from "../../middlewares/requireActiveUser.js";
import { verifyAdmin, verifyBuyer } from "../../middlewares/requireRole.js";

const router = Router();

// Logged-in Buyer flows
router.post(
  "/",
  verifyToken,
  verifyBuyer,
  SellerApplicationController.submitApplication,
);

router.get(
  "/me",
  verifyToken,
  verifyActiveUser,
  SellerApplicationController.getMyApplication,
);

// Admin review flows
router.get(
  "/",
  verifyToken,
  verifyAdmin,
  SellerApplicationController.getAllApplicationsForAdmin,
);

router.patch(
  "/:id/review",
  verifyToken,
  verifyAdmin,
  SellerApplicationController.reviewApplication,
);

export const SellerApplicationRoutes = router;
