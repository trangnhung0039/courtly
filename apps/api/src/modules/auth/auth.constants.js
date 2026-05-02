export const OTP_TTL = 300;
export const OTP_MAX_ATTEMPTS = 3;
export const OTP_COOLDOWN = 60;
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_15M = 900;
export const LOGIN_LOCKOUT_WEEK = 604800;
export const MAX_LOCKOUTS = 5;
export const ACCESS_TOKEN_EXPIRY = '15m';
export const REFRESH_TOKEN_TTL = 604800;
export const SESSION_MAX_AGE = 86400;

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};
