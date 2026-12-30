import mongoose from "mongoose";
import { Order } from "../order/order.model.js";
import { Product } from "../product/product.model.js";
import { Review } from "./review.model.js";
import { ReviewService } from "./review.service.js";
const getBuyerEmail = (res) => {
    const email = res.locals.authenticatedEmail;
    return typeof email === "string" ? email.trim().toLowerCase() : "";
};
const getMyReviews = async (_req, res, next) => {
    try {
        const buyerEmail = getBuyerEmail(res);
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
        })
            .sort({ createdAt: -1 })
            .lean();
        const uniqueProductIds = Array.from(new Set(paidOrders.map((order) => String(order.productId))));
        const products = await Product.find({
            _id: { $in: uniqueProductIds },
            status: "Approved",
            isArchived: { $ne: true },
        }).lean();
        const productMap = new Map(products.map((product) => [String(product._id), product]));
        const submittedIds = new Set((await Review.find({ buyerEmail }).select("productId").lean()).map((review) => String(review.productId)));
        const eligibleProducts = products
            .filter((product) => !submittedIds.has(String(product._id)) &&
            String(product.creatorEmail || "").toLowerCase() !== buyerEmail)
            .map((product) => ({
            productId: String(product._id),
            title: product.title,
            thumbnail: product.thumbnail,
            category: product.category,
        }));
        const reviews = await Review.find({ buyerEmail, isRemoved: { $ne: true } })
            .populate("productId", "title thumbnail category")
            .sort({ createdAt: -1 })
            .lean();
        void productMap;
        return res.status(200).json({
            success: true,
            reviews,
            eligibleProducts,
        });
    }
    catch (error) {
        return next(error);
    }
};
const getFeaturedReviews = async (_req, res, next) => {
    try {
        const reviews = await ReviewService.getFeaturedReviews(8);
        return res.status(200).json({
            success: true,
            data: { reviews },
        });
    }
    catch (error) {
        return next(error);
    }
};
const getFeaturedReviewDetails = async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID.",
            });
        }
        const data = await ReviewService.getFeaturedReviewDetails(id);
        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Review not found.",
            });
        }
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const createReview = async (req, res, next) => {
    try {
        const buyerEmail = getBuyerEmail(res);
        const reviewerName = String(res.locals.currentUser?.name || "").trim();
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
            .select("creatorEmail status isArchived")
            .lean();
        if (!product || product.status !== "Approved" || product.isArchived) {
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
        await ReviewService.recalculateProductRating(review.productId);
        return res.status(201).json({
            success: true,
            message: "Review submitted.",
            data: review,
        });
    }
    catch (error) {
        return next(error);
    }
};
const updateReview = async (req, res, next) => {
    try {
        const buyerEmail = getBuyerEmail(res);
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
        const review = await Review.findOne({
            _id: id,
            buyerEmail,
            isRemoved: { $ne: true },
        });
        if (!review) {
            return res.status(404).json({
                success: false,
                message: "Review not found.",
            });
        }
        review.rating = rating;
        review.comment = comment;
        await review.save();
        await ReviewService.recalculateProductRating(review.productId);
        return res.status(200).json({
            success: true,
            message: "Review updated.",
            data: review,
        });
    }
    catch (error) {
        return next(error);
    }
};
const deleteReview = async (req, res, next) => {
    try {
        const buyerEmail = getBuyerEmail(res);
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID.",
            });
        }
        const review = await Review.findOne({
            _id: id,
            buyerEmail,
            isRemoved: { $ne: true },
        });
        if (!review) {
            return res.status(404).json({
                success: false,
                message: "Review not found.",
            });
        }
        const productId = review.productId;
        await review.deleteOne();
        await ReviewService.recalculateProductRating(productId);
        return res.status(200).json({
            success: true,
            message: "Review deleted.",
        });
    }
    catch (error) {
        return next(error);
    }
};
export const ReviewController = {
    getFeaturedReviews,
    getFeaturedReviewDetails,
    getMyReviews,
    createReview,
    updateReview,
    deleteReview,
};
