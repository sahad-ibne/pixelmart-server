import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";
import { requireAdmin } from "../../middlewares/requireRole.js";

const router = Router();

router.get(
  "/admin",
  requireAuthenticatedUser,
  requireAdmin,
  PaymentController.getAdminPayments,
);

router.post("/create-checkout-session", PaymentController.createCheckoutSession);

export const PaymentRoutes = router;
