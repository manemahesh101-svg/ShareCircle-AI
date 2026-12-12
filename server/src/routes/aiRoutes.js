import { Router } from 'express';
import { getRecommendations, matchItems } from '../controllers/aiController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/match', optionalAuth, matchItems);
router.get('/recommendations', optionalAuth, getRecommendations);

export default router;
