import { Request, Response, NextFunction } from "express";
import { ProductService, ProductQueryParams } from "./product.service.js";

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

const createProduct = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const {
      title,
      category,
      shortDescription,
      fullDescription,
      thumbnail,
      previewImages,
      fileStorageKey,
      regularPrice,
      discountPrice,
      tags,
      fileType,
      fileSize,
      creatorName,
      creatorEmail,
      sellerId,
    } = req.body;

    if (
      !title?.trim() ||
      !category?.trim() ||
      !shortDescription?.trim() ||
      !fullDescription?.trim() ||
      !thumbnail?.trim() ||
      !Array.isArray(previewImages) ||
      previewImages.length === 0 ||
      !fileStorageKey?.trim() ||
      regularPrice === undefined ||
      !fileType?.trim() ||
      fileSize === undefined ||
      !creatorName?.trim() ||
      !creatorEmail?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all required product fields.",
      });
    }

    const parsedRegularPrice = Number(regularPrice);
    if (Number.isNaN(parsedRegularPrice) || parsedRegularPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "Regular price must be a valid non-negative number.",
      });
    }

    let parsedDiscountPrice: number | undefined;
    if (
      discountPrice !== undefined &&
      discountPrice !== "" &&
      discountPrice !== null
    ) {
      parsedDiscountPrice = Number(discountPrice);
      if (
        Number.isNaN(parsedDiscountPrice) ||
        parsedDiscountPrice < 0 ||
        parsedDiscountPrice >= parsedRegularPrice
      ) {
        return res.status(400).json({
          success: false,
          message: "Discount price must be lower than the regular price.",
        });
      }
    }

    const normalizedFileType = String(fileType)
      .trim()
      .toLowerCase()
      .replace(/^\./, "");
    if (!PERMITTED_FILE_TYPES.includes(normalizedFileType)) {
      return res.status(400).json({
        success: false,
        message: `File type ".${normalizedFileType}" is not permitted.`,
      });
    }

    const parsedFileSize = Number(fileSize);
    if (
      Number.isNaN(parsedFileSize) ||
      parsedFileSize <= 0 ||
      parsedFileSize > MAX_FILE_SIZE_BYTES
    ) {
      return res.status(400).json({
        success: false,
        message: "File size must be between 1 byte and 100 MB.",
      });
    }

    const data = await ProductService.createProduct({
      title: title.trim(),
      category: category.trim(),
      shortDescription: shortDescription.trim(),
      fullDescription: fullDescription.trim(),
      thumbnail: thumbnail.trim(),
      previewImages: previewImages
        .map((url: string) => String(url).trim())
        .filter(Boolean),
      fileStorageKey: fileStorageKey.trim(),
      regularPrice: parsedRegularPrice,
      discountPrice: parsedDiscountPrice,
      tags: Array.isArray(tags) ? tags : [],
      fileType: normalizedFileType,
      fileSize: parsedFileSize,
      sellerId,
      creatorName: creatorName.trim(),
      creatorEmail: creatorEmail.trim().toLowerCase(),
    });

    res.status(201).json({
      success: true,
      message: "Product submitted for review with Pending status.",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getAllProducts = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const query: ProductQueryParams = {
      search:
        typeof req.query.search === "string" ? req.query.search : undefined,
      category:
        typeof req.query.category === "string" ? req.query.category : undefined,
      creatorEmail:
        typeof req.query.creatorEmail === "string"
          ? req.query.creatorEmail
          : undefined,
      status:
        req.query.status === "Pending" ||
        req.query.status === "Approved" ||
        req.query.status === "Rejected"
          ? req.query.status
          : undefined,
    };

    const data = await ProductService.getAllProducts(query);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getProductById = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const data = await ProductService.getProductById(id);

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const ProductController = {
  createProduct,
  getAllProducts,
  getProductById,
};
