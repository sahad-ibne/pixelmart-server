import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";

export const requireActiveUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const email =
      res.locals.authenticatedEmail ||
      (req as any).user?.email ||
      req.body?.creatorEmail ||
      req.body?.sellerEmail ||
      req.body?.buyerEmail ||
      req.query?.creatorEmail ||
      req.query?.sellerEmail ||
      req.query?.buyerEmail ||
      req.params?.email ||
      req.headers["x-user-email"];

    if (!email || typeof email !== "string") {
      return next();
    }

    const usersCollection = mongoose.connection.db?.collection("users");
    if (!usersCollection) return next();

    const user = await usersCollection.findOne({
      email: email.trim().toLowerCase(),
    });

    const isBlocked = Boolean(
      user &&
      (user.isBlocked === true ||
        user.banned === true ||
        String(user.status || "").toLowerCase() === "blocked"),
    );

    if (isBlocked) {
      return res.status(403).json({
        success: false,
        code: "USER_BLOCKED",
        message:
          "Your account has been blocked by an Admin. You cannot perform authenticated platform actions.",
      });
    }

    return next();
  } catch (error) {
    return next(error);
  }
};
