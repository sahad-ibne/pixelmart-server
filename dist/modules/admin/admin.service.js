import mongoose from "mongoose";
import { Product } from "../product/product.model.js";
import { Order } from "../order/order.model.js";
import { DownloadLog } from "../download/download.model.js";
import { User } from "../user/user.model.js";
import { Review } from "../review/review.model.js";
import { ReviewService } from "../review/review.service.js";
import { ObjectId } from "mongodb";
const MONTH_LABELS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];
function buildLastMonthsBuckets(count = 6) {
    const now = new Date();
    const buckets = [];
    for (let i = count - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        buckets.push({
            key,
            label: `${MONTH_LABELS[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
            sales: 0,
            revenue: 0,
            users: 0,
        });
    }
    return buckets;
}
const getOverviewStats = async () => {
    const db = mongoose.connection.db;
    const usersCollection = db?.collection("users");
    const productsCollection = db?.collection("products");
    const ordersCollection = db?.collection("orders");
    const [totalUsers, totalSellers, totalBuyers, totalProducts, pendingApprovals, categoryAgg, userGrowthAgg, orderStats,] = await Promise.all([
        usersCollection ? usersCollection.countDocuments({}) : 0,
        usersCollection
            ? usersCollection.countDocuments({
                role: { $in: ["seller", "Seller", "SELLER"] },
            })
            : 0,
        usersCollection
            ? usersCollection.countDocuments({
                role: { $in: ["buyer", "Buyer", "BUYER", "user", "User"] },
            })
            : 0,
        productsCollection
            ? productsCollection.countDocuments({})
            : Product.countDocuments({}),
        productsCollection
            ? productsCollection.countDocuments({ status: "Pending" })
            : Product.countDocuments({ status: "Pending" }),
        Product.aggregate([
            {
                $group: {
                    _id: { $ifNull: ["$category", "Uncategorized"] },
                    count: { $sum: 1 },
                    approvedCount: {
                        $sum: { $cond: [{ $eq: ["$status", "Approved"] }, 1, 0] },
                    },
                },
            },
            { $sort: { count: -1 } },
        ]),
        usersCollection
            ? usersCollection
                .aggregate([
                {
                    $match: {
                        createdAt: { $type: "date" },
                    },
                },
                {
                    $group: {
                        _id: {
                            year: { $year: "$createdAt" },
                            month: { $month: "$createdAt" },
                        },
                        count: { $sum: 1 },
                    },
                },
            ])
                .toArray()
            : Promise.resolve([]),
        (async () => {
            if (!ordersCollection) {
                return { totalOrders: 0, verifiedGrossRevenue: 0, monthlySales: [] };
            }
            const verifiedStatuses = [
                "paid",
                "completed",
                "verified",
                "delivered",
                "Paid",
                "Completed",
                "Verified",
            ];
            const [totalOrders, verifiedSummary, monthlyAgg] = await Promise.all([
                ordersCollection.countDocuments({}),
                ordersCollection
                    .aggregate([
                    {
                        $match: {
                            $or: [
                                { paymentStatus: { $in: verifiedStatuses } },
                                { status: { $in: verifiedStatuses } },
                                { isVerified: true },
                            ],
                        },
                    },
                    {
                        $group: {
                            _id: null,
                            grossRevenue: {
                                $sum: {
                                    $ifNull: ["$totalAmount", { $ifNull: ["$amount", 0] }],
                                },
                            },
                        },
                    },
                ])
                    .toArray(),
                ordersCollection
                    .aggregate([
                    {
                        $match: {
                            createdAt: { $type: "date" },
                            $or: [
                                { paymentStatus: { $in: verifiedStatuses } },
                                { status: { $in: verifiedStatuses } },
                                { isVerified: true },
                            ],
                        },
                    },
                    {
                        $group: {
                            _id: {
                                year: { $year: "$createdAt" },
                                month: { $month: "$createdAt" },
                            },
                            sales: { $sum: 1 },
                            revenue: {
                                $sum: {
                                    $ifNull: ["$totalAmount", { $ifNull: ["$amount", 0] }],
                                },
                            },
                        },
                    },
                ])
                    .toArray(),
            ]);
            return {
                totalOrders,
                verifiedGrossRevenue: Number(verifiedSummary[0]?.grossRevenue || 0),
                monthlySales: monthlyAgg,
            };
        })(),
    ]);
    const buckets = buildLastMonthsBuckets(6);
    const bucketMap = new Map(buckets.map((b) => [b.key, b]));
    for (const row of userGrowthAgg) {
        const key = `${row._id.year}-${String(row._id.month).padStart(2, "0")}`;
        const target = bucketMap.get(key);
        if (target)
            target.users = row.count;
    }
    for (const row of orderStats.monthlySales) {
        const key = `${row._id.year}-${String(row._id.month).padStart(2, "0")}`;
        const target = bucketMap.get(key);
        if (target) {
            target.sales = row.sales;
            target.revenue = Number(row.revenue || 0);
        }
    }
    const categoryDistribution = categoryAgg.map((item) => ({
        category: String(item._id),
        count: Number(item.count || 0),
        approvedCount: Number(item.approvedCount || 0),
    }));
    return {
        kpis: {
            totalUsers,
            totalSellers,
            totalBuyers,
            totalProducts,
            pendingApprovals,
            totalOrders: orderStats.totalOrders,
            verifiedGrossRevenue: orderStats.verifiedGrossRevenue,
        },
        monthlySalesAndRevenue: buckets.map(({ label, sales, revenue }) => ({
            month: label,
            sales,
            revenue,
        })),
        userRegistrations: buckets.map(({ label, users }) => ({
            month: label,
            users,
        })),
        categoryDistribution,
    };
};
const ALLOWED_ROLES = ["buyer", "seller", "admin"];
function parseObjectId(id) {
    if (!ObjectId.isValid(id))
        return null;
    return new ObjectId(id);
}
const getUsersForAdmin = async (query) => {
    const usersCollection = mongoose.connection.db?.collection("users");
    if (!usersCollection)
        return [];
    const filter = {};
    if (query.role && query.role !== "All") {
        filter.role = query.role.toLowerCase();
    }
    if (query.status && query.status !== "All") {
        if (query.status === "blocked") {
            filter.$or = [
                { isBlocked: true },
                { status: "blocked" },
                { banned: true },
            ];
        }
        else {
            filter.isBlocked = { $ne: true };
            filter.banned = { $ne: true };
            filter.status = { $ne: "blocked" };
        }
    }
    if (query.search && query.search.trim()) {
        const regex = new RegExp(query.search.trim(), "i");
        const searchClause = [{ name: regex }, { email: regex }];
        filter.$and = filter.$and
            ? [...filter.$and, { $or: searchClause }]
            : [{ $or: searchClause }];
    }
    const docs = await usersCollection
        .find(filter, {
        projection: {
            password: 0,
        },
    })
        .sort({ createdAt: -1 })
        .toArray();
    return docs.map((doc) => {
        const roleRaw = String(doc.role || "buyer").toLowerCase();
        const role = ALLOWED_ROLES.includes(roleRaw)
            ? roleRaw
            : "buyer";
        const isBlocked = Boolean(doc.isBlocked === true ||
            doc.banned === true ||
            String(doc.status || "").toLowerCase() === "blocked");
        return {
            _id: String(doc._id),
            name: doc.name || "Unnamed User",
            email: doc.email || "",
            role,
            accountStatus: isBlocked
                ? "blocked"
                : "active",
            createdAt: doc.createdAt || null,
            emailVerified: Boolean(doc.emailVerified),
            image: doc.image || null,
        };
    });
};
const countOtherActiveAdmins = async (excludeUserId) => {
    const usersCollection = mongoose.connection.db?.collection("users");
    if (!usersCollection)
        return 0;
    return usersCollection.countDocuments({
        _id: { $ne: excludeUserId },
        role: { $in: ["admin", "Admin", "ADMIN"] },
        isBlocked: { $ne: true },
        banned: { $ne: true },
        status: { $ne: "blocked" },
    });
};
const updateUserRole = async (userId, role) => {
    if (!ALLOWED_ROLES.includes(role)) {
        return {
            error: "Invalid role. Allowed roles: buyer, seller, admin.",
            code: 400,
        };
    }
    const oid = parseObjectId(userId);
    if (!oid)
        return { error: "Invalid user ID.", code: 400 };
    const usersCollection = mongoose.connection.db?.collection("users");
    if (!usersCollection)
        return { error: "Database unavailable.", code: 500 };
    const target = await usersCollection.findOne({ _id: oid });
    if (!target)
        return { error: "User not found.", code: 404 };
    const currentRole = String(target.role || "buyer").toLowerCase();
    if (currentRole === "admin" && role !== "admin") {
        const otherAdmins = await countOtherActiveAdmins(oid);
        if (otherAdmins === 0) {
            return {
                error: "Cannot demote the only active Admin account.",
                code: 409,
            };
        }
    }
    await usersCollection.updateOne({ _id: oid }, { $set: { role, updatedAt: new Date() } });
    return { data: { _id: userId, role }, code: 200 };
};
const updateUserBlockStatus = async (userId, accountStatus) => {
    const oid = parseObjectId(userId);
    if (!oid)
        return { error: "Invalid user ID.", code: 400 };
    const usersCollection = mongoose.connection.db?.collection("users");
    if (!usersCollection)
        return { error: "Database unavailable.", code: 500 };
    const target = await usersCollection.findOne({ _id: oid });
    if (!target)
        return { error: "User not found.", code: 404 };
    const currentRole = String(target.role || "buyer").toLowerCase();
    if (accountStatus === "blocked" && currentRole === "admin") {
        const otherAdmins = await countOtherActiveAdmins(oid);
        if (otherAdmins === 0) {
            return {
                error: "Cannot block the only active Admin account.",
                code: 409,
            };
        }
    }
    const isBlocked = accountStatus === "blocked";
    await usersCollection.updateOne({ _id: oid }, {
        $set: {
            isBlocked,
            banned: isBlocked,
            status: isBlocked ? "blocked" : "active",
            updatedAt: new Date(),
        },
    });
    return {
        data: { _id: userId, accountStatus },
        code: 200,
    };
};
function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function maskGatewayReference(value) {
    if (!value)
        return "";
    if (value.length <= 14)
        return value;
    return `${value.slice(0, 10)}...${value.slice(-6)}`;
}
const getOrdersForAdmin = async (query) => {
    const page = query.page && Number.isFinite(query.page) && query.page > 0
        ? Math.floor(query.page)
        : 1;
    const limit = query.limit &&
        Number.isFinite(query.limit) &&
        query.limit > 0 &&
        query.limit <= 100
        ? Math.floor(query.limit)
        : 15;
    const skip = (page - 1) * limit;
    const filter = {};
    const statusRaw = String(query.status || "All").trim().toLowerCase();
    if (statusRaw === "pending" ||
        statusRaw === "completed" ||
        statusRaw === "failed") {
        filter.status = statusRaw;
    }
    const trimmedSearch = query.search?.trim() || "";
    if (trimmedSearch) {
        const escaped = escapeRegex(trimmedSearch);
        const orClauses = [
            { buyerEmail: { $regex: escaped, $options: "i" } },
            {
                $expr: {
                    $regexMatch: {
                        input: { $toString: "$_id" },
                        regex: escaped,
                        options: "i",
                    },
                },
            },
        ];
        if (ObjectId.isValid(trimmedSearch) && /^[a-fA-F0-9]{24}$/.test(trimmedSearch)) {
            orClauses.unshift({ _id: new ObjectId(trimmedSearch) });
        }
        filter.$or = orClauses;
    }
    const [orders, total, summaryAgg] = await Promise.all([
        Order.find(filter)
            .select("-fileStorageKey")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Order.countDocuments(filter),
        Order.aggregate([
            {
                $group: {
                    _id: null,
                    totalOrders: { $sum: 1 },
                    completedOrders: {
                        $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                    },
                    pendingOrders: {
                        $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
                    },
                    failedOrders: {
                        $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] },
                    },
                    verifiedRevenue: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$paymentStatus", "paid"] },
                                        { $eq: ["$isVerified", true] },
                                    ],
                                },
                                "$amount",
                                0,
                            ],
                        },
                    },
                },
            },
        ]),
    ]);
    const buyerEmails = Array.from(new Set(orders.map((o) => String(o.buyerEmail || "").toLowerCase()).filter(Boolean)));
    const productIds = Array.from(new Set(orders.map((o) => String(o.productId || "")).filter(Boolean)));
    const orderIds = orders.map((o) => o._id);
    const [buyers, products, downloadAgg] = await Promise.all([
        buyerEmails.length
            ? User.find({ email: { $in: buyerEmails } })
                .select("name email image role status")
                .lean()
            : Promise.resolve([]),
        productIds.length
            ? Product.find({ _id: { $in: productIds } })
                .select("title category thumbnail fileType creatorName creatorEmail")
                .lean()
            : Promise.resolve([]),
        orderIds.length
            ? DownloadLog.aggregate([
                { $match: { orderId: { $in: orderIds } } },
                {
                    $group: {
                        _id: "$orderId",
                        totalDownloads: { $sum: "$downloadCount" },
                        lastAccessedAt: { $max: "$accessedAt" },
                    },
                },
            ])
            : Promise.resolve([]),
    ]);
    const buyerMap = new Map(buyers.map((b) => [String(b.email || "").toLowerCase(), b]));
    const productMap = new Map(products.map((p) => [String(p._id), p]));
    const downloadMap = new Map(downloadAgg.map((d) => [
        String(d._id),
        d,
    ]));
    const summaryRow = summaryAgg[0] || {};
    return {
        orders: orders.map((order) => {
            const buyer = buyerMap.get(String(order.buyerEmail || "").toLowerCase());
            const product = productMap.get(String(order.productId || ""));
            const dl = downloadMap.get(String(order._id));
            return {
                _id: String(order._id),
                orderId: String(order._id),
                buyerEmail: order.buyerEmail,
                buyer: buyer
                    ? {
                        name: buyer.name,
                        email: buyer.email,
                        image: buyer.image || "",
                        role: String(buyer.role || "Buyer"),
                        status: String(buyer.status || "Active"),
                    }
                    : {
                        name: order.buyerEmail.split("@")[0] || "Buyer",
                        email: order.buyerEmail,
                        image: "",
                        role: "Buyer",
                        status: "Active",
                    },
                productId: String(order.productId),
                product: {
                    title: product?.title || order.title,
                    category: product?.category || "",
                    thumbnail: product?.thumbnail || order.thumbnail,
                    fileType: product?.fileType || order.fileType,
                    creatorName: product?.creatorName || "",
                },
                sellerEmail: order.sellerEmail,
                amount: Number(order.amount || 0),
                paymentStatus: order.paymentStatus,
                status: order.status,
                isVerified: Boolean(order.isVerified),
                stripeSessionRef: maskGatewayReference(order.stripeSessionId),
                hasPaymentIntent: Boolean(order.stripePaymentIntentId),
                validatedAt: order.validatedAt || null,
                downloadCount: Number(dl?.totalDownloads || 0),
                lastDownloadedAt: dl?.lastAccessedAt || null,
                createdAt: order.createdAt || null,
                updatedAt: order.updatedAt || null,
            };
        }),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        summary: {
            totalOrders: Number(summaryRow.totalOrders || 0),
            completedOrders: Number(summaryRow.completedOrders || 0),
            pendingOrders: Number(summaryRow.pendingOrders || 0),
            failedOrders: Number(summaryRow.failedOrders || 0),
            verifiedRevenue: Number(summaryRow.verifiedRevenue || 0),
        },
    };
};
const getOrderDetailsForAdmin = async (orderId) => {
    if (!mongoose.isValidObjectId(orderId)) {
        return { ok: false, error: "Invalid order ID.", code: 400 };
    }
    const order = await Order.findById(orderId).select("-fileStorageKey").lean();
    if (!order) {
        return { ok: false, error: "Order not found.", code: 404 };
    }
    const [buyer, seller, product, downloads, sessionOrders] = await Promise.all([
        User.findOne({ email: order.buyerEmail })
            .select("name email image role status phone")
            .lean(),
        User.findOne({ email: order.sellerEmail })
            .select("name email image role storeName")
            .lean(),
        Product.findById(order.productId)
            .select("title category thumbnail fileType fileSize creatorName status")
            .lean(),
        DownloadLog.find({ orderId: order._id }).sort({ accessedAt: -1 }).lean(),
        order.stripeSessionId
            ? Order.find({ stripeSessionId: order.stripeSessionId })
                .select("_id title thumbnail fileType amount status paymentStatus isVerified")
                .sort({ createdAt: 1 })
                .lean()
            : Promise.resolve([]),
    ]);
    const activities = [
        {
            id: "order-created",
            type: "created",
            title: "Order created",
            description: `Checkout initiated by ${order.buyerEmail} via Stripe Checkout.`,
            timestamp: order.createdAt || null,
        },
    ];
    if (order.paymentStatus === "paid" && order.isVerified) {
        activities.push({
            id: "payment-verified",
            type: "payment_verified",
            title: "Payment verified by Stripe webhook",
            description: order.stripePaymentIntentId
                ? `Webhook confirmed payment (${maskGatewayReference(order.stripePaymentIntentId)}).`
                : "Stripe webhook confirmed payment and marked order as verified.",
            timestamp: order.validatedAt || order.updatedAt || order.createdAt || null,
        });
    }
    else if (order.paymentStatus === "failed" || order.status === "failed") {
        activities.push({
            id: "payment-failed",
            type: "payment_failed",
            title: "Payment failed",
            description: "Payment was not verified by Stripe. Order remains locked.",
            timestamp: order.updatedAt || order.createdAt || null,
        });
    }
    else {
        activities.push({
            id: "payment-pending",
            type: "payment_pending",
            title: "Awaiting Stripe payment verification",
            description: "This order cannot be manually marked as paid. Only verified Stripe webhooks can unlock it.",
            timestamp: order.updatedAt || order.createdAt || null,
        });
    }
    if (order.status === "completed" && order.isVerified) {
        activities.push({
            id: "order-fulfilled",
            type: "fulfilled",
            title: "Digital download unlocked",
            description: `Buyer gained verified access to download "${product?.title || order.title}".`,
            timestamp: order.validatedAt || order.updatedAt || order.createdAt || null,
        });
    }
    for (const dl of downloads) {
        activities.push({
            id: `download-${String(dl._id)}`,
            type: "download",
            title: "File accessed by buyer",
            description: `Downloaded ${dl.downloadCount} ${dl.downloadCount === 1 ? "time" : "times"} (.${dl.fileType.toUpperCase()}).`,
            timestamp: dl.accessedAt || dl.updatedAt || dl.createdAt || null,
        });
    }
    activities.sort((a, b) => {
        const tA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const tB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return tB - tA;
    });
    const sessionTotal = sessionOrders.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    return {
        ok: true,
        data: {
            order: {
                _id: String(order._id),
                orderId: String(order._id),
                buyerEmail: order.buyerEmail,
                sellerEmail: order.sellerEmail,
                title: order.title,
                thumbnail: order.thumbnail,
                fileType: order.fileType,
                amount: Number(order.amount || 0),
                paymentStatus: order.paymentStatus,
                status: order.status,
                isVerified: Boolean(order.isVerified),
                stripeSessionRef: maskGatewayReference(order.stripeSessionId),
                stripePaymentIntentRef: maskGatewayReference(order.stripePaymentIntentId),
                validatedAt: order.validatedAt || null,
                createdAt: order.createdAt || null,
                updatedAt: order.updatedAt || null,
            },
            buyer: buyer
                ? {
                    name: buyer.name,
                    email: buyer.email,
                    image: buyer.image || "",
                    role: String(buyer.role || "Buyer"),
                    status: String(buyer.status || "Active"),
                    phone: buyer.phone || "",
                }
                : {
                    name: order.buyerEmail.split("@")[0] || "Buyer",
                    email: order.buyerEmail,
                    image: "",
                    role: "Buyer",
                    status: "Active",
                    phone: "",
                },
            seller: seller
                ? {
                    name: seller.name,
                    email: seller.email,
                    storeName: seller.storeName || "",
                }
                : {
                    name: product?.creatorName || order.sellerEmail.split("@")[0] || "Seller",
                    email: order.sellerEmail,
                    storeName: "",
                },
            product: {
                _id: String(order.productId),
                title: product?.title || order.title,
                category: product?.category || "",
                thumbnail: product?.thumbnail || order.thumbnail,
                fileType: product?.fileType || order.fileType,
                fileSize: product?.fileSize || 0,
                status: product?.status || "Approved",
            },
            downloads: downloads.map((dl) => ({
                _id: String(dl._id),
                downloadCount: dl.downloadCount,
                accessedAt: dl.accessedAt || null,
            })),
            sessionOrders: sessionOrders.map((item) => ({
                _id: String(item._id),
                title: item.title,
                thumbnail: item.thumbnail,
                fileType: item.fileType,
                amount: Number(item.amount || 0),
                status: item.status,
                paymentStatus: item.paymentStatus,
                isVerified: Boolean(item.isVerified),
            })),
            sessionTotal,
            activities,
        },
    };
};
const getReviewsForAdmin = async (page, limit) => {
    const filter = { isRemoved: { $ne: true } };
    const [reviews, total] = await Promise.all([
        Review.find(filter)
            .select("_id productId reviewerName rating comment createdAt")
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        Review.countDocuments(filter),
    ]);
    const productIds = Array.from(new Set(reviews.map((review) => String(review.productId))));
    const products = productIds.length
        ? await Product.find({ _id: { $in: productIds } })
            .select("title category")
            .lean()
        : [];
    const productById = new Map(products.map((product) => [String(product._id), product]));
    return {
        reviews: reviews.map((review) => {
            const product = productById.get(String(review.productId));
            return {
                _id: String(review._id),
                reviewerName: review.reviewerName,
                productId: String(review.productId),
                productName: product?.title || "Unavailable product",
                productCategory: product?.category || "",
                rating: review.rating,
                comment: review.comment,
                createdAt: review.createdAt || null,
            };
        }),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    };
};
const removeReviewForAdmin = async (id, adminEmail, reason) => {
    if (!mongoose.isValidObjectId(id)) {
        return { error: "Invalid review ID.", code: 400 };
    }
    const review = await Review.findOneAndUpdate({ _id: id, isRemoved: { $ne: true } }, {
        $set: {
            isRemoved: true,
            moderationReason: reason,
            moderatedBy: adminEmail,
            moderatedAt: new Date(),
            reviewerName: "Removed by moderation",
            comment: "",
        },
    }, { new: true });
    if (!review) {
        return {
            error: "Review not found or already removed.",
            code: 404,
        };
    }
    await ReviewService.recalculateProductRating(review.productId);
    return {
        data: {
            reviewId: String(review._id),
            productId: String(review.productId),
        },
    };
};
export const AdminService = {
    getOverviewStats,
    getUsersForAdmin,
    updateUserRole,
    updateUserBlockStatus,
    getOrdersForAdmin,
    getOrderDetailsForAdmin,
    getReviewsForAdmin,
    removeReviewForAdmin,
};
