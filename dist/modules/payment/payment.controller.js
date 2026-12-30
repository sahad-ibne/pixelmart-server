import mongoose from "mongoose";
import Stripe from "stripe";
import { Product } from "../product/product.model.js";
import { Order } from "../order/order.model.js";
const getAuthenticatedEmail = (res) => {
    const email = res.locals.authenticatedEmail;
    return typeof email === "string" && email.trim()
        ? email.trim().toLowerCase()
        : undefined;
};
const recordVerifiedCheckout = async (stripeSessionId, paymentIntentId, validatedAt) => {
    const orders = await Order.find({ stripeSessionId }).select("_id").lean();
    for (const order of orders) {
        const verifiedOrder = await Order.findOneAndUpdate({ _id: order._id, status: { $ne: "completed" } }, {
            $set: {
                paymentStatus: "paid",
                status: "completed",
                isVerified: true,
                stripePaymentIntentId: paymentIntentId,
                validatedAt,
            },
        }, { new: true })
            .select("productId")
            .lean();
        if (verifiedOrder) {
            await Product.updateOne({ _id: verifiedOrder.productId }, { $inc: { salesCount: 1 } });
            continue;
        }
        await Order.updateOne({ _id: order._id, isVerified: { $ne: true } }, {
            $set: {
                paymentStatus: "paid",
                status: "completed",
                isVerified: true,
                stripePaymentIntentId: paymentIntentId,
                validatedAt,
            },
        });
    }
};
const getPositiveIntegerQuery = (value, fallback) => {
    if (value === undefined)
        return fallback;
    if (typeof value !== "string" || !/^\d+$/.test(value))
        return null;
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};
const getStripe = () => {
    if (!process.env.STRIPE_SECRET_KEY) {
        throw new Error("STRIPE_SECRET_KEY is not configured.");
    }
    return new Stripe(process.env.STRIPE_SECRET_KEY);
};
const getAdminPayments = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string"
            ? req.query.status.toLowerCase()
            : "all";
        const allowedStatuses = ["all", "pending", "paid", "failed"];
        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be All, pending, paid, or failed.",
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
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        if (search.length > 200) {
            return res.status(400).json({
                success: false,
                message: "Transaction ID search cannot exceed 200 characters.",
            });
        }
        const filter = {};
        if (status !== "all")
            filter.paymentStatus = status;
        if (search) {
            const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { stripePaymentIntentId: { $regex: `^${escapedSearch}` } },
                { stripeSessionId: { $regex: `^${escapedSearch}` } },
            ];
        }
        const [orders, total] = await Promise.all([
            Order.find(filter)
                .select("_id buyerEmail amount stripeSessionId stripePaymentIntentId paymentStatus isVerified validatedAt updatedAt")
                .sort({ createdAt: -1, _id: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Order.countDocuments(filter),
        ]);
        const data = orders.map((order) => ({
            transactionId: order.stripePaymentIntentId || order.stripeSessionId,
            transactionIdType: order.stripePaymentIntentId
                ? "Payment Intent"
                : "Checkout Session",
            orderId: String(order._id),
            buyer: order.buyerEmail,
            paymentGateway: "Stripe",
            amount: order.amount,
            paymentStatus: order.paymentStatus || "pending",
            validationStatus: order.isVerified
                ? "verified"
                : order.paymentStatus === "failed"
                    ? "failed"
                    : "pending",
            validationDate: order.validatedAt ||
                (order.isVerified ? order.updatedAt || null : null),
            validationDateSource: order.validatedAt
                ? "stripe_event"
                : order.isVerified && order.updatedAt
                    ? "legacy"
                    : null,
        }));
        return res.status(200).json({
            success: true,
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    }
    catch (error) {
        return next(error);
    }
};
const createCheckoutSession = async (req, res, next) => {
    try {
        const items = req.body?.items;
        const buyerEmail = getAuthenticatedEmail(res);
        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one product is required.",
            });
        }
        if (!buyerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in before starting checkout.",
            });
        }
        if (items.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id))) {
            return res.status(400).json({
                success: false,
                message: "Every item must be a valid product ID.",
            });
        }
        const productIds = Array.from(new Set(items));
        const products = await Product.find({
            _id: { $in: productIds },
            status: "Approved",
            isArchived: { $ne: true },
        }).select("+fileStorageKey");
        if (products.length !== productIds.length) {
            return res.status(400).json({
                success: false,
                message: "One or more products are unavailable or not approved.",
            });
        }
        const lineItems = products.map((product) => {
            const absoluteThumbnail = product.thumbnail?.startsWith("http")
                ? product.thumbnail
                : `${process.env.SERVER_URL?.replace(/\/$/, "") || "http://localhost:5000"}${product.thumbnail?.startsWith("/") ? product.thumbnail : `/${product.thumbnail}`}`;
            const effectivePrice = typeof product.discountPrice === "number" &&
                product.discountPrice >= 0 &&
                product.discountPrice < product.regularPrice
                ? product.discountPrice
                : product.regularPrice;
            return {
                quantity: 1,
                price_data: {
                    currency: "usd",
                    unit_amount: Math.round(effectivePrice * 100),
                    product_data: {
                        name: product.title,
                        description: product.shortDescription,
                        images: product.thumbnail && absoluteThumbnail
                            ? [absoluteThumbnail]
                            : undefined,
                    },
                },
            };
        });
        const stripe = getStripe();
        const clientUrl = process.env.CLIENT_URL?.replace(/\/$/, "") || "http://localhost:3000";
        const session = await stripe.checkout.sessions.create({
            mode: "payment",
            customer_email: buyerEmail,
            line_items: lineItems,
            success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${clientUrl}/payment/cancel`,
            metadata: {
                buyerEmail,
                productIds: productIds.join(","),
            },
        });
        await Order.insertMany(products.map((product) => ({
            buyerEmail,
            productId: product._id,
            sellerEmail: product.creatorEmail,
            title: product.title,
            thumbnail: product.thumbnail,
            fileType: product.fileType,
            fileStorageKey: product.fileStorageKey,
            amount: typeof product.discountPrice === "number" &&
                product.discountPrice >= 0 &&
                product.discountPrice < product.regularPrice
                ? product.discountPrice
                : product.regularPrice,
            stripeSessionId: session.id,
            paymentStatus: "pending",
            status: "pending",
            isVerified: false,
        })));
        return res.status(200).json({ success: true, url: session.url });
    }
    catch (error) {
        return next(error);
    }
};
const verifyCheckoutSession = async (req, res, next) => {
    try {
        const buyerEmail = getAuthenticatedEmail(res);
        if (!buyerEmail) {
            return res.status(401).json({
                success: false,
                message: "Please sign in to verify this payment.",
            });
        }
        const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId.trim() : "";
        if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
            return res.status(400).json({
                success: false,
                message: "A valid Stripe Checkout Session ID is required.",
            });
        }
        const buyerOrders = await Order.find({
            stripeSessionId: sessionId,
            buyerEmail,
        })
            .select("amount productId paymentStatus isVerified")
            .lean();
        if (buyerOrders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Checkout session not found for this buyer.",
            });
        }
        if (buyerOrders.every((order) => order.paymentStatus === "paid" && order.isVerified)) {
            return res.status(200).json({
                success: true,
                data: { status: "paid", verified: true },
            });
        }
        if (buyerOrders.every((order) => order.paymentStatus === "failed")) {
            return res.status(200).json({
                success: true,
                data: { status: "failed", verified: false },
            });
        }
        const session = await getStripe().checkout.sessions.retrieve(sessionId);
        const sessionBuyerEmail = String(session.metadata?.buyerEmail || "")
            .trim()
            .toLowerCase();
        if (sessionBuyerEmail !== buyerEmail) {
            return res.status(403).json({
                success: false,
                message: "This checkout session belongs to another buyer.",
            });
        }
        const orderProductIds = buyerOrders
            .map((order) => String(order.productId))
            .sort();
        const sessionProductIds = String(session.metadata?.productIds || "")
            .split(",")
            .filter(Boolean)
            .sort();
        if (session.mode !== "payment" ||
            JSON.stringify(sessionProductIds) !== JSON.stringify(orderProductIds)) {
            return res.status(409).json({
                success: false,
                message: "Checkout session details do not match this order.",
            });
        }
        const expectedAmount = buyerOrders.reduce((total, order) => total + Math.round(Number(order.amount) * 100), 0);
        if (session.currency !== "usd" || session.amount_total !== expectedAmount) {
            return res.status(409).json({
                success: false,
                message: "Checkout amount does not match the order total.",
            });
        }
        if (session.status === "expired") {
            await Order.updateMany({
                stripeSessionId: sessionId,
                buyerEmail,
                paymentStatus: "pending",
            }, { $set: { paymentStatus: "failed", status: "failed" } });
            return res.status(200).json({
                success: true,
                data: { status: "failed", verified: false },
            });
        }
        const isPaid = session.payment_status === "paid" ||
            (session.payment_status === "no_payment_required" &&
                expectedAmount === 0);
        if (!isPaid) {
            return res.status(202).json({
                success: true,
                data: { status: "pending", verified: false },
            });
        }
        const paymentIntentId = typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id || "";
        const validatedAt = new Date();
        await recordVerifiedCheckout(sessionId, paymentIntentId, validatedAt);
        return res.status(200).json({
            success: true,
            data: {
                status: "paid",
                verified: true,
                validatedAt: validatedAt.toISOString(),
            },
        });
    }
    catch (error) {
        return next(error);
    }
};
const handleWebhook = async (req, res, next) => {
    try {
        const secret = process.env.STRIPE_WEBHOOK_SECRET;
        if (!secret) {
            return res.status(500).json({
                success: false,
                message: "STRIPE_WEBHOOK_SECRET is not configured.",
            });
        }
        const signature = req.headers["stripe-signature"];
        if (!signature || typeof signature !== "string") {
            return res.status(400).json({
                success: false,
                message: "Missing Stripe signature.",
            });
        }
        const event = getStripe().webhooks.constructEvent(req.body, signature, secret);
        if (event.type === "checkout.session.expired" ||
            event.type === "checkout.session.async_payment_failed") {
            const session = event.data.object;
            await Order.updateMany({ stripeSessionId: session.id, paymentStatus: "pending" }, { $set: { paymentStatus: "failed", status: "failed" } });
        }
        else if (event.type === "checkout.session.completed" ||
            event.type === "checkout.session.async_payment_succeeded") {
            const session = event.data.object;
            if (session.payment_status === "paid" ||
                session.payment_status === "no_payment_required") {
                const paymentIntentId = typeof session.payment_intent === "string"
                    ? session.payment_intent
                    : session.payment_intent?.id || "";
                await recordVerifiedCheckout(session.id, paymentIntentId, new Date(event.created * 1000));
            }
        }
        return res.status(200).json({ received: true });
    }
    catch (error) {
        return next(error);
    }
};
export const PaymentController = {
    getAdminPayments,
    createCheckoutSession,
    verifyCheckoutSession,
    handleWebhook,
};
