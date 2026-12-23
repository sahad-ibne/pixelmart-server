import { UserController } from "./user.controller.js";
import express from "express";

const router = express.Router();

router.get("/", UserController.getAllUsers);
router.get("/email/:email", UserController.getUserByEmail);
router.post("/", UserController.createUser);

export const UserRoutes = router;
