import { NextFunction, Request, Response } from "express";
import { User } from "../modules/user/user.model.js";

function isUserBlocked(user: Record<string, unknown>): boolean {
  return Boolean(
    user.isBlocked === true ||
      user.banned === true ||
    String(user.status || "").toLowerCase() !== "active",
  );
}

type ResolvedAuthResult =
  | {
      ok: false;
      error: string;
      code: 401 | 403 | 404;
      errorCode?: string;
    }
  | {
      ok: true;
      user: Record<string, unknown>;
    };

async function resolveAuthenticatedUser(
  res: Response,
): Promise<ResolvedAuthResult> {
  const emailRaw: unknown = res.locals.authenticatedEmail;
  if (typeof emailRaw !== "string" || !emailRaw.trim()) {
    return {
      ok: false,
      error: "Unauthorized. Please sign in first.",
      code: 401,
    };
  }

  const normalizedEmail = emailRaw.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).lean();
  if (!user) {
    return {
      ok: false,
      error: "User account not found.",
      code: 404,
    };
  }

  const userRecord = user as unknown as Record<string, unknown>;
  if (isUserBlocked(userRecord)) {
    return {
      ok: false,
      error:
        "Your account has been blocked by an Admin. You cannot perform authenticated platform actions.",
      code: 403,
      errorCode: "USER_BLOCKED",
    };
  }

  return { ok: true, user: userRecord };
}

const requireRole = (role: "admin" | "seller" | "buyer") => async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const resolved = await resolveAuthenticatedUser(res);
    if (!resolved.ok) {
      return res.status(resolved.code).json({
        success: false,
        ...(resolved.errorCode ? { code: resolved.errorCode } : {}),
        message: resolved.error,
      });
    }

    if (String(resolved.user.role || "").toLowerCase() !== role) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. ${role[0].toUpperCase()}${role.slice(1)} access required.`,
      });
    }

    res.locals.currentUser = resolved.user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export const verifyAdmin = requireRole("admin");
export const verifySeller = requireRole("seller");
export const verifyBuyer = requireRole("buyer");
