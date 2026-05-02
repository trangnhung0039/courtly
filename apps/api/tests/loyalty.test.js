import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const TEST_EMAIL = 'loyaltytest@example.com';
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
      fullName: 'Loyalty Test',
      phone: '0901234999',
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  userId = user.id;

  await db.customerTierRecord.create({
    data: {
      userId: user.id,
      totalPoints: 1200,
      activePoints: 800,
      tier: 'SILVER',
      reputationScore: 85,
      totalCompleted: 12,
      totalReviews: 5,
    },
  });
  await db.passwordHistory.create({ data: { userId: user.id, passwordHash } });

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'web')
    .send({ email: TEST_EMAIL, password: TEST_PASSWORD });

  accessToken = loginRes.body.data.access_token;
});

afterAll(async () => {
  await db.loyaltyPointsLog.deleteMany({ where: { userId } });
  await db.passwordHistory.deleteMany({ where: { userId } });
  await db.customerTierRecord.deleteMany({ where: { userId } });
  await db.user.deleteMany({ where: { email: TEST_EMAIL } });
  await redis.quit();
  await db.$disconnect();
});

beforeEach(async () => {
  await db.loyaltyPointsLog.deleteMany({ where: { userId } });
  const keys = [];
  for await (const key of redis.scanIterator({ MATCH: `refresh_token:${userId}:*`, COUNT: 100 })) {
    keys.push(key);
  }
  if (keys.length > 0) await redis.del(keys);
});

describe('GET /api/v1/loyalty/me/points', () => {
  it('returns summary and paginated history with description and meta.totalPages', async () => {
    await db.loyaltyPointsLog.createMany({
      data: [
        {
          userId,
          points: 15,
          source: 'BOOKING',
          note: 'Hoàn thành booking - Sân test',
        },
        {
          userId,
          points: -10,
          source: 'REDEEM',
          note: 'Sử dụng điểm',
        },
      ],
    });

    const res = await request(app)
      .get('/api/v1/loyalty/me/points?page=1&limit=20')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tier).toBe('SILVER');
    expect(res.body.data.active_points).toBe(800);
    expect(res.body.data.total_points).toBe(1200);
    expect(res.body.data.history).toHaveLength(2);
    expect(res.body.data.history[0]).toMatchObject({
      points: expect.any(Number),
      source: expect.any(String),
      description: expect.any(String),
      created_at: expect.any(String),
    });
    expect(res.body.meta).toMatchObject({
      page: 1,
      limit: 20,
      total: 2,
      totalPages: 1,
    });
  });

  it('rejects without auth', async () => {
    const res = await request(app).get('/api/v1/loyalty/me/points');
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/loyalty/history', () => {
  it('returns meta.totalPages not total_pages', async () => {
    await db.loyaltyPointsLog.create({
      data: { userId, points: 5, source: 'REVIEW', note: 'Review' },
    });

    const res = await request(app)
      .get('/api/v1/loyalty/history')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.meta.totalPages).toBeDefined();
    expect(res.body.meta.total_pages).toBeUndefined();
  });
});

describe('GET /api/v1/loyalty/me/reputation', () => {
  it('returns badges as objects with key name description', async () => {
    const res = await request(app)
      .get('/api/v1/loyalty/me/reputation')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.reputation_score).toBe(85);
    expect(res.body.data.total_completed).toBe(12);
    expect(Array.isArray(res.body.data.badges)).toBe(true);
    const trusted = res.body.data.badges.find((b) => b.key === 'trusted');
    expect(trusted).toMatchObject({
      key: 'trusted',
      name: 'Đáng Tin Cậy',
      description: expect.any(String),
    });
  });
});
