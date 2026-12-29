import { Router } from "express";
import { ReviewController } from "./review.controller.js";
import { verifyToken } from "../../middlewares/requireAuthenticatedUser.js";
import { verifyBuyer } from "../../middlewares/requireRole.js";

const router = Router();

router.get("/featured", ReviewController.getFeaturedReviews);
router.get("/featured/:id", ReviewController.getFeaturedReviewDetails);
router.get("/my", verifyToken, verifyBuyer, ReviewController.getMyReviews);
router.post("/", verifyToken, verifyBuyer, ReviewController.createReview);
router.patch("/:id", verifyToken, verifyBuyer, ReviewController.updateReview);
router.delete("/:id", verifyToken, verifyBuyer, ReviewController.deleteReview);

export const ReviewRoutes = router;
