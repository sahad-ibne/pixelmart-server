import { UserController } from "./user.controller.js";
import express from "express";
import { requireAuthenticatedUser } from "../../middlewares/requireAuthenticatedUser.js";

const router = express.Router();

router.get("/me", requireAuthenticatedUser, UserController.getMyProfile);
router.patch("/me", requireAuthenticatedUser, UserController.updateMyProfile);
router.get("/", UserController.getAllUsers);
router.get("/email/:email", UserController.getUserByEmail);
router.post("/", UserController.createUser);

export const UserRoutes = router;
