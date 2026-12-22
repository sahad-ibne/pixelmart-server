import { Router } from "express";
import { ProductController } from "./product.controller.js";

const router = Router();

router.post("/", ProductController.createProduct);

export const ProductRoutes = router;
