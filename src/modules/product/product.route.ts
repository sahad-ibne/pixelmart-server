import fs from "fs";
import path from "path";
import { Router } from "express";
import multer from "multer";
import { ProductController } from "./product.controller.js";
import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";
import { requireActiveUser } from "../../middlewares/requireActiveUser.js";
import { requireSeller } from "../../middlewares/requireRole.js";

const router = Router();

const privateDir = path.join(process.cwd(), "private_uploads", "products");
fs.mkdirSync(privateDir, { recursive: true });

const publicUploadsDir = path.join(process.cwd(), "uploads", "products");
fs.mkdirSync(publicUploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      if (file.fieldname === "productFile") {
        cb(null, privateDir);
      } else {
        cb(null, publicUploadsDir);
      }
    },
    filename: (_req, file, cb) => {
      const safeName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`;
      cb(null, safeName);
    },
  }),
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
});

router.post(
  "/",
  requireAuthenticatedUser,
  requireActiveUser,
  requireSeller,
  upload.fields([
    { name: "thumbnail", maxCount: 1 },
    { name: "previewImages", maxCount: 6 },
    { name: "productFile", maxCount: 1 },
  ]),
  ProductController.createProduct,
);
router.get("/", ProductController.getAllProducts);
router.get("/:id", ProductController.getProductById);
router.get("/admin/all", ProductController.getAllProductsForAdmin);
router.patch("/:id/status", ProductController.updateProductStatus);

export const ProductRoutes = router;
