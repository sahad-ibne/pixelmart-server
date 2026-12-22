import { Router } from "express";
import { ProductController } from "./product.controller.js";

const router = Router();

router.post("/", ProductController.createProduct);
router.get("/", ProductController.getAllProducts);
router.get("/:id", ProductController.getProductById);

export const ProductRoutes = router;
