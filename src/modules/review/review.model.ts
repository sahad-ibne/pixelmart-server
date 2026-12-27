import mongoose, { Model, Schema } from "mongoose";
import { IReview } from "./review.interface.js";

const reviewSchema = new Schema<IReview>(
  {
    buyerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    reviewerName: { type: String, required: true, trim: true },
    productId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Product",
      index: true,
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    isRemoved: { type: Boolean, default: false, index: true },
    moderationReason: { type: String, default: "", trim: true, maxlength: 500 },
    moderatedBy: { type: String, default: "", lowercase: true, trim: true },
    moderatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

reviewSchema.index({ buyerEmail: 1, productId: 1 }, { unique: true });

export const Review: Model<IReview> =
  mongoose.models.Review || mongoose.model<IReview>("Review", reviewSchema);
