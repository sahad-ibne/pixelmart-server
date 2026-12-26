import { Types } from "mongoose";

export type PaymentStatus = "pending" | "paid" | "failed";

export interface IOrder {
  buyerEmail: string;
  productId: Types.ObjectId;
  sellerEmail: string;
  title: string;
  thumbnail: string;
  fileType: string;
  fileStorageKey: string;
  amount: number;
  stripeSessionId: string;
  stripePaymentIntentId?: string;
  paymentStatus: PaymentStatus;
  status: "pending" | "completed" | "failed";
  isVerified: boolean;
  validatedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
