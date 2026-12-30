import mongoose from "mongoose";
import { Order } from "../order/order.model.js";
import { Product } from "../product/product.model.js";
import { Review } from "../review/review.model.js";
import { User } from "../user/user.model.js";
const getVerifiedSaleStages = (sellerEmail) => [
    {
        $match: {
            sellerEmail,
            paymentStatus: "paid",
            status: "completed",
            isVerified: true,
        },
    },
    {
        $set: {
            earningDate: { $ifNull: ["$validatedAt", "$createdAt"] },
            grossAmount: { $round: ["$amount", 2] },
        },
    },
    {
        $set: {
            platformCommission: {
                $round: [{ $multiply: ["$grossAmount", 0.1] }, 2],
            },
            netEarnings: {
                $subtract: [
                    "$grossAmount",
                    { $round: [{ $multiply: ["$grossAmount", 0.1] }, 2] },
                ],
            },
        },
    },
];
const isBlockedSellerProfile = (user) => String(user.status || "").toLowerCase() === "blocked" ||
    user.isBlocked === true ||
    user.banned === true;
const getDashboard = async (sellerEmail) => {
    const [products, salesResults] = await Promise.all([
        Product.find({
            creatorEmail: sellerEmail,
            isArchived: { $ne: true },
        })
            .select("title category regularPrice discountPrice status averageRating createdAt")
            .sort({ createdAt: -1 })
            .lean(),
        Order.aggregate([
            ...getVerifiedSaleStages(sellerEmail),
            {
                $facet: {
                    summary: [
                        {
                            $group: {
                                _id: null,
                                totalSales: { $sum: 1 },
                                grossRevenue: { $sum: "$grossAmount" },
                                platformCommission: { $sum: "$platformCommission" },
                                estimatedEarnings: { $sum: "$netEarnings" },
                            },
                        },
                        { $project: { _id: 0 } },
                    ],
                    monthly: [
                        {
                            $group: {
                                _id: {
                                    year: { $year: "$earningDate" },
                                    monthNumber: { $month: "$earningDate" },
                                },
                                gross: { $sum: "$grossAmount" },
                                net: { $sum: "$netEarnings" },
                            },
                        },
                        { $sort: { "_id.year": 1, "_id.monthNumber": 1 } },
                    ],
                    bestSelling: [
                        {
                            $group: {
                                _id: "$productId",
                                title: { $first: "$title" },
                                salesCount: { $sum: 1 },
                            },
                        },
                        { $sort: { salesCount: -1, title: 1 } },
                        { $limit: 5 },
                    ],
                },
            },
        ]),
    ]);
    const sales = salesResults[0];
    const summary = sales?.summary[0] || {
        totalSales: 0,
        grossRevenue: 0,
        platformCommission: 0,
        estimatedEarnings: 0,
    };
    const productById = new Map(products.map((product) => [String(product._id), product]));
    return {
        stats: {
            totalProducts: products.length,
            approvedProducts: products.filter((product) => product.status === "Approved").length,
            pendingProducts: products.filter((product) => product.status === "Pending").length,
            rejectedProducts: products.filter((product) => product.status === "Rejected").length,
            totalSales: summary.totalSales,
            grossRevenue: summary.grossRevenue,
            platformCommission: summary.platformCommission,
            estimatedEarnings: summary.estimatedEarnings,
            averageRating: products.length > 0
                ? products.reduce((total, product) => total + Number(product.averageRating || 0), 0) / products.length
                : 0,
        },
        monthly: (sales?.monthly || []).slice(-6).map((month) => ({
            month: new Intl.DateTimeFormat("en-US", {
                month: "short",
                year: "2-digit",
                timeZone: "UTC",
            }).format(new Date(Date.UTC(month._id.year, month._id.monthNumber - 1, 1))),
            gross: month.gross,
            net: month.net,
        })),
        bestSelling: (sales?.bestSelling || []).map((sale) => {
            const product = productById.get(String(sale._id));
            return {
                _id: String(sale._id),
                title: sale.title,
                category: product?.category || "Unknown",
                regularPrice: product?.regularPrice || 0,
                discountPrice: product?.discountPrice,
                salesCount: sale.salesCount,
            };
        }),
    };
};
const getEarnings = async (sellerEmail, page, limit) => {
    const [result] = await Order.aggregate([
        ...getVerifiedSaleStages(sellerEmail),
        {
            $facet: {
                summary: [
                    {
                        $group: {
                            _id: null,
                            totalSales: { $sum: 1 },
                            grossRevenue: { $sum: "$grossAmount" },
                            platformCommission: { $sum: "$platformCommission" },
                            estimatedEarnings: { $sum: "$netEarnings" },
                        },
                    },
                    { $project: { _id: 0 } },
                ],
                history: [
                    { $sort: { earningDate: -1, _id: -1 } },
                    { $skip: (page - 1) * limit },
                    { $limit: limit },
                    {
                        $project: {
                            _id: 1,
                            productId: 1,
                            title: 1,
                            quantity: { $literal: 1 },
                            grossAmount: 1,
                            platformCommission: 1,
                            netEarnings: 1,
                            earningDate: 1,
                        },
                    },
                ],
                total: [{ $count: "count" }],
            },
        },
    ]);
    const summary = result?.summary[0] || {
        totalSales: 0,
        grossRevenue: 0,
        platformCommission: 0,
        estimatedEarnings: 0,
    };
    const total = result?.total[0]?.count || 0;
    return {
        summary,
        history: (result?.history || []).map((order) => ({
            orderId: String(order._id),
            productId: String(order.productId),
            title: order.title,
            quantity: order.quantity,
            grossAmount: order.grossAmount,
            platformCommission: order.platformCommission,
            netEarnings: order.netEarnings,
            validatedAt: order.earningDate,
        })),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};
const getFeaturedCreators = async (limit) => {
    const sellers = await User.find({
        role: { $in: ["Seller", "seller"] },
    })
        .select("_id name email image status isBlocked banned isVerifiedSeller")
        .lean();
    const activeSellers = sellers.filter((seller) => !isBlockedSellerProfile(seller));
    const sellerEmails = activeSellers
        .map((seller) => String(seller.email || "")
        .trim()
        .toLowerCase())
        .filter(Boolean);
    if (sellerEmails.length === 0)
        return [];
    const productCounts = await Product.aggregate([
        {
            $match: {
                creatorEmail: { $in: sellerEmails },
                status: "Approved",
                isArchived: { $ne: true },
            },
        },
        {
            $group: {
                _id: "$creatorEmail",
                publishedProductCount: { $sum: 1 },
            },
        },
    ]);
    const countByEmail = new Map(productCounts.map((row) => [
        row._id.toLowerCase(),
        row.publishedProductCount,
    ]));
    return activeSellers
        .map((seller) => {
        const email = String(seller.email || "")
            .trim()
            .toLowerCase();
        return {
            _id: String(seller._id),
            name: seller.name || email.split("@")[0] || "PixelMart creator",
            image: seller.image || "",
            publishedProductCount: countByEmail.get(email) || 0,
            isVerifiedSeller: Boolean(seller.isVerifiedSeller),
        };
    })
        .filter((seller) => seller.publishedProductCount > 0)
        .sort((a, b) => b.publishedProductCount - a.publishedProductCount ||
        a.name.localeCompare(b.name))
        .slice(0, limit);
};
const getPublicProfile = async (identifier, page, limit) => {
    const normalizedIdentifier = identifier.trim();
    const sellerIdentifiers = [
        { authUserId: normalizedIdentifier },
    ];
    if (mongoose.isValidObjectId(normalizedIdentifier)) {
        sellerIdentifiers.push({ _id: normalizedIdentifier });
    }
    else {
        sellerIdentifiers.push({ email: normalizedIdentifier.toLowerCase() });
    }
    const user = await User.findOne({
        $or: sellerIdentifiers,
    })
        .select("name email role status isBlocked banned image bio storeName website location isVerifiedSeller createdAt")
        .lean();
    if (user && isBlockedSellerProfile(user))
        return null;
    let sellerEmail = user && String(user.role || "").toLowerCase() === "seller"
        ? user.email
        : null;
    let fallbackProduct = null;
    if (!sellerEmail) {
        fallbackProduct = await Product.findOne({
            sellerId: normalizedIdentifier,
            status: "Approved",
        })
            .select("creatorEmail creatorName")
            .lean();
        if (!fallbackProduct) {
            const ownerEmail = user?.email ||
                (normalizedIdentifier.includes("@")
                    ? normalizedIdentifier.toLowerCase()
                    : "");
            if (ownerEmail) {
                fallbackProduct = await Product.findOne({
                    creatorEmail: ownerEmail,
                    status: "Approved",
                })
                    .select("creatorEmail creatorName")
                    .lean();
            }
        }
        sellerEmail = fallbackProduct?.creatorEmail || null;
    }
    if (!sellerEmail)
        return null;
    const productFilter = {
        creatorEmail: sellerEmail,
        status: "Approved",
        isArchived: { $ne: true },
    };
    const [products, total] = await Promise.all([
        Product.find(productFilter)
            .select("title category shortDescription thumbnail regularPrice discountPrice tags fileType fileSize averageRating ratingCount salesCount createdAt updatedAt")
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Product.countDocuments(productFilter),
    ]);
    return {
        seller: {
            _id: user && String(user.role || "").toLowerCase() === "seller"
                ? String(user._id)
                : normalizedIdentifier,
            name: user && String(user.role || "").toLowerCase() === "seller"
                ? user.name
                : fallbackProduct?.creatorName || "Seller",
            image: user && String(user.role || "").toLowerCase() === "seller"
                ? user.image || ""
                : "",
            bio: user && String(user.role || "").toLowerCase() === "seller"
                ? user.bio || ""
                : "",
            storeName: user && String(user.role || "").toLowerCase() === "seller"
                ? user.storeName || ""
                : "",
            website: user && String(user.role || "").toLowerCase() === "seller"
                ? user.website || ""
                : "",
            location: user && String(user.role || "").toLowerCase() === "seller"
                ? user.location || ""
                : "",
            isVerifiedSeller: user && String(user.role || "").toLowerCase() === "seller"
                ? Boolean(user.isVerifiedSeller)
                : false,
            createdAt: user && String(user.role || "").toLowerCase() === "seller"
                ? user.createdAt || null
                : null,
        },
        products,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};
const getReviews = async (sellerEmail, page, limit, productId, rating) => {
    const products = await Product.find({ creatorEmail: sellerEmail })
        .select("title")
        .sort({ title: 1 })
        .lean();
    const productIds = productId
        ? products.some((product) => String(product._id) === productId)
            ? [new mongoose.Types.ObjectId(productId)]
            : []
        : products.map((product) => product._id);
    const reviewFilter = {
        productId: { $in: productIds },
        isRemoved: { $ne: true },
    };
    if (rating !== undefined)
        reviewFilter.rating = rating;
    const [reviews, total] = await Promise.all([
        Review.find(reviewFilter)
            .select("reviewerName productId rating comment createdAt")
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Review.countDocuments(reviewFilter),
    ]);
    const productTitleById = new Map(products.map((product) => [String(product._id), product.title]));
    return {
        products: products.map((product) => ({
            productId: String(product._id),
            title: product.title,
        })),
        reviews: reviews.map((review) => ({
            _id: String(review._id),
            reviewerName: review.reviewerName,
            productId: String(review.productId),
            productTitle: productTitleById.get(String(review.productId)) || "Digital product",
            rating: review.rating,
            comment: review.comment,
            createdAt: review.createdAt || null,
        })),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};
export const SellerService = {
    getDashboard,
    getEarnings,
    getFeaturedCreators,
    getPublicProfile,
    getReviews,
};
