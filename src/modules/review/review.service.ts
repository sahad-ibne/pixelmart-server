import mongoose from "mongoose";
import { Product } from "../product/product.model.js";
import { Review } from "./review.model.js";

interface FeaturedReviewProduct {
  _id: mongoose.Types.ObjectId;
  title: string;
  category: string;
  thumbnail: string;
}

interface FeaturedReviewRecord {
  _id: mongoose.Types.ObjectId;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt?: Date;
  product: FeaturedReviewProduct;
}

interface FeaturedReviewDetailsRecord extends FeaturedReviewRecord {
  product: FeaturedReviewProduct & {
    fileType: string;
    fileSize: number;
    regularPrice: number;
    discountPrice?: number;
    sellerName: string;
    sellerEmail: string;
  };
}

const recalculateProductRating = async (
  productId: mongoose.Types.ObjectId,
) => {
  const stats = await Review.aggregate([
    { $match: { productId, isRemoved: { $ne: true } } },
    {
      $group: {
        _id: "$productId",
        averageRating: { $avg: "$rating" },
        ratingCount: { $sum: 1 },
      },
    },
  ]);
  await Product.updateOne(
    { _id: productId },
    {
      $set: {
        averageRating: stats[0]?.averageRating
          ? Number(stats[0].averageRating.toFixed(1))
          : 0,
        ratingCount: stats[0]?.ratingCount || 0,
      },
    },
  );
};

const getFeaturedReviews = async (limit: number) => {
  const reviews = await Review.aggregate<FeaturedReviewRecord>([
    { $match: { isRemoved: { $ne: true } } },
    {
      $lookup: {
        from: Product.collection.name,
        localField: "productId",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: "$product" },
    { $match: { "product.status": "Approved" } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $limit: limit },
    {
      $project: {
        reviewerName: 1,
        rating: 1,
        comment: 1,
        createdAt: 1,
        product: {
          _id: "$product._id",
          title: "$product.title",
          category: "$product.category",
          thumbnail: "$product.thumbnail",
        },
      },
    },
  ]);

  return reviews.map((review) => ({
    _id: String(review._id),
    reviewerName: review.reviewerName,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt || null,
    product: {
      _id: String(review.product._id),
      title: review.product.title,
      category: review.product.category,
      thumbnail: review.product.thumbnail,
    },
  }));
};

const getFeaturedReviewDetails = async (id: string) => {
  const [review] = await Review.aggregate<FeaturedReviewDetailsRecord>([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(id),
        isRemoved: { $ne: true },
      },
    },
    {
      $lookup: {
        from: Product.collection.name,
        localField: "productId",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: "$product" },
    { $match: { "product.status": "Approved" } },
    {
      $project: {
        reviewerName: 1,
        rating: 1,
        comment: 1,
        createdAt: 1,
        product: {
          _id: "$product._id",
          title: "$product.title",
          category: "$product.category",
          thumbnail: "$product.thumbnail",
          fileType: "$product.fileType",
          fileSize: "$product.fileSize",
          regularPrice: "$product.regularPrice",
          discountPrice: "$product.discountPrice",
          sellerName: "$product.creatorName",
          sellerEmail: "$product.creatorEmail",
        },
      },
    },
    { $limit: 1 },
  ]);

  if (!review) return null;

  return {
    _id: String(review._id),
    reviewerName: review.reviewerName,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt || null,
    product: {
      _id: String(review.product._id),
      title: review.product.title,
      category: review.product.category,
      thumbnail: review.product.thumbnail,
      fileType: review.product.fileType,
      fileSize: review.product.fileSize,
      regularPrice: review.product.regularPrice,
      discountPrice: review.product.discountPrice,
      sellerName: review.product.sellerName,
      sellerEmail: review.product.sellerEmail,
    },
  };
};

export const ReviewService = {
  recalculateProductRating,
  getFeaturedReviews,
  getFeaturedReviewDetails,
};
