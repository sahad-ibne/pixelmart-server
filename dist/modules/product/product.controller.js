import fs from "fs";
import path from "path";
import { ProductService } from "./product.service.js";
const PERMITTED_FILE_TYPES = [
    "zip",
    "pdf",
    "fig",
    "psd",
    "ai",
    "sketch",
    "xd",
    "blend",
    "svg",
    "png",
    "otf",
    "ttf",
    "woff2",
];
const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;
function parseTagsInput(raw) {
    if (Array.isArray(raw)) {
        return raw.map((t) => String(t).trim()).filter(Boolean);
    }
    if (typeof raw === "string" && raw.trim()) {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed.map((t) => String(t).trim()).filter(Boolean);
            }
        }
        catch {
            // Fallback to comma-separated tags
        }
        return raw
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
    }
    return [];
}
function cleanupUploadedFiles(filesMap) {
    if (!filesMap)
        return;
    for (const list of Object.values(filesMap)) {
        for (const file of list || []) {
            if (file?.path && fs.existsSync(file.path)) {
                fs.unlink(file.path, () => { });
            }
        }
    }
}
const createProduct = async (req, res, next) => {
    const filesMap = req.files;
    try {
        const thumbnailFile = filesMap?.thumbnail?.[0];
        const previewFiles = filesMap?.previewImages || [];
        const productFile = filesMap?.productFile?.[0];
        const body = req.body || {};
        const title = typeof body.title === "string" ? body.title.trim() : "";
        const category = typeof body.category === "string" ? body.category.trim() : "";
        const shortDescription = typeof body.shortDescription === "string"
            ? body.shortDescription.trim()
            : "";
        const fullDescription = typeof body.fullDescription === "string"
            ? body.fullDescription.trim()
            : "";
        const creatorEmail = String(res.locals.authenticatedEmail || "")
            .trim()
            .toLowerCase();
        const creatorName = String(res.locals.currentUser?.name ||
            (creatorEmail ? creatorEmail.split("@")[0] : "")).trim();
        const thumbnailPath = thumbnailFile
            ? `/uploads/products/${thumbnailFile.filename}`
            : typeof body.thumbnail === "string"
                ? body.thumbnail.trim()
                : "";
        const previewImagesList = previewFiles.length > 0
            ? previewFiles.map((f) => `/uploads/products/${f.filename}`)
            : Array.isArray(body.previewImages)
                ? body.previewImages
                    .map((u) => String(u).trim())
                    .filter(Boolean)
                : [];
        const fileStorageKey = productFile
            ? `products/${productFile.filename}`
            : typeof body.fileStorageKey === "string"
                ? body.fileStorageKey.trim()
                : "";
        if (!title ||
            !category ||
            !shortDescription ||
            !fullDescription ||
            !thumbnailPath ||
            previewImagesList.length === 0 ||
            !fileStorageKey ||
            body.regularPrice === undefined ||
            !creatorName ||
            !creatorEmail) {
            cleanupUploadedFiles(filesMap);
            return res.status(400).json({
                success: false,
                message: "Please fill in all required product fields, images, and digital product file.",
            });
        }
        const parsedRegularPrice = Number(body.regularPrice);
        if (Number.isNaN(parsedRegularPrice) || parsedRegularPrice < 0) {
            cleanupUploadedFiles(filesMap);
            return res.status(400).json({
                success: false,
                message: "Regular price must be a valid non-negative number.",
            });
        }
        let parsedDiscountPrice;
        if (body.discountPrice !== undefined &&
            body.discountPrice !== "" &&
            body.discountPrice !== null) {
            parsedDiscountPrice = Number(body.discountPrice);
            if (Number.isNaN(parsedDiscountPrice) ||
                parsedDiscountPrice < 0 ||
                parsedDiscountPrice >= parsedRegularPrice) {
                cleanupUploadedFiles(filesMap);
                return res.status(400).json({
                    success: false,
                    message: "Discount price must be lower than the regular price.",
                });
            }
        }
        const rawFileType = body.fileType ||
            (productFile ? path.extname(productFile.originalname) : "");
        const normalizedFileType = String(rawFileType)
            .trim()
            .toLowerCase()
            .replace(/^\./, "");
        if (!PERMITTED_FILE_TYPES.includes(normalizedFileType)) {
            cleanupUploadedFiles(filesMap);
            return res.status(400).json({
                success: false,
                message: `File type ".${normalizedFileType}" is not permitted.`,
            });
        }
        const parsedFileSize = productFile
            ? productFile.size
            : Number(body.fileSize);
        if (Number.isNaN(parsedFileSize) ||
            parsedFileSize <= 0 ||
            parsedFileSize > MAX_FILE_SIZE_BYTES) {
            cleanupUploadedFiles(filesMap);
            return res.status(400).json({
                success: false,
                message: "File size must be between 1 byte and 100 MB.",
            });
        }
        const tags = parseTagsInput(body.tags);
        // Explicitly ignore any client-supplied status/approval fields;
        // ProductService.createProduct must enforce status: "Pending".
        const data = await ProductService.createProduct({
            title,
            category,
            shortDescription,
            fullDescription,
            thumbnail: thumbnailPath,
            previewImages: previewImagesList,
            fileStorageKey,
            regularPrice: parsedRegularPrice,
            discountPrice: parsedDiscountPrice,
            tags,
            fileType: normalizedFileType,
            fileSize: parsedFileSize,
            sellerId: res.locals.currentUser?._id
                ? String(res.locals.currentUser._id)
                : undefined,
            creatorName,
            creatorEmail,
        });
        return res.status(201).json({
            success: true,
            message: "Product submitted for review with Pending status.",
            data,
        });
    }
    catch (error) {
        cleanupUploadedFiles(filesMap);
        return next(error);
    }
};
const getAllProducts = async (req, res, next) => {
    try {
        const toOptionalNumber = (value) => {
            if (typeof value !== "string" || value.trim() === "")
                return undefined;
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : undefined;
        };
        const query = {
            search: typeof req.query.search === "string" ? req.query.search : undefined,
            category: typeof req.query.category === "string" ? req.query.category : undefined,
            creatorEmail: typeof req.query.creatorEmail === "string"
                ? req.query.creatorEmail
                : undefined,
            status: req.query.status === "Pending" ||
                req.query.status === "Approved" ||
                req.query.status === "Rejected" ||
                req.query.status === "All"
                ? req.query.status
                : undefined,
            minPrice: toOptionalNumber(req.query.minPrice),
            maxPrice: toOptionalNumber(req.query.maxPrice),
            minRating: toOptionalNumber(req.query.rating),
            fileType: typeof req.query.fileType === "string" ? req.query.fileType : undefined,
            sort: req.query.sort === "price-low" ||
                req.query.sort === "price-high" ||
                req.query.sort === "recent" ||
                req.query.sort === "popular"
                ? req.query.sort
                : "recent",
            page: toOptionalNumber(req.query.page),
            limit: toOptionalNumber(req.query.limit),
        };
        const data = await ProductService.getAllProducts(query);
        return res.status(200).json({
            success: true,
            data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const getProductById = async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const data = await ProductService.getProductById(id);
        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Product not found.",
            });
        }
        return res.status(200).json({
            success: true,
            data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const getMyProducts = async (req, res, next) => {
    try {
        const email = res.locals.authenticatedEmail;
        if (typeof email !== "string" || !email.trim()) {
            return res.status(401).json({
                success: false,
                message: "A valid seller session is required.",
            });
        }
        const parsePositiveInteger = (value, fallback) => {
            if (value === undefined)
                return fallback;
            if (typeof value !== "string" || !/^\d+$/.test(value))
                return null;
            const parsed = Number(value);
            return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
        };
        const page = parsePositiveInteger(req.query.page, 1);
        const limit = parsePositiveInteger(req.query.limit, 100);
        if (page === null || limit === null || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100.",
            });
        }
        const data = await ProductService.getSellerProducts(email.trim().toLowerCase(), page, limit);
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const getMyProductById = async (req, res, next) => {
    try {
        const email = res.locals.authenticatedEmail;
        if (typeof email !== "string" || !email.trim()) {
            return res.status(401).json({
                success: false,
                message: "A valid seller session is required.",
            });
        }
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const product = await ProductService.getSellerProductById(id, email);
        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found.",
            });
        }
        return res.status(200).json({ success: true, data: product });
    }
    catch (error) {
        return next(error);
    }
};
const updateMyProduct = async (req, res, next) => {
    try {
        const email = res.locals.authenticatedEmail;
        if (typeof email !== "string" || !email.trim()) {
            return res.status(401).json({
                success: false,
                message: "A valid seller session is required.",
            });
        }
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await ProductService.updateSellerProduct(id, email, req.body);
        if ("code" in result) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res.status(200).json({
            success: true,
            message: "Product updated and submitted for re-approval.",
            data: result.data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const archiveMyProduct = async (req, res, next) => {
    try {
        const email = res.locals.authenticatedEmail;
        if (typeof email !== "string" || !email.trim()) {
            return res.status(401).json({
                success: false,
                message: "A valid seller session is required.",
            });
        }
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await ProductService.archiveSellerProduct(id, email);
        if ("code" in result) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res.status(200).json({
            success: true,
            message: "Product archived.",
            data: result.data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const restoreMyProduct = async (req, res, next) => {
    try {
        const email = res.locals.authenticatedEmail;
        if (typeof email !== "string" || !email.trim()) {
            return res.status(401).json({
                success: false,
                message: "A valid seller session is required.",
            });
        }
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await ProductService.restoreSellerProduct(id, email);
        if ("code" in result) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res.status(200).json({
            success: true,
            message: "Product restored and submitted for re-approval.",
            data: result.data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const getAllProductsForAdmin = async (req, res, next) => {
    try {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 50;
        const status = typeof req.query.status === "string" ? req.query.status : undefined;
        const search = typeof req.query.search === "string" ? req.query.search : undefined;
        const data = await ProductService.getAllProductsForAdmin({
            status,
            search,
            page,
            limit,
        });
        return res.status(200).json({
            success: true,
            data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const updateProductStatus = async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const { status, rejectionReason } = req.body || {};
        if (!["Pending", "Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be Pending, Approved, or Rejected.",
            });
        }
        const updated = await ProductService.updateProductStatus(id, status, rejectionReason);
        if (!updated) {
            return res.status(404).json({
                success: false,
                message: "Product not found.",
            });
        }
        return res.status(200).json({
            success: true,
            message: `Product status updated to ${status}.`,
            data: updated,
        });
    }
    catch (error) {
        return next(error);
    }
};
export const ProductController = {
    createProduct,
    getAllProducts,
    getProductById,
    getMyProducts,
    getMyProductById,
    updateMyProduct,
    archiveMyProduct,
    restoreMyProduct,
    getAllProductsForAdmin,
    updateProductStatus,
};
