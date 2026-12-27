import { Router } from "express";
import { ReviewController } from "./review.controller.js";

const router = Router();

router.get("/featured", ReviewController.getFeaturedReviews);
router.get("/featured/:id", ReviewController.getFeaturedReviewDetails);
router.get("/my", ReviewController.getMyReviews);
router.post("/", ReviewController.createReview);
router.patch("/:id", ReviewController.updateReview);
router.delete("/:id", ReviewController.deleteReview);

export const ReviewRoutes = router;
