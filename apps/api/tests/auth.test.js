import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis } from '../src/lib/redis.js';
import { connectRedis } from '../src/lib/redis.js';

const app = createApp();

const CUSTOMER = {
  full_name: 'Nguyễn Văn Test',
  email: 'testauth@example.com',
  phone: '0901234567',
  password: 'TestPass123',
  confirm_password: 'TestPass123',
  role: 'CUSTOMER',
  agree_terms: true,
};

const OWNER = {
  full_name: 'Chủ Sân Test',
  email: 'testowner@example.com',
  phone: '0912345678',
  password: 'Owner@Pass1',
  confirm_password: 'Owner@Pass1',
  role: 'OWNER',
  agree_terms: true,
};

beforeAll(async () => {
  await connectRedis();
});

afterAll(async () => {
  await db.passwordHistory.deleteMany({
    where: { user: { email: { in: [CUSTOMER.email, OWNER.email] } } },
  });
  await db.customerTierRecord.deleteMany({
    where: { user: { email: CUSTOMER.email } },
  });
  await db.ownerTierRecord.deleteMany({
    where: { user: { email: OWNER.email } },
  });
  await db.user.deleteMany({
    where: { email: { in: [CUSTOMER.email, OWNER.email] } },
  });
  await redis.quit();
  await db.$disconnect();
});

beforeEach(async () => {
  const keys = [];
  for await (const key of redis.scanIterator({ MATCH: 'otp:*', COUNT: 100 })) {
    keys.push(key);
  }
  for await (const key of redis.scanIterator({ MATCH: 'otp_*', COUNT: 100 })) {
    keys.push(key);
  }
  for await (const key of redis.scanIterator({ MATCH: 'login_*', COUNT: 100 })) {
    keys.push(key);
  }
  if (keys.length > 0) await redis.del(keys);
});

// ─── Register ───────────────────────────────────────────

describe('POST /api/v1/auth/register', () => {
  it('rejects empty body with validation errors', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  it('rejects mismatched passwords', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...CUSTOMER, confirm_password: 'Different123' });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'confirm_password' }),
      ]),
    );
  });

  it('rejects weak password for OWNER role', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...OWNER, password: 'weakpass1', confirm_password: 'weakpass1' });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ field: 'password' }),
      ]),
    );
  });

  it('registers a customer successfully', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(CUSTOMER);

    expect(res.status).toBe(201);
    expect(res.body.data.message).toContain('OTP');

    const user = await db.user.findUnique({ where: { email: CUSTOMER.email } });
    expect(user).not.toBeNull();
    expect(user.role).toBe('CUSTOMER');
    expect(user.status).toBe('ACTIVE');
    expect(user.emailVerified).toBe(false);

    const otp = await redis.get(`otp:${CUSTOMER.email}`);
    expect(otp).toMatch(/^\d{6}$/);
  });

  it('registers an owner with PENDING_VERIFICATION status', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(OWNER);

    expect(res.status).toBe(201);

    const user = await db.user.findUnique({ where: { email: OWNER.email } });
    expect(user.role).toBe('OWNER');
    expect(user.status).toBe('PENDING_VERIFICATION');
  });

  it('rejects duplicate email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send(CUSTOMER);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });
});

// ─── Verify Email ───────────────────────────────────────

describe('POST /api/v1/auth/verify-email', () => {
  it('rejects expired/missing OTP', async () => {
    await redis.del(`otp:${CUSTOMER.email}`);

    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, otp: '000000' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OTP_EXPIRED');
  });

  it('rejects wrong OTP', async () => {
    await redis.set(`otp:${CUSTOMER.email}`, '123456', { EX: 300 });

    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, otp: '999999' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OTP_INVALID');
  });

  it('verifies email and returns session', async () => {
    await redis.set(`otp:${CUSTOMER.email}`, '123456', { EX: 300 });

    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, otp: '123456' });

    expect(res.status).toBe(200);
    expect(res.body.data.access_token).toBeDefined();
    expect(res.body.data.user.email).toBe(CUSTOMER.email);
    expect(res.headers['set-cookie']).toBeDefined();

    const user = await db.user.findUnique({ where: { email: CUSTOMER.email } });
    expect(user.emailVerified).toBe(true);
  });

  it('locks after 3 wrong attempts', async () => {
    await redis.set(`otp:${CUSTOMER.email}`, '123456', { EX: 300 });

    for (let i = 0; i < 3; i++) {
      await request(app)
        .post('/api/v1/auth/verify-email')
        .set('X-Courtly-Client', 'web')
        .send({ email: CUSTOMER.email, otp: '999999' });
    }

    const res = await request(app)
      .post('/api/v1/auth/verify-email')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, otp: '123456' });

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('OTP_LOCKED');
  });
});

// ─── Resend OTP ─────────────────────────────────────────

describe('POST /api/v1/auth/resend-otp', () => {
  it('sends new OTP', async () => {
    const res = await request(app)
      .post('/api/v1/auth/resend-otp')
      .send({ email: CUSTOMER.email });

    expect(res.status).toBe(200);
    expect(res.body.data.message).toContain('OTP');

    const otp = await redis.get(`otp:${CUSTOMER.email}`);
    expect(otp).toMatch(/^\d{6}$/);
  });

  it('rejects unknown email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/resend-otp')
      .send({ email: 'nobody@example.com' });

    expect(res.status).toBe(400);
  });
});

// ─── Login ──────────────────────────────────────────────

describe('POST /api/v1/auth/login', () => {
  it('rejects non-existent user', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: 'nobody@example.com', password: 'whatever' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects wrong password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, password: 'WrongPassword1' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('logs in verified customer', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, password: CUSTOMER.password });

    expect(res.status).toBe(200);
    expect(res.body.data.access_token).toBeDefined();
    expect(res.body.data.user.role).toBe('CUSTOMER');
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('allows PENDING_VERIFICATION owner to login', async () => {
    await redis.set(`otp:${OWNER.email}`, '111111', { EX: 300 });
    await request(app)
      .post('/api/v1/auth/verify-email')
      .set('X-Courtly-Client', 'owner')
      .send({ email: OWNER.email, otp: '111111' });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'owner')
      .send({ email: OWNER.email, password: OWNER.password });

    expect(res.status).toBe(200);
    expect(res.body.data.user.status).toBe('PENDING_VERIFICATION');
  });

  it('rejects unverified customer email', async () => {
    await db.user.update({
      where: { email: CUSTOMER.email },
      data: { emailVerified: false },
    });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, password: CUSTOMER.password });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    await db.user.update({
      where: { email: CUSTOMER.email },
      data: { emailVerified: true },
    });
  });

  it('locks after 5 failed attempts', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/v1/auth/login')
        .set('X-Courtly-Client', 'web')
        .send({ email: CUSTOMER.email, password: 'Wrong12345' });
    }

    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, password: CUSTOMER.password });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED_15M');
  });
});

// ─── Refresh ────────────────────────────────────────────

describe('POST /api/v1/auth/refresh', () => {
  it('refreshes with valid cookie', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, password: CUSTOMER.password });

    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers['set-cookie'] || [];

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Courtly-Client', 'web')
      .set('Cookie', cookies);

    expect(res.status).toBe(200);
    expect(res.body.data.access_token).toBeDefined();
    expect(res.body.data.user.email).toBe(CUSTOMER.email);
  });

  it('rejects without cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Courtly-Client', 'web');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects without X-Courtly-Client', async () => {
    const res = await request(app).post('/api/v1/auth/refresh');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_AUTH_CLIENT');
  });
});

// ─── Logout ─────────────────────────────────────────────

describe('POST /api/v1/auth/logout', () => {
  it('logs out and invalidates refresh token', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, password: CUSTOMER.password });

    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.access_token;
    const cookies = loginRes.headers['set-cookie'] || [];

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .set('Cookie', cookies);

    expect(logoutRes.status).toBe(204);

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Courtly-Client', 'web')
      .set('Cookie', cookies);

    expect(refreshRes.status).toBe(401);
  });
});

// ─── Forgot + Reset Password ────────────────────────────

describe('Password reset flow', () => {
  it('sends OTP for forgot password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: CUSTOMER.email });

    expect(res.status).toBe(200);
    expect(res.body.data.message).toContain('OTP');
  });

  it('rejects unknown email for forgot password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' });

    expect(res.status).toBe(404);
  });

  it('resets password and logs in with new one', async () => {
    await redis.set(`otp:${CUSTOMER.email}`, '654321', { EX: 300 });

    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: CUSTOMER.email,
        otp: '654321',
        new_password: 'NewPass789',
        confirm_password: 'NewPass789',
      });

    expect(resetRes.status).toBe(200);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER.email, password: 'NewPass789' });

    expect(loginRes.status).toBe(200);

    CUSTOMER.password = 'NewPass789';
  });

  it('rejects reuse of old password', async () => {
    await redis.set(`otp:${CUSTOMER.email}`, '111111', { EX: 300 });

    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({
        email: CUSTOMER.email,
        otp: '111111',
        new_password: 'TestPass123',
        confirm_password: 'TestPass123',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PASSWORD_REUSED');
  });
});
