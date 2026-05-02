import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { uploadLimiter } from '../../middleware/rate-limit.js';
import { AppError } from '../../lib/error.js';
import * as ctrl from './upload.controller.js';

const ALLOWED_MIME = ['image/jpeg', 'image/png'];
const MAX_SIZE = 5 * 1024 * 1024;

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: { fileSize: MAX_SIZE },
  fileFilter(_req, file, cb) {
    if (ALLOWED_MIME.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          'Chỉ chấp nhận file JPG hoặc PNG',
          400,
          'INVALID_FILE_TYPE',
        ),
      );
    }
  },
});

export const uploadRoutes = Router();

uploadRoutes.post(
  '/id-card',
  authenticate,
  authorize('OWNER'),
  uploadLimiter,
  upload.single('file'),
  ctrl.uploadIdCard,
);

uploadRoutes.post(
  '/court-photos',
  authenticate,
  authorize('OWNER'),
  uploadLimiter,
  upload.array('files', 4),
  ctrl.uploadCourtPhotos,
);

uploadRoutes.post(
  '/web-home-image',
  authenticate,
  authorize('ADMIN'),
  uploadLimiter,
  upload.single('image'),
  ctrl.uploadWebHomeImage,
);
