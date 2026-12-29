import { Request, Response, NextFunction } from "express";
import { User } from "../modules/user/user.model.js";

export const verifyActiveUser = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const email: unknown = res.locals.authenticatedEmail;
    if (typeof email !== "string" || !email.trim()) {
      return res.status(401).json({
        success: false,
        message: "A valid Bearer token is required.",
      });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const userRecord = user as unknown as Record<string, unknown>;
    if (
      userRecord.isBlocked === true ||
      userRecord.banned === true ||
      String(user.status || "").toLowerCase() !== "active"
    ) {
      return res.status(403).json({
        success: false,
        code: "USER_BLOCKED",
        message:
          "Your account has been blocked by an Admin. You cannot perform authenticated platform actions.",
      });
    }

    res.locals.currentUser = user;
    return next();
  } catch (error) {
    return next(error);
  }
};
