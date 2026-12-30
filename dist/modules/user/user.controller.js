import { UserService } from "./user.service.js";
const getAllUsers = async (req, res, next) => {
    try {
        const result = await UserService.getAllUsers();
        res.status(200).json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        next(error);
    }
};
const getUserByEmail = async (req, res, next) => {
    try {
        const rawEmail = Array.isArray(req.params.email)
            ? req.params.email[0]
            : req.params.email;
        const email = decodeURIComponent(rawEmail || "")
            .trim()
            .toLowerCase();
        if (!email) {
            res.status(400).json({
                success: false,
                message: "Email is required",
            });
            return;
        }
        const authenticatedEmail = res.locals.authenticatedEmail;
        if (typeof authenticatedEmail !== "string" ||
            authenticatedEmail.trim().toLowerCase() !== email) {
            res.status(403).json({
                success: false,
                message: "You can only view your own user profile.",
            });
            return;
        }
        const result = await UserService.getUserByEmail(email);
        if (!result) {
            res.status(404).json({
                success: false,
                message: "User not found",
            });
            return;
        }
        res.status(200).json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        next(error);
    }
};
const getMyProfile = async (_req, res, next) => {
    try {
        const email = res.locals.authenticatedEmail;
        const result = await UserService.getProfile(email);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "User profile not found.",
            });
        }
        return res.status(200).json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        return next(error);
    }
};
const updateMyProfile = async (req, res, next) => {
    try {
        const email = res.locals.authenticatedEmail;
        const result = await UserService.updateProfile(email, req.body);
        if ("error" in result) {
            return res
                .status(result.code)
                .json({ success: false, message: result.error });
        }
        return res.status(200).json({
            success: true,
            message: "Profile updated.",
            data: result.data,
        });
    }
    catch (error) {
        return next(error);
    }
};
const createUser = async (_req, res, next) => {
    try {
        const sessionUser = res.locals.authenticatedUser;
        if (typeof sessionUser !== "object" ||
            sessionUser === null ||
            !("id" in sessionUser) ||
            typeof sessionUser.id !== "string" ||
            !("name" in sessionUser) ||
            typeof sessionUser.name !== "string" ||
            !("email" in sessionUser) ||
            typeof sessionUser.email !== "string") {
            return res.status(401).json({
                success: false,
                message: "A valid Better Auth session is required.",
            });
        }
        const result = await UserService.createUser({
            id: sessionUser.id,
            name: sessionUser.name,
            email: sessionUser.email,
            image: "image" in sessionUser && typeof sessionUser.image === "string"
                ? sessionUser.image
                : undefined,
        });
        return res.status(201).json({
            success: true,
            data: result,
        });
    }
    catch (error) {
        return next(error);
    }
};
export const UserController = {
    getAllUsers,
    getUserByEmail,
    getMyProfile,
    updateMyProfile,
    createUser,
};
