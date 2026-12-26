import mongoose from "mongoose";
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

  return application;
};

const getAllApplicationsForAdmin = async (status?: string) => {
  const filter: Record<string, unknown> = {};
  if (
    status &&
    ["Pending", "Approved", "Rejected"].includes(status)
  ) {
    filter.status = status;
  }

  const applications = await SellerApplication.find(filter)
    .sort({ createdAt: -1 })
    .lean();

  const userIds = Array.from(
    new Set(applications.map((app) => String(app.userId)).filter(Boolean)),
  );
  const users = userIds.length
    ? await User.find({ _id: { $in: userIds } })
        .select("name email role status image isBlocked banned")
        .lean()
    : [];
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  return applications.map((app) => {
    const user = userMap.get(String(app.userId)) as
      | (typeof users[number] & { isBlocked?: boolean; banned?: boolean })
      | undefined;
    const isBlocked = Boolean(
      user &&
        (user.isBlocked === true ||
          user.banned === true ||
          String(user.status || "").toLowerCase() === "blocked"),
    );

    return {
      ...app,
      applicant: user
        ? {
            _id: String(user._id),
            name: user.name || app.userName,
            email: user.email || app.userEmail,
            image: user.image || "",
            role: String(user.role || "Buyer"),
            accountStatus: isBlocked ? "Blocked" : "Active",
          }
        : null,
    };
  });
};

type ReviewApplicationResult =
  | {
      ok: false;
      error: string;
      code: 400 | 404 | 409;
    }
  | {
      ok: true;
      data: Record<string, unknown>;
    };

const reviewApplication = async (
  applicationId: string,
  decision: "Approved" | "Rejected",
  adminEmail: string,
  rejectionReason?: string,
): Promise<ReviewApplicationResult> => {
  if (!mongoose.isValidObjectId(applicationId)) {
    return { ok: false, error: "Invalid application ID.", code: 400 };
  }

  const application = await SellerApplication.findById(applicationId);
  if (!application) {
    return { ok: false, error: "Seller application not found.", code: 404 };
  }

  if (application.status === "Approved" && decision === "Rejected") {
    return {
      ok: false,
      error:
        "Approved applications cannot be rejected here. Manage user roles from User Management.",
      code: 409,
    };
  }

  const trimmedReason = rejectionReason?.trim() || "";
  if (decision === "Rejected" && !trimmedReason) {
    return {
      ok: false,
      error: "Please provide a reason when rejecting a seller application.",
      code: 400,
    };
  }

  application.status = decision;
  application.reviewedBy = adminEmail;
  application.reviewedAt = new Date();
  application.rejectionReason = decision === "Rejected" ? trimmedReason : "";

  await application.save();

  // Automatically promote user from Buyer to Seller when approved
  if (decision === "Approved") {
    const updatedUser = await User.findByIdAndUpdate(
      application.userId,
      {
        $set: {
          role: "Seller",
          storeName: application.storeName,
        },
      },
      { new: true },
    ).lean();

    return {
      ok: true,
      data: {
        ...application.toObject(),
        applicant: updatedUser
          ? {
              _id: String(updatedUser._id),
              name: updatedUser.name,
              email: updatedUser.email,
              image: updatedUser.image || "",
              role: String(updatedUser.role || "Seller"),
              accountStatus:
                String(updatedUser.status || "").toLowerCase() === "blocked"
                  ? "Blocked"
                  : "Active",
            }
          : null,
      },
    };
  }

  return { ok: true, data: application.toObject() as unknown as Record<string, unknown> };
};

export const SellerApplicationService = {
  submitApplication,
  getMyApplication,
  getAllApplicationsForAdmin,
  reviewApplication,
};
