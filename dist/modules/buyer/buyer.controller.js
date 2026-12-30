import mongoose from "mongoose";
import { Order } from "../order/order.model.js";
import { DownloadLog } from "../download/download.model.js";
import { Review } from "../review/review.model.js";
import path from "path";
import fs from "fs";
const getAuthenticatedBuyerEmail = (res) => {
    const email = res.locals.authenticatedEmail;
    return typeof email === "string" && email.trim()
        ? email.trim().toLowerCase()
        : null;
};
const getOverview = async (_req, res, next) => {
    try {
        const buyerEmail = getAuthenticatedBuyerEmail(res);
        if (!buyerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to view your buyer overview.",
            });
        }
        const paidOrders = await Order.find({
            buyerEmail,
            paymentStatus: "paid",
            isVerified: true,
        }).sort({ createdAt: -1 }).lean();
        const totalPurchases = paidOrders.length;
        const totalAmountSpent = paidOrders.reduce((sum, order) => sum + Number(order.amount || 0), 0);
        const downloadableProducts = new Set(paidOrders.map((order) => String(order.productId))).size;
        const downloads = await DownloadLog.find({ buyerEmail })
            .sort({ accessedAt: -1 })
            .limit(10)
            .lean();
        const recentPurchases = paidOrders.slice(0, 10).map((order) => ({
            _id: String(order._id),
            title: order.title,
            amount: order.amount,
            status: order.status,
            createdAt: order.createdAt || null,
        }));
        const recentlyAccessedDownloads = downloads.map((download) => ({
            _id: String(download._id),
            productId: String(download.productId),
            title: download.productTitle,
            fileType: download.fileType,
            accessedAt: download.accessedAt || null,
        }));
        const totalReviews = await Review.countDocuments({
            buyerEmail,
            isRemoved: { $ne: true },
        });
        return res.status(200).json({
            success: true,
            data: {
                kpis: {
                    totalPurchases,
                    totalAmountSpent,
                    downloadableProducts,
                    totalReviews,
                },
                recentPurchases,
                recentlyAccessedDownloads,
            },
        });
    }
    catch (error) {
        return next(error);
    }
};
const getOrders = async (_req, res, next) => {
    try {
        const buyerEmail = getAuthenticatedBuyerEmail(res);
        if (!buyerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to view your orders.",
            });
        }
        const orders = await Order.find({ buyerEmail })
            .select("_id title amount paymentStatus status isVerified createdAt")
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json({
            success: true,
            data: orders,
        });
    }
    catch (error) {
        return next(error);
    }
};
const getDownloads = async (_req, res, next) => {
    try {
        const buyerEmail = getAuthenticatedBuyerEmail(res);
        if (!buyerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to view your downloads.",
            });
        }
        const orders = await Order.find({
            buyerEmail,
            paymentStatus: "paid",
            status: "completed",
            isVerified: true,
        })
            .select("_id productId title thumbnail amount fileType paymentStatus status isVerified createdAt")
            .sort({ createdAt: -1 })
            .lean();
        return res.status(200).json({
            success: true,
            data: orders,
        });
    }
    catch (error) {
        return next(error);
    }
};
const downloadProduct = async (req, res, next) => {
    try {
        const buyerEmail = getAuthenticatedBuyerEmail(res);
        const rawProductId = Array.isArray(req.params.productId)
            ? req.params.productId[0]
            : req.params.productId;
        if (!buyerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to download your purchase.",
            });
        }
        if (!mongoose.isValidObjectId(rawProductId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID.",
            });
        }
        const order = await Order.findOne({
            buyerEmail,
            productId: new mongoose.Types.ObjectId(rawProductId),
            paymentStatus: "paid",
            status: "completed",
            isVerified: true,
        }).sort({ createdAt: -1 });
        if (!order) {
            return res.status(403).json({
                success: false,
                message: "You do not have access to download this product.",
            });
        }
        const privateRoot = path.resolve(process.cwd(), "private_uploads");
        const absolutePath = path.resolve(privateRoot, order.fileStorageKey);
        if (absolutePath !== privateRoot &&
            !absolutePath.startsWith(`${privateRoot}${path.sep}`)) {
            return res.status(400).json({
                success: false,
                message: "Invalid file path.",
            });
        }
        if (!fs.existsSync(absolutePath)) {
            return res.status(404).json({
                success: false,
                message: "The purchased file is missing.",
            });
        }
        await DownloadLog.findOneAndUpdate({
            buyerEmail,
            productId: order.productId,
            orderId: order._id,
        }, {
            $set: {
                buyerEmail,
                productId: order.productId,
                orderId: order._id,
                productTitle: order.title,
                fileType: order.fileType,
                accessedAt: new Date(),
            },
            $inc: { downloadCount: 1 },
        }, { upsert: true, new: true, setDefaultsOnInsert: true });
        const safeName = `${order.title.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "") || "download"}${order.fileType ? `.${order.fileType.replace(/^\./, "")}` : ""}`;
        return res.download(absolutePath, safeName);
    }
    catch (error) {
        return next(error);
    }
};
export const BuyerController = {
    getOverview,
    getOrders,
    getDownloads,
    downloadProduct,
};
