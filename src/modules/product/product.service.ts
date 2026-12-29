import { Product } from "./product.model.js";
import { IProduct } from "./product.interface.js";
import { Review } from "../review/review.model.js";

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
  const product = await Product.findOne({ _id: id, status: "Approved" }).lean();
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
  getAllProductsForAdmin,
  updateProductStatus,
  getProductById,
};
