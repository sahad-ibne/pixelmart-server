import mongoose, { Schema } from "mongoose";
const SellerApplicationSchema = new Schema({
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
}, { timestamps: true });
export const SellerApplication = mongoose.model("SellerApplication", SellerApplicationSchema);
