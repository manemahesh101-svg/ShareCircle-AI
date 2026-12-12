import multer from 'multer';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_ITEM_IMAGES,
} from '../constants/itemConstants.js';
import { AppError } from './errorHandler.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: MAX_ITEM_IMAGES,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new AppError('Only JPEG, PNG, and WebP image files are allowed', 400),
        false
      );
    }
    return cb(null, true);
  },
});

export function uploadItemImagesMiddleware(req, res, next) {
  const handler = upload.array('images', MAX_ITEM_IMAGES);
  handler(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('Each image file must be 5 MB or smaller', 400));
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(new AppError(`You can upload up to ${MAX_ITEM_IMAGES} images per listing`, 400));
      }
      return next(new AppError(err.message, 400));
    }

    return next(err);
  });
}
