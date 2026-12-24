import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import Stripe from "stripe";
import { Product } from "../product/product.model.js";
import { Order } from "../order/order.model.js";

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured.");
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

const createCheckoutSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const items = req.body?.items;
    const buyerEmail = String(
      req.body?.buyerEmail ||
      (req as any).user?.email ||
      req.headers["x-user-email"] ||
      "",
    ).trim().toLowerCase();

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one product is required.",
      });
    }
    if (!buyerEmail) {
      return res.status(400).json({
        success: false,
        message: "Buyer email is required.",
      });
    }

    const users = mongoose.connection.db?.collection("users");
    const buyer = users
      ? await users.findOne({ email: buyerEmail })
      : null;
    if (!buyer) {
      return res.status(404).json({
        success: false,
        message: "Buyer account not found.",
      });
    }
    if (String(buyer.role || "buyer").toLowerCase() !== "buyer") {
      return res.status(403).json({
        success: false,
        message: "Only buyer accounts can purchase products.",
      });
    }

    const isBlocked = Boolean(
      buyer.isBlocked === true ||
      buyer.banned === true ||
      String(buyer.status || "").toLowerCase() === "blocked",
    );
    if (isBlocked) {
      return res.status(403).json({
        success: false,
        code: "USER_BLOCKED",
        message: "Your account has been blocked by an Admin.",
      });
    }

    const productIds = Array.from(new Set(items.map((id) => String(id))));
    const products = await Product.find({
      _id: { $in: productIds },
      status: "Approved",
    }).select("+fileStorageKey");

    if (products.length !== productIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more products are unavailable or not approved.",
      });
    }

    const lineItems = products.map((product) => {
      const absoluteThumbnail =
        product.thumbnail?.startsWith("http")
          ? product.thumbnail
          : `${process.env.SERVER_URL?.replace(/\/$/, "") || "http://localhost:5000"}${product.thumbnail?.startsWith("/") ? product.thumbnail : `/${product.thumbnail}`}`;
      const effectivePrice =
        typeof product.discountPrice === "number" &&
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
            images:
              product.thumbnail && absoluteThumbnail
                ? [absoluteThumbnail]
                : undefined,
          },
        },
      };
    });

    const stripe = getStripe();
    const clientUrl =
      process.env.CLIENT_URL?.replace(/\/$/, "") || "http://localhost:3000";
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: buyerEmail,
      line_items: lineItems,
      success_url: `${clientUrl}/dashboard/buyer/orders?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/checkout?canceled=true`,
      metadata: {
        buyerEmail,
        productIds: productIds.join(","),
      },
    });

    await Order.insertMany(
      products.map((product) => ({
        buyerEmail,
        productId: product._id,
        sellerEmail: product.creatorEmail,
        title: product.title,
        thumbnail: product.thumbnail,
        fileType: product.fileType,
        fileStorageKey: product.fileStorageKey,
        amount:
          typeof product.discountPrice === "number" &&
          product.discountPrice >= 0 &&
          product.discountPrice < product.regularPrice
            ? product.discountPrice
            : product.regularPrice,
        stripeSessionId: session.id,
        paymentStatus: "pending",
        status: "pending",
        isVerified: false,
      })),
    );

    return res.status(200).json({ success: true, url: session.url });
  } catch (error) {
    return next(error);
  }
};

const handleWebhook = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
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

    const event = getStripe().webhooks.constructEvent(
      req.body,
      signature,
      secret,
    );

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const existingPaid = await Order.findOne({
        stripeSessionId: session.id,
        paymentStatus: "paid",
      }).lean();

      if (!existingPaid) {
        const paymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id;

        const result = await Order.updateMany(
          { stripeSessionId: session.id },
          {
            $set: {
              paymentStatus: "paid",
              status: "completed",
              isVerified: true,
              stripePaymentIntentId: paymentIntentId || "",
            },
          },
        );

        if (result.modifiedCount > 0) {
          const paidOrders = await Order.find({
            stripeSessionId: session.id,
            paymentStatus: "paid",
          }).select("productId");
          for (const order of paidOrders) {
            await Product.updateOne(
              { _id: order.productId },
              { $inc: { salesCount: 1 } },
            );
          }
        }
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    return next(error);
  }
};

export const PaymentController = {
  createCheckoutSession,
  handleWebhook,
};
