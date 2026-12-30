import { Product } from "./product.model.js";
import { IProduct } from "./product.interface.js";
import { Review } from "../review/review.model.js";
import mongoose from "mongoose";

export interface ProductQueryParams {
  search?: string;
  category?: string;
  creatorEmail?: string;
  status?: "All" | "Pending" | "Approved" | "Rejected";
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  fileType?: string;
  sort?: "price-low" | "price-high" | "recent" | "popular";
  page?: number;
  limit?: number;
}

const createProduct = async (payload: Omit<IProduct, "status">) => {
  const normalizedTags = Array.isArray(payload.tags)
    ? payload.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)
    : [];

  return Product.create({
    ...payload,
    fileType: payload.fileType.trim().toLowerCase(),
    creatorEmail: payload.creatorEmail.trim().toLowerCase(),
    tags: normalizedTags,
    status: "Pending",
    averageRating: 0,
    ratingCount: 0,
    salesCount: 0,
  });
};

const getAllProducts = async (query: ProductQueryParams) => {
  const filter: Record<string, unknown> = {};
  const page = query.page && query.page > 0 ? query.page : 1;
  const limit = query.limit && query.limit > 0 ? query.limit : 12;
  const skip = (page - 1) * limit;

  filter.status = "Approved";
  filter.isArchived = { $ne: true };
  if (query.creatorEmail) {
    filter.creatorEmail = query.creatorEmail.trim().toLowerCase();
  }

  if (query.category && query.category !== "All") {
    filter.category = query.category;
  }

  if (query.category && query.category !== "All") {
    filter.category = query.category;
  }

  if (query.search && query.search.trim()) {
    const escapedSearch = query.search
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escapedSearch, "i");
    filter.$or = [
      { title: regex },
      { shortDescription: regex },
      { fullDescription: regex },
      { creatorName: regex },
      { tags: regex },
      { category: regex },
      { fileType: regex },
    ];
  }

  if (query.fileType && query.fileType !== "All") {
    filter.fileType = query.fileType.toLowerCase().replace(/^\./, "");
  }

  if (typeof query.minRating === "number" && query.minRating > 0) {
    filter.averageRating = { $gte: query.minRating };
  }

  if (
    typeof query.minPrice === "number" ||
    typeof query.maxPrice === "number"
  ) {
    const effectivePrice = {
      $ifNull: ["$discountPrice", "$regularPrice"],
    };
    const priceConditions: Record<string, unknown>[] = [];

    if (typeof query.minPrice === "number") {
      priceConditions.push({ $gte: [effectivePrice, query.minPrice] });
    }

    if (typeof query.maxPrice === "number") {
      priceConditions.push({ $lte: [effectivePrice, query.maxPrice] });
    }

    filter.$expr =
      priceConditions.length === 1
        ? priceConditions[0]
        : { $and: priceConditions };
  }

  if (query.sort === "price-low" || query.sort === "price-high") {
    const [result] = await Product.aggregate([
      { $match: filter },
      {
        $addFields: {
          effectivePrice: {
            $ifNull: ["$discountPrice", "$regularPrice"],
          },
        },
      },
      { $sort: { effectivePrice: query.sort === "price-low" ? 1 : -1 } },
      {
        $facet: {
          products: [{ $skip: skip }, { $limit: limit }],
          metadata: [{ $count: "total" }],
        },
      },
    ]);

    const metadata = result.metadata?.[0];
    const total = metadata?.total || 0;

    return {
      products: result.products || [],
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  let sort: Record<string, 1 | -1> = { createdAt: -1 };
  if (query.sort === "popular") {
    sort = { salesCount: -1, averageRating: -1 };
  }

  const [products, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getProductById = async (id: string) => {
  const product = await Product.findOne({
    _id: id,
    status: "Approved",
    isArchived: { $ne: true },
  }).lean();
  if (!product) return null;

  const reviewDocs = await Review.find({
    productId: product._id,
    isRemoved: { $ne: true },
  })
    .sort({ createdAt: -1 })
    .lean();

  const reviews = reviewDocs.map((review) => ({
    _id: String(review._id),
    userName: review.reviewerName,
    rating: review.rating,
    comment: review.comment,
    verified: true,
    createdAt: review.createdAt,
  }));

  return {
    ...product,
    rating: product.averageRating || 0,
    reviews,
  };
};

const getSellerProducts = async (
  creatorEmail: string,
  page = 1,
  limit = 100,
) => {
  const filter = { creatorEmail: creatorEmail.trim().toLowerCase() };
  const skip = (page - 1) * limit;
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getAllProductsForAdmin = async (query: {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  const filter: Record<string, unknown> = {};
  filter.isArchived = { $ne: true };
  const page = query.page && query.page > 0 ? query.page : 1;
  const limit = query.limit && query.limit > 0 ? query.limit : 50;
  const skip = (page - 1) * limit;

  if (query.status && query.status !== "All") {
    filter.status = query.status;
  }

  if (query.search && query.search.trim()) {
    const regex = new RegExp(query.search.trim(), "i");
    filter.$or = [
      { title: regex },
      { creatorName: regex },
      { creatorEmail: regex },
      { category: regex },
    ];
  }

  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getSellerProductById = async (id: string, creatorEmail: string) => {
  if (!mongoose.isValidObjectId(id)) return null;
  return Product.findOne({
    _id: id,
    creatorEmail: creatorEmail.trim().toLowerCase(),
  }).lean();
};

type SellerProductMutationResult =
  | { error: string; code: 400 | 404 | 409 }
  | {
      data: NonNullable<Awaited<ReturnType<typeof Product.findByIdAndUpdate>>>;
    };

const updateSellerProduct = async (
  id: string,
  creatorEmail: string,
  payload: unknown,
): Promise<SellerProductMutationResult> => {
  if (!mongoose.isValidObjectId(id)) {
    return { error: "Invalid product ID.", code: 400 };
  }
  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return { error: "A product update object is required.", code: 400 };
  }

  const source = payload as Record<string, unknown>;
  const allowedFields = new Set([
    "title",
    "category",
    "shortDescription",
    "fullDescription",
    "regularPrice",
    "discountPrice",
    "tags",
  ]);
  const invalidField = Object.keys(source).find(
    (field) => !allowedFields.has(field),
  );
  if (invalidField) {
    return {
      error: `The ${invalidField} field cannot be updated here.`,
      code: 400,
    };
  }
  if (Object.keys(source).length === 0) {
    return { error: "At least one product field is required.", code: 400 };
  }

  const updates: Partial<IProduct> = {};
  for (const field of [
    "title",
    "category",
    "shortDescription",
    "fullDescription",
  ] as const) {
    if (!(field in source)) continue;
    const value = source[field];
    if (typeof value !== "string" || !value.trim()) {
      return { error: `${field} cannot be empty.`, code: 400 };
    }
    if (field === "shortDescription" && value.trim().length > 220) {
      return {
        error: "Short description must be 220 characters or fewer.",
        code: 400,
      };
    }
    updates[field] = value.trim();
  }

  if ("regularPrice" in source) {
    const price = source.regularPrice;
    if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
      return {
        error: "Regular price must be a valid non-negative number.",
        code: 400,
      };
    }
    updates.regularPrice = price;
  }

  let clearDiscountPrice = false;
  if ("discountPrice" in source) {
    const price = source.discountPrice;
    if (price === null) {
      clearDiscountPrice = true;
    } else if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      return {
        error: "Discount price must be a valid non-negative number or null.",
        code: 400,
      };
    } else {
      updates.discountPrice = price;
    }
  }

  if ("tags" in source) {
    if (
      !Array.isArray(source.tags) ||
      source.tags.some((tag) => typeof tag !== "string")
    ) {
      return { error: "Tags must be an array of strings.", code: 400 };
    }
    updates.tags = (source.tags as string[])
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean);
  }

  const normalizedEmail = creatorEmail.trim().toLowerCase();
  const currentProduct = await Product.findOne({
    _id: id,
    creatorEmail: normalizedEmail,
  });
  if (!currentProduct) {
    return { error: "Product not found.", code: 404 };
  }
  if (currentProduct.isArchived) {
    return {
      error: "Restore this product before editing it.",
      code: 409,
    };
  }

  const regularPrice = updates.regularPrice ?? currentProduct.regularPrice;
  const discountPrice = clearDiscountPrice
    ? undefined
    : (updates.discountPrice ?? currentProduct.discountPrice);
  if (discountPrice !== undefined && discountPrice >= regularPrice) {
    return {
      error: "Discount price must be lower than the regular price.",
      code: 400,
    };
  }

  const setFields: Record<string, unknown> = {
    ...updates,
    status: "Pending",
    rejectionReason: "",
  };
  const updateOperation: {
    $set: Record<string, unknown>;
    $unset?: Record<string, 1>;
  } = { $set: setFields };
  if (clearDiscountPrice) {
    delete updateOperation.$set.discountPrice;
    updateOperation.$unset = { discountPrice: 1 };
  }

  const updatedProduct = await Product.findOneAndUpdate(
    {
      _id: id,
      creatorEmail: normalizedEmail,
      isArchived: { $ne: true },
    },
    updateOperation,
    { new: true, runValidators: true },
  );
  if (!updatedProduct) {
    return { error: "Product not found.", code: 404 };
  }
  return { data: updatedProduct };
};

const archiveSellerProduct = async (
  id: string,
  creatorEmail: string,
): Promise<SellerProductMutationResult> => {
  if (!mongoose.isValidObjectId(id)) {
    return { error: "Invalid product ID.", code: 400 as const };
  }
  const normalizedEmail = creatorEmail.trim().toLowerCase();
  const archivedProduct = await Product.findOneAndUpdate(
    {
      _id: id,
      creatorEmail: normalizedEmail,
      isArchived: { $ne: true },
    },
    { $set: { isArchived: true, archivedAt: new Date() } },
    { new: true },
  );
  if (archivedProduct) return { data: archivedProduct };

  const ownedProduct = await Product.exists({
    _id: id,
    creatorEmail: normalizedEmail,
  });
  return ownedProduct
    ? { error: "Product is already archived.", code: 409 as const }
    : { error: "Product not found.", code: 404 as const };
};

const restoreSellerProduct = async (
  id: string,
  creatorEmail: string,
): Promise<SellerProductMutationResult> => {
  if (!mongoose.isValidObjectId(id)) {
    return { error: "Invalid product ID.", code: 400 as const };
  }
  const normalizedEmail = creatorEmail.trim().toLowerCase();
  const restoredProduct = await Product.findOneAndUpdate(
    { _id: id, creatorEmail: normalizedEmail, isArchived: true },
    {
      $set: {
        isArchived: false,
        archivedAt: null,
        status: "Pending",
        rejectionReason: "",
      },
    },
    { new: true, runValidators: true },
  );
  if (restoredProduct) return { data: restoredProduct };

  const ownedProduct = await Product.exists({
    _id: id,
    creatorEmail: normalizedEmail,
  });
  return ownedProduct
    ? { error: "Product is not archived.", code: 409 as const }
    : { error: "Product not found.", code: 404 as const };
};

const updateProductStatus = async (
  id: string,
  status: "Pending" | "Approved" | "Rejected",
  rejectionReason?: string,
) => {
  const updateData: Record<string, unknown> = { status };

  if (status === "Rejected") {
    updateData.rejectionReason =
      rejectionReason?.trim() || "Did not meet quality guidelines.";
  } else {
    updateData.rejectionReason = "";
  }

  return Product.findByIdAndUpdate(id, updateData, { new: true });
};

export const ProductService = {
  createProduct,
  getAllProducts,
  getSellerProducts,
  getSellerProductById,
  updateSellerProduct,
  archiveSellerProduct,
  restoreSellerProduct,
  getAllProductsForAdmin,
  updateProductStatus,
  getProductById,
};
