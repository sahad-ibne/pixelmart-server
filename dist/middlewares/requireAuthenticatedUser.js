import { auth } from "../lib/auth.js";
import { UserService } from "../modules/user/user.service.js";
export const verifyToken = async (req, res, next) => {
    try {
        const authorization = req.get("authorization");
        const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
        if (!match) {
            return res.status(401).json({
                success: false,
                message: "A valid Bearer token is required.",
            });
        }
        const session = await auth.api.getSession({
            headers: new Headers({ Authorization: `Bearer ${match[1]}` }),
        });
        if (!session?.user?.email) {
            return res.status(401).json({
                success: false,
                message: "Your session is invalid or has expired. Please sign in again.",
            });
        }
        const email = session.user.email.trim().toLowerCase();
        if (typeof session.user.id !== "string" ||
            typeof session.user.name !== "string") {
            return res.status(401).json({
                success: false,
                message: "Your session does not contain a valid user profile.",
            });
        }
        await UserService.ensureUser({
            id: session.user.id,
            name: session.user.name,
            email,
            image: typeof session.user.image === "string" ? session.user.image : undefined,
        });
        res.locals.authenticatedEmail = email;
        res.locals.authenticatedUser = session.user;
        return next();
    }
    catch (error) {
        return next(error);
    }
};
