import mongoose, { Model, Schema } from "mongoose";
import { IOrder } from "./order.interface.js";

const orderSchema = new Schema<IOrder>(
  {
    buyerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    productId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Product",
      index: true,
    },
    sellerEmail: { type: String, required: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    thumbnail: { type: String, required: true, trim: true },
    fileType: { type: String, required: true, lowercase: true, trim: true },
    fileStorageKey: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    stripeSessionId: { type: String, required: true, trim: true, index: true },
    stripePaymentIntentId: { type: String, trim: true, default: "", index: true },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "completed", "failed"],
      default: "pending",
    },
    isVerified: { type: Boolean, default: false },
    validatedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const Order: Model<IOrder> =
  mongoose.models.Order || mongoose.model<IOrder>("Order", orderSchema);
