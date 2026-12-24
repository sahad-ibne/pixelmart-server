import { Types } from "mongoose";

export interface IReview {
  buyerEmail: string;
  reviewerName: string;
  productId: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt?: Date;
  updatedAt?: Date;
}
