import mongoose, { Model, Schema } from "mongoose";
import { IDownloadLog } from "./download.interface.js";

const downloadSchema = new Schema<IDownloadLog>(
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
    orderId: {
      type: Schema.Types.ObjectId,
      required: true,
      ref: "Order",
      index: true,
    },
    productTitle: { type: String, required: true, trim: true },
    fileType: { type: String, required: true, lowercase: true, trim: true },
    downloadCount: { type: Number, default: 0, min: 0 },
    accessedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export const DownloadLog: Model<IDownloadLog> =
  mongoose.models.DownloadLog ||
  mongoose.model<IDownloadLog>("DownloadLog", downloadSchema);
