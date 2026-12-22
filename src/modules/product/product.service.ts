import { Product } from "./product.model.js";
import { IProduct } from "./product.interface.js";

export interface ProductQueryParams {
  search?: string;
  category?: string;
  creatorEmail?: string;
  status?: "Pending" | "Approved" | "Rejected";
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
  });
};

const getAllProducts = async (query: ProductQueryParams) => {
  const filter: Record<string, unknown> = {};

  if (query.status) {
    filter.status = query.status;
  }

  if (query.category && query.category !== "All") {
    filter.category = query.category;
  }

  if (query.creatorEmail) {
    filter.creatorEmail = query.creatorEmail.trim().toLowerCase();
  }

  if (query.search && query.search.trim()) {
    const regex = new RegExp(query.search.trim(), "i");
    filter.$or = [
      { title: regex },
      { shortDescription: regex },
      { fullDescription: regex },
      { creatorName: regex },
      { tags: regex },
    ];
  }

  return Product.find(filter).sort({ createdAt: -1 });
};

const getProductById = async (id: string) => {
  return Product.findById(id);
};

export const ProductService = {
  createProduct,
  getAllProducts,
  getProductById,
};
