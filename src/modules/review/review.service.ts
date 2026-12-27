import mongoose from "mongoose";
import { Product } from "../product/product.model.js";
import { Review } from "./review.model.js";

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

export const ReviewService = {
  recalculateProductRating,
};
