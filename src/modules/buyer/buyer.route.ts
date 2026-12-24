import { Router } from "express";
import { BuyerController } from "./buyer.controller.js";

const router = Router();
router.get("/overview", BuyerController.getOverview);
router.get("/orders", BuyerController.getOrders);
router.get("/downloads", BuyerController.getDownloads);
router.get("/downloads/:productId", BuyerController.downloadProduct);

export const BuyerRoutes = router;
