import multer from 'multer';
import { AppError } from '../lib/error.js';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/jpg'];

function createUpload({ maxSize, fieldName = 'file', maxCount = 1 }) {
  const storage = multer.memoryStorage();

  const upload = multer({
    storage,
    limits: { fileSize: maxSize },
    fileFilter(_req, file, cb) {
      if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new AppError('Chỉ chấp nhận file JPG/PNG', 400, 'INVALID_FILE'));
      }
    },
  });

  if (maxCount === 1) {
    return upload.single(fieldName);
  }
  return upload.array(fieldName, maxCount);
}

export const avatarUpload = createUpload({
  maxSize: 2 * 1024 * 1024,
  fieldName: 'avatar',
});

export const branchImageUpload = createUpload({
  maxSize: 5 * 1024 * 1024,
  fieldName: 'images',
  maxCount: 10,
});
