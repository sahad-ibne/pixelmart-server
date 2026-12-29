import { UserController } from "./user.controller.js";
import express from "express";
import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifyActiveUser } from "../../middlewares/requireActiveUser.js";
import { verifyAdmin } from "../../middlewares/requireRole.js";

const router = express.Router();

router.get(
  "/me",
  verifyToken,
  verifyActiveUser,
  UserController.getMyProfile,
);
router.patch(
  "/me",
  verifyToken,
  verifyActiveUser,
  UserController.updateMyProfile,
);
router.get("/", verifyToken, verifyAdmin, UserController.getAllUsers);
router.get(
  "/email/:email",
  verifyToken,
  verifyActiveUser,
  UserController.getUserByEmail,
);
router.post("/", verifyToken, UserController.createUser);

export const UserRoutes = router;
