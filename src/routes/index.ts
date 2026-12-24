import { Router } from "express";
import { UserRoutes } from "../modules/user/user.route.js";
import { ProductRoutes } from "../modules/product/product.route.js";
import { AdminRoutes } from "../modules/admin/admin.route.js";
const router = Router();
const moduleRoutes = [
  {
    path: "/users",
    route: UserRoutes,
  },
];
moduleRoutes.forEach((route) => {
  router.use(route.path, route.route);
  router.use("/products", ProductRoutes);
  router.use("/admin", AdminRoutes);
});

export default router;
