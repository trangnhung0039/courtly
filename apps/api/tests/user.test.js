import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const TEST_EMAIL = 'usertest@example.com';
const TEST_PASSWORD = 'TestPass123';
let accessToken;
let userId;

beforeAll(async () => {
  await connectRedis();

  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 12);
  const user = await db.user.create({
    data: {
      email: TEST_EMAIL,
      passwordHash,
      fullName: 'User Test',
      phone: '0901234567',
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  userId = user.id;

  await db.customerTierRecord.create({ data: { userId: user.id } });
  await db.passwordHistory.create({ data: { userId: user.id, passwordHash } });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'web')
    .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

  accessToken = loginRes.body.data.access_token;
});

afterAll(async () => {
  await db.passwordHistory.deleteMany({ where: { userId } });
  await db.customerTierRecord.deleteMany({ where: { userId } });
  await db.user.deleteMany({ where: { email: TEST_EMAIL } });
  await redis.quit();
  await db.$disconnect();
});

beforeEach(async () => {
  const keys = [];
  for await (const key of redis.scanIterator({ MATCH: `refresh_token:${userId}:*`, COUNT: 100 })) {
    keys.push(key);
  }
  if (keys.length > 0) await redis.del(keys);
});

// ─── GET /api/v1/users/me ──────────────────────────────

describe('GET /api/v1/users/me', () => {
  it('returns profile for authenticated user', async () => {
    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(userId);
    expect(res.body.data.email).toBe(TEST_EMAIL);
    expect(res.body.data.full_name).toBe('User Test');
    expect(res.body.data.role).toBe('CUSTOMER');
    expect(res.body.data.status).toBe('ACTIVE');
  });

  it('rejects without auth token', async () => {
    const res = await request(app)
      .get('/api/v1/users/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects with invalid token', async () => {
    const res = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', 'Bearer invalid-token');

    expect(res.status).toBe(401);
  });
});

// ─── PATCH /api/v1/users/me ─────────────────────────────

describe('PATCH /api/v1/users/me', () => {
  it('updates full_name', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ full_name: 'Tên Mới' });

    expect(res.status).toBe(200);
    expect(res.body.data.full_name).toBe('Tên Mới');
    expect(res.body.data.updated_at).toBeDefined();
  });

  it('updates phone', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ phone: '0912345678' });

    expect(res.status).toBe(200);
    expect(res.body.data.phone).toBe('0912345678');
  });

  it('updates date_of_birth', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ date_of_birth: '1995-03-15' });

    expect(res.status).toBe(200);
    expect(res.body.data.date_of_birth).toBe('1995-03-15');
  });

  it('rejects invalid phone format', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ phone: '12345' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects too short full_name', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ full_name: 'A' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .send({ full_name: 'No Auth' });

    expect(res.status).toBe(401);
  });
});

// ─── PATCH /api/v1/users/me/password ────────────────────

describe('PATCH /api/v1/users/me/password', () => {
  it('rejects wrong current password', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        current_password: 'WrongPass999',
        new_password: 'NewPass456',
        confirm_password: 'NewPass456',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('WRONG_PASSWORD');
  });

  it('rejects mismatched confirm_password', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        current_password: TEST_PASSWORD,
        new_password: 'NewPass456',
        confirm_password: 'Different789',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('changes password successfully', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        current_password: TEST_PASSWORD,
        new_password: 'ChangedPass789',
        confirm_password: 'ChangedPass789',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.message).toContain('thành công');

    // Verify can login with new password
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: TEST_EMAIL, password: 'ChangedPass789' });

    expect(loginRes.status).toBe(200);
    accessToken = loginRes.body.data.access_token;
  });

  it('rejects reuse of old password', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        current_password: 'ChangedPass789',
        new_password: TEST_PASSWORD,
        confirm_password: TEST_PASSWORD,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('PASSWORD_REUSED');
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me/password')
      .send({
        current_password: 'whatever',
        new_password: 'NewPass456',
        confirm_password: 'NewPass456',
      });

    expect(res.status).toBe(401);
  });
});

// ─── POST /api/v1/users/me/avatar ───────────────────────

describe('POST /api/v1/users/me/avatar', () => {
  it('rejects without file', async () => {
    const res = await request(app)
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE');
  });

  it('rejects non-image file', async () => {
    const res = await request(app)
      .post('/api/v1/users/me/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('avatar', Buffer.from('not an image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });

    expect(res.status).toBe(400);
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .post('/api/v1/users/me/avatar');

    expect(res.status).toBe(401);
  });
});
