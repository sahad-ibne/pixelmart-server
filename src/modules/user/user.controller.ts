import { NextFunction, Request, Response } from "express";
import { UserService } from "./user.service.js";

const getAllUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await UserService.getAllUsers();
    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};
const getUserByEmail = async (
  req: Request<{ email: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> => {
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
  } catch (error) {
    next(error);
  }
};

const createUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await UserService.createUser(req.body);

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const UserController = {
  getAllUsers,
  getUserByEmail,
  createUser,
};
