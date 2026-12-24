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

export const AdminController = { getOverview };
