import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { Order } from "../order/order.model.js";
import { Product } from "../product/product.model.js";
import { Review } from "./review.model.js";

const getBuyerEmail = (req: Request) =>
  String(
    (req as any).user?.email ||
    req.query.buyerEmail ||
    req.body?.buyerEmail ||
    req.headers["x-user-email"] ||
    "",
  ).trim().toLowerCase();

const recalculateProductRating = async (productId: mongoose.Types.ObjectId) => {
  const stats = await Review.aggregate([
    { $match: { productId } },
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

const getMyReviews = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const buyerEmail = getBuyerEmail(req);
    if (!buyerEmail) {
      return res.status(400).json({
        success: false,
        message: "Buyer email is required.",
      });
    }

    const paidOrders = await Order.find({
      buyerEmail,
      paymentStatus: "paid",
      status: "completed",
      isVerified: true,
    }).sort({ createdAt: -1 }).lean();

    const uniqueProductIds = Array.from(
      new Set(paidOrders.map((order) => String(order.productId))),
    );
    const products = await Product.find({
      _id: { $in: uniqueProductIds },
      status: "Approved",
    }).lean();
    const productMap = new Map(
      products.map((product) => [String(product._id), product]),
    );

    const submittedIds = new Set(
      (
        await Review.find({ buyerEmail }).select("productId").lean()
      ).map((review) => String(review.productId)),
    );
    const eligibleProducts = products
      .filter(
        (product) =>
          !submittedIds.has(String(product._id)) &&
          String(product.creatorEmail || "").toLowerCase() !== buyerEmail,
      )
      .map((product) => ({
        productId: String(product._id),
        title: product.title,
        thumbnail: product.thumbnail,
        category: product.category,
      }));

    const reviews = await Review.find({ buyerEmail })
      .populate("productId", "title thumbnail category")
      .sort({ createdAt: -1 })
      .lean();

    void productMap;
    return res.status(200).json({
      success: true,
      reviews,
      eligibleProducts,
    });
  } catch (error) {
    return next(error);
  }
};

const createReview = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const buyerEmail = getBuyerEmail(req);
    const reviewerName = String(req.body?.reviewerName || "").trim();
    const productId = String(req.body?.productId || "");
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || "").trim();

    if (!buyerEmail) {
      return res.status(400).json({
        success: false,
        message: "Buyer email is required.",
      });
    }
    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({
        success: false,
        message: "A valid purchased product is required.",
      });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5.",
      });
    }
    if (!comment) {
      return res.status(400).json({
        success: false,
        message: "Comment is required.",
      });
    }
    if (comment.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Comment must be 1000 characters or fewer.",
      });
    }

    const product = await Product.findById(productId)
      .select("creatorEmail status")
      .lean();
    if (!product || product.status !== "Approved") {
      return res.status(404).json({
        success: false,
        message: "Product not found or not available for review.",
      });
    }
    if (String(product.creatorEmail || "").toLowerCase() === buyerEmail) {
      return res.status(403).json({
        success: false,
        message: "Sellers cannot review their own products.",
      });
    }

    const paidOrder = await Order.exists({
      buyerEmail,
      productId: new mongoose.Types.ObjectId(productId),
      paymentStatus: "paid",
      status: "completed",
      isVerified: true,
    });
    if (!paidOrder) {
      return res.status(403).json({
        success: false,
        message: "You can only review products you successfully purchased.",
      });
    }

    const existing = await Review.findOne({ buyerEmail, productId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You have already reviewed this product. Edit your existing review instead.",
      });
    }

    const review = await Review.create({
      buyerEmail,
      reviewerName: reviewerName || buyerEmail.split("@")[0],
      productId: new mongoose.Types.ObjectId(productId),
      rating,
      comment,
    });
    await recalculateProductRating(review.productId);

    return res.status(201).json({
      success: true,
      message: "Review submitted.",
      data: review,
    });
  } catch (error) {
    return next(error);
  }
};

const updateReview = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const buyerEmail = getBuyerEmail(req);
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || "").trim();
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review ID.",
      });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5.",
      });
    }
    if (!comment) {
      return res.status(400).json({
        success: false,
        message: "Comment is required.",
      });
    }
    if (comment.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Comment must be 1000 characters or fewer.",
      });
    }

    const review = await Review.findOne({ _id: id, buyerEmail });
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found.",
      });
    }
    review.rating = rating;
    review.comment = comment;
    await review.save();
    await recalculateProductRating(review.productId);

    return res.status(200).json({
      success: true,
      message: "Review updated.",
      data: review,
    });
  } catch (error) {
    return next(error);
  }
};

const deleteReview = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const buyerEmail = getBuyerEmail(req);
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review ID.",
      });
    }

    const review = await Review.findOne({ _id: id, buyerEmail });
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found.",
      });
    }

    const productId = review.productId;
    await review.deleteOne();
    await recalculateProductRating(productId);

    return res.status(200).json({
      success: true,
      message: "Review deleted.",
    });
  } catch (error) {
    return next(error);
  }
};

export const ReviewController = {
  getMyReviews,
  createReview,
  updateReview,
  deleteReview,
};
