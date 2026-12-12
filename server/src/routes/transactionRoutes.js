import { Router } from 'express';
import {
  cancelTransaction,
  confirmReturn,
  getActiveTransactions,
  getBorrowedTransactions,
  getLentTransactions,
  getTransactionById,
  getTransactionHistory,
  requestReturn,
} from '../controllers/transactionController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.use(protect);

router.get('/borrowed', getBorrowedTransactions);
router.get('/lent', getLentTransactions);
router.get('/active', getActiveTransactions);
router.get('/history', getTransactionHistory);
router.get('/:id', getTransactionById);
router.patch('/:id/request-return', requestReturn);
router.patch('/:id/confirm-return', confirmReturn);
router.patch('/:id/cancel', cancelTransaction);

export default router;
