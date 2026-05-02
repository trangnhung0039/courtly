import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { resend } from '../../lib/resend.js';
import { env } from '../../config/env.js';
import { savePasswordHistory, checkPasswordHistory } from '../../lib/password-history.js';
import { AppError } from '../../lib/error.js';
import { generateOtp, verifyOtp, sendOtpEmail } from '../../lib/otp.js';
import { ownerPasswordSchema } from '@courtly/shared/schemas';
import { renderWelcomeCustomerEmail, renderWelcomeOwnerEmail } from '@courtly/email';
import {
  LOGIN_MAX_ATTEMPTS, LOGIN_LOCKOUT_15M, LOGIN_LOCKOUT_WEEK, MAX_LOCKOUTS,
  ACCESS_TOKEN_EXPIRY, REFRESH_TOKEN_TTL, SESSION_MAX_AGE,
  COOKIE_OPTIONS,
} from './auth.constants.js';

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

// ─── JWT & Session ──────────────────────────────────────

function generateAccessToken(user, sessionId) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, session_id: sessionId },
    env.JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY },
  );
}

async function generateRefreshToken(userId, sessionId, createdAt = Date.now()) {
  const tokenId = crypto.randomUUID();
  const token = crypto.randomUUID();
  const tokenHash = await bcrypt.hash(token, 10);

  await redis.set(
    `refresh_token:${userId}:${tokenId}`,
    JSON.stringify({ token_hash: tokenHash, session_id: sessionId, created_at: createdAt }),
    { EX: REFRESH_TOKEN_TTL },
  );

  return `${userId}:${tokenId}:${token}`;
}

function formatUser(user) {
  return { id: user.id, email: user.email, full_name: user.fullName, role: user.role, status: user.status };
}

async function createSession(user) {
  const sessionId = crypto.randomUUID();
  const accessToken = generateAccessToken(user, sessionId);
  const refreshToken = await generateRefreshToken(user.id, sessionId);

  return { access_token: accessToken, refresh_token: refreshToken, user: formatUser(user) };
}

async function revokeAllUserSessions(userId) {
  const keys = [];
  for await (const key of redis.scanIterator({ MATCH: `refresh_token:${userId}:*`, COUNT: 100 })) {
    keys.push(key);
  }
  if (keys.length > 0) {
    await redis.del(keys);
  }
}

// ─── Login Lockout ──────────────────────────────────────

async function checkLoginLockout(email) {
  const lockoutCount = await redis.get(`login_lockout:${email}`);
  if (lockoutCount && Number(lockoutCount) >= MAX_LOCKOUTS) {
    throw new AppError('Tài khoản của bạn bị khóa 1 tuần. Vui lòng truy cập lại sau 1 tuần', 403, 'ACCOUNT_LOCKED_WEEK');
  }

  const attempts = await redis.get(`login_attempts:${email}`);
  if (attempts && Number(attempts) >= LOGIN_MAX_ATTEMPTS) {
    throw new AppError('Tài khoản của bạn bị khóa 15 phút. Vui lòng truy cập lại sau 15 phút', 403, 'ACCOUNT_LOCKED_15M');
  }
}

async function incrementLoginAttempts(email) {
  const attempts = await redis.incr(`login_attempts:${email}`);
  await redis.expire(`login_attempts:${email}`, LOGIN_LOCKOUT_15M);

  if (attempts >= LOGIN_MAX_ATTEMPTS) {
    await redis.incr(`login_lockout:${email}`);
    await redis.expire(`login_lockout:${email}`, LOGIN_LOCKOUT_WEEK);
  }
}

async function clearLoginAttempts(email) {
  await redis.del(`login_attempts:${email}`);
}

// ─── Public Service Methods ─────────────────────────────

export async function register({ full_name, email, phone, password, role }) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError('Email này đã được sử dụng. Vui lòng đăng nhập hoặc dùng email khác', 409, 'DUPLICATE');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const status = role === 'OWNER' ? 'PENDING_VERIFICATION' : 'ACTIVE';

  await db.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: { email, passwordHash, fullName: full_name, phone, role, status, emailVerified: false },
    });

    if (role === 'CUSTOMER') {
      await tx.customerTierRecord.create({ data: { userId: u.id } });
    } else {
      await tx.ownerTierRecord.create({ data: { userId: u.id } });
    }

    await tx.passwordHistory.create({ data: { userId: u.id, passwordHash } });
  });

  const otp = await generateOtp(email);
  await sendOtpEmail(email, full_name, otp);

  return { message: 'Vui lòng kiểm tra email để nhập mã OTP xác thực' };
}

export async function verifyEmail({ email, otp }) {
  await verifyOtp(email, otp);

  const user = await db.user.update({
    where: { email },
    data: { emailVerified: true },
  });

  if (user.role === 'CUSTOMER') {
    const html = await renderWelcomeCustomerEmail({ name: user.fullName, webUrl: env.WEB_URL });
    await resend.emails.send({ from: env.RESEND_FROM_EMAIL, to: email, subject: 'Chào mừng đến Courtly!', html });
  } else if (user.role === 'OWNER') {
    const html = await renderWelcomeOwnerEmail({ name: user.fullName, ownerUrl: env.OWNER_URL });
    await resend.emails.send({ from: env.RESEND_FROM_EMAIL, to: email, subject: 'Chào mừng chủ sân!', html });
  }

  return createSession(user);
}

export async function resendOtp({ email }) {
  const cooldown = await redis.get(`otp_cooldown:${email}`);
  if (cooldown) {
    throw new AppError('Vui lòng chờ 60 giây trước khi yêu cầu OTP mới', 429, 'OTP_LOCKED');
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError('Email này chưa được đăng ký trong hệ thống', 400, 'NOT_FOUND');
  }

  const otp = await generateOtp(email);
  await sendOtpEmail(email, user.fullName, otp);

  return { message: 'OTP mới đã được gửi đến email' };
}

export async function login({ email, password }) {
  await checkLoginLockout(email);

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError('Mật khẩu/Tài khoản không hợp lệ', 401, 'UNAUTHORIZED');
  }

  if (user.status === 'LOCKED') {
    throw new AppError('Tài khoản đã bị khóa bởi quản trị viên', 403, 'ACCOUNT_LOCKED');
  }

  if (user.role === 'CUSTOMER' && !user.emailVerified && env.NODE_ENV === 'production') {
    throw new AppError('Vui lòng xác thực email trước khi đăng nhập. Kiểm tra hộp thư của bạn', 403, 'EMAIL_NOT_VERIFIED');
  }

  if (!user.passwordHash) {
    throw new AppError('Tài khoản này đăng ký bằng Google. Vui lòng đăng nhập bằng Google', 400, 'OAUTH_ONLY_ACCOUNT');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    await incrementLoginAttempts(email);
    throw new AppError('Mật khẩu/Tài khoản không hợp lệ', 401, 'UNAUTHORIZED');
  }

  await clearLoginAttempts(email);
  return createSession(user);
}

export async function googleOAuth({ id_token, access_token, role }) {
  let payload;
  try {
    if (id_token) {
      const ticket = await googleClient.verifyIdToken({
        idToken: id_token,
        audience: env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } else if (access_token) {
      const res = await fetch(
        'https://www.googleapis.com/oauth2/v3/userinfo',
        { headers: { Authorization: `Bearer ${access_token}` } },
      );
      if (!res.ok) throw new Error('Failed to fetch userinfo');
      payload = await res.json();
    } else {
      throw new Error('No token provided');
    }
  } catch {
    throw new AppError('Đăng nhập bằng OAuth thất bại. Vui lòng thử lại', 400, 'OAUTH_FAILED');
  }

  if (!payload.email_verified) {
    throw new AppError('Đăng nhập bằng OAuth thất bại. Vui lòng thử lại', 400, 'OAUTH_FAILED');
  }

  let user = await db.user.findFirst({
    where: { oauthProvider: 'google', oauthId: payload.sub },
  });

  if (user) {
    if (user.status === 'LOCKED') {
      throw new AppError('Tài khoản đã bị khóa bởi quản trị viên', 403, 'ACCOUNT_LOCKED');
    }
    return createSession(user);
  }

  const existingEmail = await db.user.findUnique({ where: { email: payload.email } });
  if (existingEmail) {
    throw new AppError('Email này đã đăng ký bằng phương thức khác', 409, 'DUPLICATE');
  }

  const status = role === 'OWNER' ? 'PENDING_VERIFICATION' : 'ACTIVE';

  user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: {
        email: payload.email,
        fullName: payload.name || payload.email.split('@')[0],
        role,
        status,
        oauthProvider: 'google',
        oauthId: payload.sub,
        emailVerified: true,
      },
    });

    if (role === 'CUSTOMER') {
      await tx.customerTierRecord.create({ data: { userId: u.id } });
    } else {
      await tx.ownerTierRecord.create({ data: { userId: u.id } });
    }

    return u;
  });

  return createSession(user);
}

export async function forgotPassword({ email }) {
  const cooldown = await redis.get(`otp_cooldown:${email}`);
  if (cooldown) {
    throw new AppError('Vui lòng chờ 60 giây trước khi yêu cầu OTP mới', 429, 'OTP_LOCKED');
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError('Email này chưa được đăng ký trong hệ thống', 404, 'NOT_FOUND');
  }

  const otp = await generateOtp(email);
  await sendOtpEmail(email, user.fullName, otp);

  return { message: 'Mã OTP đã được gửi đến email' };
}

export async function resetPassword({ email, otp, new_password }) {
  await verifyOtp(email, otp);

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    throw new AppError('Email này chưa được đăng ký trong hệ thống', 404, 'NOT_FOUND');
  }

  if (user.role === 'OWNER') {
    const result = ownerPasswordSchema.safeParse(new_password);
    if (!result.success) {
      throw new AppError(result.error.issues[0].message, 400, 'VALIDATION_ERROR');
    }
  }

  await checkPasswordHistory(user.id, new_password);

  const passwordHash = await bcrypt.hash(new_password, 12);
  await db.user.update({ where: { email }, data: { passwordHash } });
  await savePasswordHistory(user.id, passwordHash);
  await revokeAllUserSessions(user.id);

  return { message: 'Mật khẩu đã được đặt lại thành công. Vui lòng đăng nhập lại' };
}

export async function refreshSession(cookieToken) {
  if (!cookieToken) {
    throw new AppError('Token hết hạn hoặc không hợp lệ', 401, 'UNAUTHORIZED');
  }

  const [userId, tokenId, token] = cookieToken.split(':');
  if (!userId || !tokenId || !token) {
    throw new AppError('Token hết hạn hoặc không hợp lệ', 401, 'UNAUTHORIZED');
  }

  const key = `refresh_token:${userId}:${tokenId}`;
  const stored = await redis.get(key);
  if (!stored) {
    throw new AppError('Token hết hạn hoặc không hợp lệ', 401, 'UNAUTHORIZED');
  }

  const { token_hash, session_id, created_at } = JSON.parse(stored);

  const valid = await bcrypt.compare(token, token_hash);
  if (!valid) {
    await redis.del(key);
    throw new AppError('Token hết hạn hoặc không hợp lệ', 401, 'UNAUTHORIZED');
  }

  if (Date.now() - created_at > SESSION_MAX_AGE * 1000) {
    await redis.del(key);
    throw new AppError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại', 401, 'UNAUTHORIZED');
  }

  await redis.del(key);

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.status === 'LOCKED') {
    throw new AppError('Token hết hạn hoặc không hợp lệ', 401, 'UNAUTHORIZED');
  }

  const accessToken = generateAccessToken(user, session_id);
  const newRefreshToken = await generateRefreshToken(userId, session_id, created_at);

  return { access_token: accessToken, refresh_token: newRefreshToken, user: formatUser(user) };
}

export async function logout(cookieToken) {
  if (cookieToken) {
    const [userId, tokenId] = cookieToken.split(':');
    if (userId && tokenId) {
      await redis.del(`refresh_token:${userId}:${tokenId}`);
    }
  }
}

export { COOKIE_OPTIONS };
