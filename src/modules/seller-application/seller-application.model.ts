import mongoose, { Schema, Document } from "mongoose";

export type SellerApplicationStatus = "Pending" | "Approved" | "Rejected";

export interface ISellerApplication extends Document {
  userId: mongoose.Types.ObjectId;
  userEmail: string;
  userName: string;
  storeName: string;
  storeDescription: string;
  phone: string;
  country: string;
  portfolioUrl?: string;
  categories: string[];
  status: SellerApplicationStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SellerApplicationSchema = new Schema<ISellerApplication>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    userEmail: { type: String, required: true, lowercase: true, trim: true },
    userName: { type: String, required: true, trim: true },
    storeName: { type: String, required: true, trim: true },
    storeDescription: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
    portfolioUrl: { type: String, trim: true, default: "" },
    categories: [{ type: String, trim: true }],
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
      index: true,
    },
    rejectionReason: { type: String, default: "" },
    reviewedBy: { type: String, default: "" },
    reviewedAt: { type: Date },
  },
  { timestamps: true },
);

export const SellerApplication = mongoose.model<ISellerApplication>(
  "SellerApplication",
  SellerApplicationSchema,
);
