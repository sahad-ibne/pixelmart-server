import { SellerApplicationService } from "./seller-application.service.js";
const getAuthenticatedEmail = (res) => {
    const email = res.locals.authenticatedEmail;
    return typeof email === "string" && email.trim()
        ? email.trim().toLowerCase()
        : undefined;
};
const submitApplication = async (req, res, next) => {
    try {
        const userEmail = getAuthenticatedEmail(res);
        if (!userEmail) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized. Please log in first.",
            });
        }
        const body = req.body || {};
        const storeName = typeof body.storeName === "string" ? body.storeName.trim() : "";
        const storeDescription = typeof body.storeDescription === "string"
            ? body.storeDescription.trim()
            : "";
        const phone = typeof body.phone === "string" ? body.phone.trim() : "";
        const country = typeof body.country === "string" ? body.country.trim() : "";
        const portfolioUrl = typeof body.portfolioUrl === "string" ? body.portfolioUrl.trim() : "";
        const categories = Array.isArray(body.categories)
            ? body.categories.map((c) => String(c).trim()).filter(Boolean)
            : [];
        if (!storeName || !storeDescription || !phone || !country) {
            return res.status(400).json({
                success: false,
                message: "Store name, store description, phone, and country are required.",
            });
        }
        const data = await SellerApplicationService.submitApplication(userEmail, {
            storeName,
            storeDescription,
            phone,
            country,
            portfolioUrl,
            categories,
        });
        return res.status(201).json({
            success: true,
            message: "Seller application submitted for review.",
            data,
        });
    }
    catch (error) {
        if (error instanceof Error) {
            const msg = error.message;
            if (msg.includes("already has seller") ||
                msg.includes("already have a pending")) {
                return res.status(409).json({ success: false, message: msg });
            }
            if (msg.includes("User not found")) {
                return res.status(404).json({ success: false, message: msg });
            }
        }
        return next(error);
    }
};
const getMyApplication = async (_req, res, next) => {
    try {
        const userEmail = getAuthenticatedEmail(res);
        if (!userEmail) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized. Please log in first.",
            });
        }
        const data = await SellerApplicationService.getMyApplication(userEmail);
        return res.status(200).json({
            success: true,
            data: data || null,
        });
    }
    catch (error) {
        return next(error);
    }
};
const getAllApplicationsForAdmin = async (req, res, next) => {
    try {
        const status = typeof req.query.status === "string" ? req.query.status : undefined;
        const data = await SellerApplicationService.getAllApplicationsForAdmin(status);
        return res.status(200).json({
            success: true,
            data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const reviewApplication = async (req, res, next) => {
    try {
        const adminEmail = getAuthenticatedEmail(res);
        if (!adminEmail) {
            return res.status(401).json({
                success: false,
                message: "A valid administrator session is required.",
            });
        }
        const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
        const { status, rejectionReason } = req.body || {};
        if (status !== "Approved" && status !== "Rejected") {
            return res.status(400).json({
                success: false,
                message: "Status must be Approved or Rejected.",
            });
        }
        const result = await SellerApplicationService.reviewApplication(id, status, adminEmail, typeof rejectionReason === "string" ? rejectionReason : undefined);
        if (!result.ok) {
            return res.status(result.code).json({
                success: false,
                message: result.error,
            });
        }
        return res.status(200).json({
            success: true,
            message: status === "Approved"
                ? "Seller application approved. User role updated to Seller."
                : "Seller application rejected.",
            data: result.data,
        });
    }
    catch (error) {
        return next(error);
    }
};
export const SellerApplicationController = {
    submitApplication,
    getMyApplication,
    getAllApplicationsForAdmin,
    reviewApplication,
};
