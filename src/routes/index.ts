import { Router } from "express";
import { UserRoutes } from "../modules/user/user.route.js";
import { ProductRoutes } from "../modules/product/product.route.js";
import { AdminRoutes } from "../modules/admin/admin.route.js";
import { PaymentRoutes } from "../modules/payment/payment.route.js";
import { BuyerRoutes } from "../modules/buyer/buyer.route.js";
import { ReviewRoutes } from "../modules/review/review.route.js";
import { SellerApplicationRoutes } from "../modules/seller-application/seller-application.route.js";
const router = Router();
router.use("/users", UserRoutes);
router.use("/products", ProductRoutes);
router.use("/admin", AdminRoutes);
router.use("/payments", PaymentRoutes);
router.use("/buyer", BuyerRoutes);
router.use("/reviews", ReviewRoutes);
router.use("/seller-applications", SellerApplicationRoutes);

export default router;
