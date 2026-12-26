import { Types } from "mongoose";

export type UserRole = "Buyer" | "Seller" | "Admin";
export type AccountStatus = "Active" | "Blocked";

export interface IUser {
  name: string;
  email: string;
  image?: string;
  role: string;
  status: string;
  phone?: string;
  bio?: string;
  storeName?: string;
  website?: string;
  location?: string;
  // Optional 1: Wishlist (embedded to keep the 6-collection design unchanged)
  wishlist: Types.ObjectId[];
  // Optional 4: Seller Verification badge
  isVerifiedSeller?: boolean;
  // Helpful if you link directly to Better Auth's user record ID
  authUserId?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
