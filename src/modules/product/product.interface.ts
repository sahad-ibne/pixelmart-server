export type ProductStatus = "Pending" | "Approved" | "Rejected";

export interface IProduct {
  title: string;
  category: string;
  shortDescription: string;
  fullDescription: string;
  thumbnail: string;
  previewImages: string[];
  fileStorageKey: string;
  regularPrice: number;
  discountPrice?: number;
  tags: string[];
  fileType: string;
  fileSize: number;
  status: ProductStatus;
  rejectionReason?: string;
  isArchived?: boolean;
  archivedAt?: Date | null;
  averageRating?: number;
  ratingCount?: number;
  salesCount?: number;
  sellerId?: string;
  creatorName: string;
  creatorEmail: string;
  createdAt?: Date;
  updatedAt?: Date;
}
