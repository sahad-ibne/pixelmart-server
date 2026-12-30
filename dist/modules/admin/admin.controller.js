import mongoose from "mongoose";
import { AdminService } from "./admin.service.js";
const REVIEW_REMOVAL_REASON_CATEGORIES = new Set([
    "Spam or misleading content",
    "Harassment or abusive language",
    "Off-topic or irrelevant",
    "Personal or confidential information",
    "Other policy violation",
]);
const getOverview = async (_req, res, next) => {
    try {
        const data = await AdminService.getOverviewStats();
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
// admin.controller.ts-এ যুক্ত করো:
const getUsers = async (req, res, next) => {
    try {
        const data = await AdminService.getUsersForAdmin({
            search: typeof req.query.search === "string" ? req.query.search : undefined,
            role: typeof req.query.role === "string" ? req.query.role : undefined,
            status: typeof req.query.status === "string" ? req.query.status : undefined,
        });
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const changeUserRole = async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await AdminService.updateUserRole(id, req.body?.role);
        if ("error" in result) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res
            .status(200)
            .json({ success: true, message: "Role updated.", data: result.data });
    }
    catch (error) {
        return next(error);
    }
};
const changeUserStatus = async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const accountStatus = req.body?.accountStatus;
        if (accountStatus !== "active" && accountStatus !== "blocked") {
            return res.status(400).json({
                success: false,
                message: "accountStatus must be 'active' or 'blocked'.",
            });
        }
        const result = await AdminService.updateUserBlockStatus(id, accountStatus);
        if ("error" in result) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res.status(200).json({
            success: true,
            message: accountStatus === "blocked" ? "User blocked." : "User unblocked.",
            data: result.data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const getOrders = async (req, res, next) => {
    try {
        const parsePositiveInt = (val) => {
            if (typeof val !== "string" || !val.trim())
                return undefined;
            const n = Number(val);
            return Number.isFinite(n) && n > 0 ? n : undefined;
        };
        const data = await AdminService.getOrdersForAdmin({
            search: typeof req.query.search === "string" ? req.query.search : undefined,
            status: typeof req.query.status === "string" ? req.query.status : undefined,
            page: parsePositiveInt(req.query.page),
            limit: parsePositiveInt(req.query.limit),
        });
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const getOrderDetails = async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const result = await AdminService.getOrderDetailsForAdmin(id);
        if (!result.ok) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res.status(200).json({ success: true, data: result.data });
    }
    catch (error) {
        return next(error);
    }
};
const getReviews = async (req, res, next) => {
    try {
        const parsePositiveInteger = (value, fallback) => {
            if (value === undefined)
                return fallback;
            if (typeof value !== "string" || !/^\d+$/.test(value))
                return null;
            const parsed = Number(value);
            return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
        };
        const page = parsePositiveInteger(req.query.page, 1);
        const limit = parsePositiveInteger(req.query.limit, 25);
        if (page === null || limit === null || limit > 100) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100.",
            });
        }
        const data = await AdminService.getReviewsForAdmin(page, limit);
        return res.status(200).json({ success: true, data });
    }
    catch (error) {
        return next(error);
    }
};
const removeReview = async (req, res, next) => {
    try {
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID.",
            });
        }
        const reasonCategory = typeof req.body?.reasonCategory === "string"
            ? req.body.reasonCategory.trim()
            : "";
        const reasonDetails = typeof req.body?.reasonDetails === "string"
            ? req.body.reasonDetails.trim()
            : "";
        const reason = `${reasonCategory}: ${reasonDetails}`;
        if (!REVIEW_REMOVAL_REASON_CATEGORIES.has(reasonCategory) ||
            reasonDetails.length < 10 ||
            reasonDetails.length > 450 ||
            reason.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Choose a moderation reason and provide 10 to 450 characters of details.",
            });
        }
        const adminEmail = res.locals.authenticatedEmail;
        if (typeof adminEmail !== "string" || !adminEmail.trim()) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to moderate reviews.",
            });
        }
        const result = await AdminService.removeReviewForAdmin(id, adminEmail.trim().toLowerCase(), reason);
        if ("error" in result) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res.status(200).json({
            success: true,
            message: "Review removed.",
            data: result.data,
        });
    }
    catch (error) {
        return next(error);
    }
};
export const AdminController = {
    getOverview,
    getUsers,
    changeUserRole,
    changeUserStatus,
    getOrders,
    getOrderDetails,
    getReviews,
    removeReview,
};
