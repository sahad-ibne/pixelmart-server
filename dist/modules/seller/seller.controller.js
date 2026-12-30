import mongoose from "mongoose";
import { SellerService } from "./seller.service.js";
const getSellerEmail = (res) => {
    const email = res.locals.authenticatedEmail;
    return typeof email === "string" && email.trim()
        ? email.trim().toLowerCase()
        : null;
};
const getPositiveIntegerQuery = (value, fallback) => {
    if (value === undefined)
        return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value))
        return null;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};
const getDashboard = async (_req, res, next) => {
    try {
        const sellerEmail = getSellerEmail(res);
        if (!sellerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to view your seller overview.",
            });
        }
        const data = await SellerService.getDashboard(sellerEmail);
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const getEarnings = async (req, res, next) => {
    try {
        const sellerEmail = getSellerEmail(res);
        if (!sellerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to view your earnings.",
            });
        }
        const page = getPositiveIntegerQuery(req.query.page, 1);
        const limit = getPositiveIntegerQuery(req.query.limit, 25);
        if (page === null || limit === null || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100.",
            });
        }
        const data = await SellerService.getEarnings(sellerEmail, page, limit);
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const getPublicProfile = async (req, res, next) => {
    try {
        const identifier = Array.isArray(req.params.identifier)
            ? req.params.identifier[0]
            : req.params.identifier;
        const page = getPositiveIntegerQuery(req.query.page, 1);
        const limit = getPositiveIntegerQuery(req.query.limit, 12);
        if (!identifier) {
            return res.status(400).json({
                success: false,
                message: "A seller identifier is required.",
            });
        }
        if (page === null || limit === null || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100.",
            });
        }
        const data = await SellerService.getPublicProfile(identifier, page, limit);
        if (!data) {
            return res.status(404).json({
                success: false,
                message: "Seller profile not found.",
            });
        }
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const getFeaturedCreators = async (req, res, next) => {
    try {
        const limit = getPositiveIntegerQuery(req.query.limit, 6);
        if (limit === null || limit > 12) {
            return res.status(400).json({
                success: false,
                message: "Limit must be between 1 and 12.",
            });
        }
        const creators = await SellerService.getFeaturedCreators(limit);
        return res.status(200).json({
            success: true,
            data: { creators },
        });
    }
    catch (error) {
        return next(error);
    }
};
const getReviews = async (req, res, next) => {
    try {
        const sellerEmail = getSellerEmail(res);
        if (!sellerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to view your product reviews.",
            });
        }
        const page = getPositiveIntegerQuery(req.query.page, 1);
        const limit = getPositiveIntegerQuery(req.query.limit, 25);
        const rawProductId = req.query.productId;
        const productId = typeof rawProductId === "string" && rawProductId !== "All"
            ? rawProductId
            : undefined;
        const rawRating = req.query.rating;
        const rating = typeof rawRating === "string" && rawRating !== "All"
            ? Number(rawRating)
            : undefined;
        const invalidProductId = rawProductId !== undefined &&
            (typeof rawProductId !== "string" ||
                (rawProductId !== "All" && !mongoose.isValidObjectId(rawProductId)));
        const invalidRating = rawRating !== undefined &&
            (typeof rawRating !== "string" ||
                (rawRating !== "All" && !/^[1-5]$/.test(rawRating)));
        if (page === null ||
            limit === null ||
            limit > 100 ||
            invalidProductId ||
            invalidRating) {
            return res.status(400).json({
                success: false,
                message: "Page and limit must be positive, product ID must be valid, and rating must be between 1 and 5.",
            });
        }
        const data = await SellerService.getReviews(sellerEmail, page, limit, productId, rating);
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
export const SellerController = {
    getDashboard,
    getEarnings,
    getFeaturedCreators,
    getPublicProfile,
    getReviews,
};
