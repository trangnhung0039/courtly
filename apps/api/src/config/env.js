export const env = {
  PORT: process.env.PORT || 3001,
  NODE_ENV: process.env.NODE_ENV || 'development',

  DATABASE_URL: process.env.DATABASE_URL,
  REDIS_URL: process.env.REDIS_URL,

  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,

  SEPAY_MERCHANT_ID: process.env.SEPAY_MERCHANT_ID,
  SEPAY_SECRET_KEY: process.env.SEPAY_SECRET_KEY,
  /** Nếu SePay dashboard đặt secret riêng cho IPN, điền vào đây; không thì dùng SEPAY_SECRET_KEY */
  SEPAY_IPN_SECRET_KEY: process.env.SEPAY_IPN_SECRET_KEY,
  /** true = chấp nhận IPN khi SePay không gửi X-Secret-Key/Authorization (chỉ dev/test; production bật SECRET_KEY trên SePay) */
  SEPAY_IPN_ALLOW_MISSING_SECRET:
    String(process.env.SEPAY_IPN_ALLOW_MISSING_SECRET || '').toLowerCase() === 'true',
  SEPAY_ENV: process.env.SEPAY_ENV === 'production' ? 'production' : 'sandbox',
  SEPAY_CHECKOUT_INIT_URL: process.env.SEPAY_CHECKOUT_INIT_URL,

  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,

  RESEND_API_KEY: process.env.RESEND_API_KEY,
  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || 'noreply@courtly.vn',

  API_URL: process.env.API_URL || 'http://localhost:3001',
  WEB_URL: process.env.WEB_URL || 'http://localhost:3000',
  OWNER_URL: process.env.OWNER_URL || 'http://localhost:3002',
  ADMIN_URL: process.env.ADMIN_URL || 'http://localhost:3003',
};
