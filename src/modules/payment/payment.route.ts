import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifyAdmin, verifyBuyer } from "../../middlewares/requireRole.js";

const router = Router();

router.get(
  "/admin",
  verifyToken,
  verifyAdmin,
  PaymentController.getAdminPayments,
);

router.post(
  "/create-checkout-session",
  verifyToken,
  verifyBuyer,
  PaymentController.createCheckoutSession,
);
router.post(
  "/verify-checkout-session",
  verifyToken,
  verifyBuyer,
  PaymentController.verifyCheckoutSession,
);

export const PaymentRoutes = router;
