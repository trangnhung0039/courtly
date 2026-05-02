import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';
import { env } from '../src/config/env.js';

const app = createApp();

const CUST_EMAIL = 'reporttest_cust@example.com';
const OWNER_EMAIL = 'reporttest_owner@example.com';
const ALL_EMAILS = [CUST_EMAIL, OWNER_EMAIL];

const state = {
  custToken: null,
  custId: null,
  ownerToken: null,
  ownerId: null,
  branchId: null,
};

function makeToken(userId, email, role) {
  return jwt.sign(
    { sub: userId, email, role, session_id: 'test' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '1h' },
  );
}

async function cleanupTestData() {
  const users = await db.user.findMany({
    where: { email: { in: ALL_EMAILS } },
    select: { id: true, role: true },
  });
  if (users.length === 0) return;

  const userIds = users.map((u) => u.id);
  const ownerIds = users
    .filter((u) => u.role === 'OWNER')
    .map((u) => u.id);

  const branches = await db.branch.findMany({
    where: { ownerId: { in: ownerIds } },
    select: { id: true },
  });
  const branchIds = branches.map((b) => b.id);

  if (branchIds.length > 0) {
    await db.report.deleteMany({
      where: { branchId: { in: branchIds } },
    });
    await db.court.deleteMany({
      where: { branchId: { in: branchIds } },
    });
    await db.branch.deleteMany({
      where: { id: { in: branchIds } },
    });
  }

  await db.notification.deleteMany({
    where: { userId: { in: userIds } },
  });
  await db.passwordHistory.deleteMany({
    where: { userId: { in: userIds } },
  });
  await db.customerTierRecord.deleteMany({
    where: { userId: { in: userIds } },
  });
  await db.ownerTierRecord.deleteMany({
    where: { userId: { in: userIds } },
  });
  await db.user.deleteMany({
    where: { id: { in: userIds } },
  });
}

beforeAll(async () => {
  await connectRedis();
  await cleanupTestData();

  const hash = await bcrypt.hash('TestPass123', 12);

  const customer = await db.user.create({
    data: {
      email: CUST_EMAIL,
      passwordHash: hash,
      fullName: 'Report Cust',
      phone: '0901111111',
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  state.custId = customer.id;
  state.custToken = makeToken(customer.id, CUST_EMAIL, 'CUSTOMER');

  await db.customerTierRecord.create({
    data: { userId: customer.id, tier: 'BRONZE' },
  });

  const owner = await db.user.create({
    data: {
      email: OWNER_EMAIL,
      passwordHash: hash,
      fullName: 'Report Owner',
      phone: '0903333333',
      role: 'OWNER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  state.ownerId = owner.id;
  state.ownerToken = makeToken(owner.id, OWNER_EMAIL, 'OWNER');

  await db.ownerTierRecord.create({
    data: { userId: owner.id, tier: 'STARTER' },
  });

  const branch = await db.branch.create({
    data: {
      ownerId: owner.id,
      name: 'Report Test Branch',
      status: 'ACTIVE',
      defaultPrice: 100000,
      openingHour: new Date('1970-01-01T06:00:00.000Z'),
      closingHour: new Date('1970-01-01T22:00:00.000Z'),
    },
  });
  state.branchId = branch.id;
});

afterAll(async () => {
  await cleanupTestData();
  await redis.quit();
  await db.$disconnect();
});

// ─── POST /api/v1/reports ─────────────────────────────────

describe('POST /api/v1/reports', () => {
  it('creates report successfully (201)', async () => {
    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        branch_id: state.branchId,
        reason: 'WRONG_INFO',
        description: 'Gia hien thi sai.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.status).toBe('PENDING');
  });

  it('rate limits at 3 reports per day (429)', async () => {
    // Already created 1 above, create 2 more
    await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        branch_id: state.branchId,
        reason: 'LOW_QUALITY',
      });

    await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        branch_id: state.branchId,
        reason: 'INAPPROPRIATE',
      });

    // 4th should fail
    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        branch_id: state.branchId,
        reason: 'OTHER',
        description: 'Them mot bao cao nua.',
      });

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('REPORT_LIMIT');
  });

  it('rejects invalid branch (404)', async () => {
    const fakeBranchId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        branch_id: fakeBranchId,
        reason: 'WRONG_INFO',
      });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('BRANCH_NOT_FOUND');
  });

  it('rejects without auth (401)', async () => {
    const res = await request(app)
      .post('/api/v1/reports')
      .send({
        branch_id: state.branchId,
        reason: 'WRONG_INFO',
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects OWNER role (403)', async () => {
    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${state.ownerToken}`)
      .send({
        branch_id: state.branchId,
        reason: 'WRONG_INFO',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects validation error — missing reason (400)', async () => {
    const res = await request(app)
      .post('/api/v1/reports')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        branch_id: state.branchId,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
