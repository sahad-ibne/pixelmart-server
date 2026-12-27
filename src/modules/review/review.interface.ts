import { Types } from "mongoose";

export interface IReview {
  buyerEmail: string;
  reviewerName: string;
  productId: Types.ObjectId;
  rating: number;
  comment: string;
  isRemoved?: boolean;
  moderationReason?: string;
  moderatedBy?: string;
  moderatedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}
