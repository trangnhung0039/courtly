import * as authService from './auth.service.js';
import { COOKIE_OPTIONS } from './auth.service.js';
import {
  parseAuthClient,
  refreshCookieName,
  assertRoleMatchesClient,
  refreshCookieNameForRole,
} from './auth-client.js';

const { maxAge: _maxAge, ...CLEAR_COOKIE_OPTIONS } = COOKIE_OPTIONS;

const LEGACY_REFRESH_COOKIE = 'refresh_token';

function clearLegacyRefreshCookie(res) {
  res.clearCookie(LEGACY_REFRESH_COOKIE, CLEAR_COOKIE_OPTIONS);
}

function setRefreshCookie(res, client, data) {
  if (data.refresh_token) {
    const name = refreshCookieName(client);
    res.cookie(name, data.refresh_token, COOKIE_OPTIONS);
    clearLegacyRefreshCookie(res);
    const { refresh_token: _rt, ...response } = data;
    return response;
  }
  return data;
}

export async function register(req, res, next) {
  try {
    const data = await authService.register(req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const client = parseAuthClient(req);
    const data = await authService.verifyEmail(req.body);
    assertRoleMatchesClient(data.user.role, client);
    res.json({ data: setRefreshCookie(res, client, data) });
  } catch (err) {
    next(err);
  }
}

export async function resendOtp(req, res, next) {
  try {
    const data = await authService.resendOtp(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const client = parseAuthClient(req);
    const data = await authService.login(req.body);
    assertRoleMatchesClient(data.user.role, client);
    res.json({ data: setRefreshCookie(res, client, data) });
  } catch (err) {
    next(err);
  }
}

export async function googleOAuth(req, res, next) {
  try {
    const client = parseAuthClient(req);
    const data = await authService.googleOAuth(req.body);
    assertRoleMatchesClient(data.user.role, client);
    res.json({ data: setRefreshCookie(res, client, data) });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const data = await authService.forgotPassword(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const data = await authService.resetPassword(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  let client;
  try {
    client = parseAuthClient(req);
  } catch (err) {
    return next(err);
  }
  const name = refreshCookieName(client);
  try {
    const data = await authService.refreshSession(req.cookies?.[name]);
    res.json({ data: setRefreshCookie(res, client, data) });
  } catch (err) {
    res.clearCookie(name, CLEAR_COOKIE_OPTIONS);
    clearLegacyRefreshCookie(res);
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    const name = refreshCookieNameForRole(req.user.role);
    await authService.logout(req.cookies?.[name]);
    res.clearCookie(name, CLEAR_COOKIE_OPTIONS);
    clearLegacyRefreshCookie(res);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
