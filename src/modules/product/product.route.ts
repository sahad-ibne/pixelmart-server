import fs from "fs";
import path from "path";
import { Router, type RequestHandler } from "express";
import multer from "multer";
import { ProductController } from "./product.controller.js";
import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifyAdmin, verifySeller } from "../../middlewares/requireRole.js";

const router = Router();
const isVercel = process.env.VERCEL === "1";

const privateDir = path.join(process.cwd(), "private_uploads", "products");
const publicUploadsDir = path.join(process.cwd(), "uploads", "products");

if (!isVercel) {
  fs.mkdirSync(privateDir, { recursive: true });
  fs.mkdirSync(publicUploadsDir, { recursive: true });
}

const requirePersistentStorage: RequestHandler = (_req, res, next) => {
  if (isVercel) {
    return res.status(503).json({
      success: false,
      message: "Product uploads require persistent file storage.",
    });
  }
  return next();
};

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
  verifyToken,
  verifySeller,
  requirePersistentStorage,
  upload.fields([
    { name: "thumbnail", maxCount: 1 },
    { name: "previewImages", maxCount: 6 },
    { name: "productFile", maxCount: 1 },
  ]),
  ProductController.createProduct,
);
router.get("/", ProductController.getAllProducts);
router.get("/mine", verifyToken, verifySeller, ProductController.getMyProducts);
router.get(
  "/mine/:id",
  verifyToken,
  verifySeller,
  ProductController.getMyProductById,
);
router.get(
  "/admin/all",
  verifyToken,
  verifyAdmin,
  ProductController.getAllProductsForAdmin,
);
router.patch(
  "/:id",
  verifyToken,
  verifySeller,
  ProductController.updateMyProduct,
);
router.delete(
  "/:id",
  verifyToken,
  verifySeller,
  ProductController.archiveMyProduct,
);
router.patch(
  "/:id/restore",
  verifyToken,
  verifySeller,
  ProductController.restoreMyProduct,
);
router.patch(
  "/:id/status",
  verifyToken,
  verifyAdmin,
  ProductController.updateProductStatus,
);
router.get("/:id", ProductController.getProductById);

export const ProductRoutes = router;
