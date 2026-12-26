// admin.controller.ts
import { Request, Response, NextFunction } from "express";
import { AdminService } from "./admin.service.js";

const getOverview = async (
  _req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const data = await AdminService.getOverviewStats();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

// admin.controller.ts-এ যুক্ত করো:
const getUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await AdminService.getUsersForAdmin({
      search:
        typeof req.query.search === "string" ? req.query.search : undefined,
      role: typeof req.query.role === "string" ? req.query.role : undefined,
      status:
        typeof req.query.status === "string" ? req.query.status : undefined,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

const changeUserRole = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await AdminService.updateUserRole(id, req.body?.role);
    if ("error" in result) {
      return res
        .status(result.code)
        .json({ success: false, message: result.error });
    }
    return res
      .status(200)
      .json({ success: true, message: "Role updated.", data: result.data });
  } catch (error) {
    return next(error);
  }
};

const changeUserStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const accountStatus = req.body?.accountStatus;
    if (accountStatus !== "active" && accountStatus !== "blocked") {
      return res.status(400).json({
        success: false,
        message: "accountStatus must be 'active' or 'blocked'.",
      });
    }
    const result = await AdminService.updateUserBlockStatus(id, accountStatus);
    if ("error" in result) {
      return res
        .status(result.code)
        .json({ success: false, message: result.error });
    }
    return res.status(200).json({
      success: true,
      message:
        accountStatus === "blocked" ? "User blocked." : "User unblocked.",
      data: result.data,
    });
  } catch (error) {
    return next(error);
  }
};

const getOrders = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsePositiveInt = (val: unknown) => {
      if (typeof val !== "string" || !val.trim()) return undefined;
      const n = Number(val);
      return Number.isFinite(n) && n > 0 ? n : undefined;
    };

    const data = await AdminService.getOrdersForAdmin({
      search:
        typeof req.query.search === "string" ? req.query.search : undefined,
      status:
        typeof req.query.status === "string" ? req.query.status : undefined,
      page: parsePositiveInt(req.query.page),
      limit: parsePositiveInt(req.query.limit),
    });

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
};

const getOrderDetails = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const result = await AdminService.getOrderDetailsForAdmin(id);

    if (!result.ok) {
      return res
        .status(result.code)
        .json({ success: false, message: result.error });
    }

    return res.status(200).json({ success: true, data: result.data });
  } catch (error) {
    return next(error);
  }
};

export const AdminController = {
  getOverview,
  getUsers,
  changeUserRole,
  changeUserStatus,
  getOrders,
  getOrderDetails,
};
