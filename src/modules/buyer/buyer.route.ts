import { Router } from "express";
import { BuyerController } from "./buyer.controller.js";
import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifyBuyer } from "../../middlewares/requireRole.js";

const router = Router();
router.get(
  "/overview",
  verifyToken,
  verifyBuyer,
  BuyerController.getOverview,
);
router.get(
  "/orders",
  verifyToken,
  verifyBuyer,
  BuyerController.getOrders,
);
router.get(
  "/downloads",
  verifyToken,
  verifyBuyer,
  BuyerController.getDownloads,
);
router.get(
  "/downloads/:productId",
  verifyToken,
  verifyBuyer,
  BuyerController.downloadProduct,
);

export const BuyerRoutes = router;
