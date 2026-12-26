import { NextFunction, Request, Response } from "express";
import { auth } from "../lib/auth.js";

export const requireAuthenticatedUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (typeof value === "string") {
        headers.set(name, value);
      } else if (Array.isArray(value)) {
        headers.set(name, value.join(", "));
      }
    }

    const session = await auth.api.getSession({ headers });
    if (!session?.user.email) {
      return res.status(401).json({
        success: false,
        message: "Please sign in to access your profile.",
      });
    }

    res.locals.authenticatedEmail = session.user.email;
    return next();
  } catch (error) {
    return next(error);
  }
};
