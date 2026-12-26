import { SellerApplication } from "./seller-application.model.js";
import { User } from "../user/user.model.js";

const submitApplication = async (
  userEmail: string,
  payload: {
    storeName: string;
    storeDescription: string;
    phone: string;
    country: string;
    portfolioUrl?: string;
    categories?: string[];
  },
) => {
  const normalizedEmail = userEmail.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) throw new Error("User not found.");

  const role = String(user.role).toLowerCase();
  if (role === "seller" || role === "admin") {
    throw new Error("Your account already has seller or higher privileges.");
  }

  const existingPending = await SellerApplication.findOne({
    userId: user._id,
    status: "Pending",
  });
  if (existingPending) {
    throw new Error("You already have a pending seller application.");
  }

  return SellerApplication.create({
    userId: user._id,
    userEmail: normalizedEmail,
    userName: user.name,
    storeName: payload.storeName.trim(),
    storeDescription: payload.storeDescription.trim(),
    phone: payload.phone.trim(),
    country: payload.country.trim(),
    portfolioUrl: payload.portfolioUrl?.trim() || "",
    categories: Array.isArray(payload.categories) ? payload.categories : [],
    status: "Pending",
  });
};

const getMyApplication = async (userEmail: string) => {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() });
  if (!user) return null;

  const application = await SellerApplication.findOne({ userId: user._id })
    .sort({ createdAt: -1 })
    .lean();

  if (
    application?.status === "Approved" &&
    !["seller", "admin"].includes(String(user.role).toLowerCase())
  ) {
    await User.findByIdAndUpdate(user._id, {
      role: "Seller",
      storeName: application.storeName,
    });
  }

  return application;
};

const getAllApplicationsForAdmin = async (status?: string) => {
  const filter: Record<string, unknown> = {};
  if (status && status !== "All") {
    filter.status = status;
  }
  return SellerApplication.find(filter).sort({ createdAt: -1 }).lean();
};

const reviewApplication = async (
  applicationId: string,
  decision: "Approved" | "Rejected",
  adminEmail: string,
  rejectionReason?: string,
) => {
  const application = await SellerApplication.findById(applicationId);
  if (!application) return null;

  application.status = decision;
  application.reviewedBy = adminEmail;
  application.reviewedAt = new Date();
  application.rejectionReason =
    decision === "Rejected"
      ? rejectionReason?.trim() ||
        "Application did not meet marketplace criteria."
      : "";

  await application.save();

  // Approve হলে User-এর role স্বয়ংক্রিয়ভাবে Buyer -> Seller হবে
  if (decision === "Approved") {
    await User.findByIdAndUpdate(application.userId, {
      role: "Seller",
      storeName: application.storeName,
    });
  }

  return application;
};

export const SellerApplicationService = {
  submitApplication,
  getMyApplication,
  getAllApplicationsForAdmin,
  reviewApplication,
};
