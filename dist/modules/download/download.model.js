import mongoose, { Schema } from "mongoose";
const downloadSchema = new Schema({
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
}, { timestamps: true });
export const DownloadLog = mongoose.models.DownloadLog ||
    mongoose.model("DownloadLog", downloadSchema);
