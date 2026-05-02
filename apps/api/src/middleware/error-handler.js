import { AppError } from '../lib/error.js';

export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError && err.status < 500) {
    console.warn(`[${err.status}] ${req.method} ${req.originalUrl} — ${err.message}`);
    return res.status(err.status).json({
      error: { code: err.code || 'ERROR', message: err.message },
    });
  }

  console.error(err.stack || err);

  res.status(err instanceof AppError ? err.status : 500).json({
    error: {
      code: err instanceof AppError ? err.code : 'INTERNAL_ERROR',
      message: err instanceof AppError ? err.message : 'Lỗi hệ thống. Vui lòng thử lại sau.',
    },
  });
}
