import mongoose, { Schema, Model } from "mongoose";
import { IProduct } from "./product.interface.js";

const productSchema = new Schema<IProduct>(
  {
    title: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    shortDescription: {
      type: String,
      required: true,
      trim: true,
      maxlength: 220,
    },
    fullDescription: { type: String, required: true, trim: true },
    thumbnail: { type: String, required: true, trim: true },
    previewImages: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => Array.isArray(arr) && arr.length > 0,
        message: "At least one preview image is required.",
      },
    },
    fileStorageKey: { type: String, required: true, trim: true, select: false },
    regularPrice: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 },
    tags: { type: [String], default: [] },
    fileType: { type: String, required: true, lowercase: true, trim: true },
    fileSize: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },
    rejectionReason: { type: String, default: "", trim: true, maxlength: 500 },
    isArchived: { type: Boolean, default: false },
    archivedAt: { type: Date, default: null },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    salesCount: { type: Number, default: 0, min: 0 },
    sellerId: { type: String, trim: true },
    creatorName: { type: String, required: true, trim: true },
    creatorEmail: { type: String, required: true, lowercase: true, trim: true },
  },
  { timestamps: true },
);

export const Product: Model<IProduct> =
  mongoose.models.Product || mongoose.model<IProduct>("Product", productSchema);
