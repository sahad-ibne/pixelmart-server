import { Types } from "mongoose";

export interface IDownloadLog {
  buyerEmail: string;
  productId: Types.ObjectId;
  orderId: Types.ObjectId;
  productTitle: string;
  fileType: string;
  downloadCount: number;
  accessedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}
