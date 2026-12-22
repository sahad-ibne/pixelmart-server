import mongoose, { Schema, model, Types } from "mongoose";

export type UserRole = "Buyer" | "Seller" | "Admin";
export type AccountStatus = "Active" | "Blocked";

export interface IUser {
  name: string;
  email: string;
  image?: string;
  role: UserRole;
  status: AccountStatus;
  phone?: string;
  bio?: string;
  // Optional 1: Wishlist (embedded to keep the 6-collection design unchanged)
  wishlist: Types.ObjectId[];
  // Optional 4: Seller Verification badge
  isVerifiedSeller?: boolean;
  // Helpful if you link directly to Better Auth's user record ID
  authUserId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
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
  },
  {
    timestamps: true, // automatically adds createdAt (Registration Date) & updatedAt
    versionKey: false,
  },
);

export const User = mongoose.model<IUser>("User", userSchema);
