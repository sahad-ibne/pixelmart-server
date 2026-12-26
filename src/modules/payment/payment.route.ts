import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";
import { requireAdmin } from "../../middlewares/requireRole.js";
import { requireActiveUser } from "../../middlewares/requireActiveUser.js";

const router = Router();

router.get(
  "/admin",
  requireAuthenticatedUser,
  requireAdmin,
  PaymentController.getAdminPayments,
);

router.post(
  "/create-checkout-session",
  requireAuthenticatedUser,
  requireActiveUser,
  PaymentController.createCheckoutSession,
);
router.post(
  "/verify-checkout-session",
  requireAuthenticatedUser,
  requireActiveUser,
  PaymentController.verifyCheckoutSession,
);

export const PaymentRoutes = router;
