import rateLimit from 'express-rate-limit';

const isTest = process.env.NODE_ENV === 'test';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  skip: () => isTest,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Quá nhiều request. Vui lòng thử lại sau.' },
  },
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Quá nhiều request upload.' },
  },
});

export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
});

export const geocodeLimiter = rateLimit({
  windowMs: 1000,
  max: 1,
  keyGenerator: (req) => /** @type {any} */ (req).user?.sub ?? /** @type {any} */ (req).ip,
  message: {
    error: { code: 'RATE_LIMITED', message: 'Quá nhanh. Vui lòng chờ 1 giây.' },
  },
});
