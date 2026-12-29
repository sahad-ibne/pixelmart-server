import { Router } from "express";
import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifySeller } from "../../middlewares/requireRole.js";
import { SellerController } from "./seller.controller.js";

const router = Router();

router.get("/featured", SellerController.getFeaturedCreators);
router.get("/public/:identifier", SellerController.getPublicProfile);
router.get(
  "/dashboard",
  verifyToken,
  verifySeller,
  SellerController.getDashboard,
);
router.get(
  "/earnings",
  verifyToken,
  verifySeller,
  SellerController.getEarnings,
);
router.get(
  "/reviews",
  verifyToken,
  verifySeller,
  SellerController.getReviews,
);

export const SellerRoutes = router;
