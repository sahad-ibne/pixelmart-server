import mongoose, { Schema } from "mongoose";
const userSchema = new Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    image: {
        type: String,
        default: "",
    },
    role: {
        type: String,
        enum: ["Buyer", "Seller", "Admin"],
        default: "Buyer",
        index: true,
    },
    status: {
        type: String,
        enum: ["Active", "Blocked"],
        default: "Active",
        index: true,
    },
    phone: {
        type: String,
        default: "",
        trim: true,
    },
    bio: {
        type: String,
        default: "",
        trim: true,
    },
    storeName: {
        type: String,
        default: "",
        trim: true,
    },
    website: {
        type: String,
        default: "",
        trim: true,
    },
    location: {
        type: String,
        default: "",
        trim: true,
    },
    wishlist: [
        {
            type: Schema.Types.ObjectId,
            ref: "Product",
        },
    ],
    isVerifiedSeller: {
        type: Boolean,
        default: false,
    },
    authUserId: {
        type: String,
        unique: true,
        sparse: true,
    },
}, {
    timestamps: true, // automatically adds createdAt (Registration Date) & updatedAt
    versionKey: false,
});
export const User = mongoose.model("User", userSchema);
