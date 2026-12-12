import { Router } from 'express';
import {
  createReview,
  getMyReviews,
  getReviewsForUser,
} from '../controllers/reviewController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/my', protect, getMyReviews);
router.get('/user/:userId', getReviewsForUser);
router.post('/', protect, createReview);

export default router;
