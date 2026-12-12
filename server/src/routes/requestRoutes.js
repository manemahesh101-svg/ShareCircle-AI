import { Router } from 'express';
import {
  acceptBorrowRequest,
  cancelBorrowRequest,
  createBorrowRequest,
  getReceivedRequests,
  getRequestById,
  getSentRequests,
  rejectBorrowRequest,
} from '../controllers/requestController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);

router.post('/', createBorrowRequest);
router.get('/sent', getSentRequests);
router.get('/received', getReceivedRequests);
router.get('/:id', getRequestById);
router.patch('/:id/accept', acceptBorrowRequest);
router.patch('/:id/reject', rejectBorrowRequest);
router.patch('/:id/cancel', cancelBorrowRequest);

export default router;
