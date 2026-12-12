import { Router } from 'express';
import {
  createItem,
  deleteItem,
  getItemById,
  getItems,
  getMyItems,
  updateItem,
  updateItemAvailability,
  updateItemStatus,
  uploadImages,
} from '../controllers/itemController.js';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';
import { uploadItemImagesMiddleware } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/', optionalAuth, getItems);
router.get('/my', protect, getMyItems);
router.post('/upload', protect, uploadItemImagesMiddleware, uploadImages);
router.post('/', protect, createItem);

router.get('/:id', getItemById);
router.put('/:id', protect, updateItem);
router.patch('/:id/status', protect, updateItemStatus);
router.patch('/:id/availability', protect, updateItemAvailability);
router.delete('/:id', protect, deleteItem);

export default router;
