import { AppError } from '../../lib/error.js';

/** Tên cookie refresh theo từng frontend — tránh dùng chung một cookie trên cùng host (localhost). */
export const REFRESH_COOKIE_NAMES = {
  web: 'courtly_rt_web',
  owner: 'courtly_rt_owner',
  admin: 'courtly_rt_admin',
};

const ROLE_FOR_CLIENT = {
  web: 'CUSTOMER',
  owner: 'OWNER',
  admin: 'ADMIN',
};

/** @returns {'web' | 'owner' | 'admin'} */
export function parseAuthClient(req) {
  const raw = req.headers['x-courtly-client'];
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (v === 'web' || v === 'owner' || v === 'admin') return v;
  throw new AppError(
    'Thiếu hoặc sai header X-Courtly-Client (web | owner | admin)',
    400,
    'INVALID_AUTH_CLIENT',
  );
}

export function refreshCookieName(client) {
  return REFRESH_COOKIE_NAMES[client];
}

export function assertRoleMatchesClient(role, client) {
  if (ROLE_FOR_CLIENT[client] !== role) {
    throw new AppError('Tài khoản không thuộc cổng đăng nhập này', 403, 'WRONG_PORTAL');
  }
}

export function refreshCookieNameForRole(role) {
  if (role === 'CUSTOMER') return REFRESH_COOKIE_NAMES.web;
  if (role === 'OWNER') return REFRESH_COOKIE_NAMES.owner;
  if (role === 'ADMIN') return REFRESH_COOKIE_NAMES.admin;
  throw new AppError('Vai trò không hợp lệ', 400, 'INVALID_ROLE');
}
