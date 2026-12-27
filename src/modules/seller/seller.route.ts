import { Router } from "express";
import { requireActiveUser } from "../../middlewares/requireActiveUser.js";
import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";
import { requireSeller } from "../../middlewares/requireRole.js";
import { SellerController } from "./seller.controller.js";

const router = Router();

router.get("/featured", SellerController.getFeaturedCreators);
router.get("/public/:identifier", SellerController.getPublicProfile);
router.get(
  "/dashboard",
  requireAuthenticatedUser,
  requireActiveUser,
  requireSeller,
  SellerController.getDashboard,
);
router.get(
  "/earnings",
  requireAuthenticatedUser,
  requireActiveUser,
  requireSeller,
  SellerController.getEarnings,
);
router.get(
  "/reviews",
  requireAuthenticatedUser,
  requireActiveUser,
  requireSeller,
  SellerController.getReviews,
);

export const SellerRoutes = router;
