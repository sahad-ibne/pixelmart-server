import { Router } from "express";
import { BuyerController } from "./buyer.controller.js";
import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";
import { requireActiveUser } from "../../middlewares/requireActiveUser.js";

const router = Router();
router.get(
  "/overview",
  requireAuthenticatedUser,
  requireActiveUser,
  BuyerController.getOverview,
);
router.get(
  "/orders",
  requireAuthenticatedUser,
  requireActiveUser,
  BuyerController.getOrders,
);
router.get(
  "/downloads",
  requireAuthenticatedUser,
  requireActiveUser,
  BuyerController.getDownloads,
);
router.get(
  "/downloads/:productId",
  requireAuthenticatedUser,
  requireActiveUser,
  BuyerController.downloadProduct,
);

export const BuyerRoutes = router;
