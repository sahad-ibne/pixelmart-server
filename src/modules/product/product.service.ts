import { Product } from "./product.model.js";
import { IProduct } from "./product.interface.js";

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

export const ProductService = {
  createProduct,
};
