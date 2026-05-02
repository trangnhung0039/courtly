import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const ADMIN_EMAIL = 'adminfeat@example.com';
const OWNER_EMAIL = 'adminfeat_owner@example.com';
const CUST_EMAIL = 'adminfeat_cust@example.com';
let adminToken;
let ownerToken;
let custToken;
let adminId;
let ownerId;
let custId;
let branchId;
let courtId;

beforeAll(async () => {
  await connectRedis();
  const hash = await bcrypt.hash('Admin123!@#', 12);

  // Admin
  const admin = await db.user.create({
    data: { fullName: 'Admin Test', email: ADMIN_EMAIL, passwordHash: hash, role: 'ADMIN', status: 'ACTIVE', emailVerified: true },
  });
  adminId = admin.id;

  const adminLogin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'admin')
    .send({ email: ADMIN_EMAIL, password: 'Admin123!@#' });
  adminToken = adminLogin.body.data.access_token;

  // Owner
  const ownerHash = await bcrypt.hash('Owner@Pass1', 12);
  const owner = await db.user.create({
    data: { fullName: 'Owner Feat', email: OWNER_EMAIL, passwordHash: ownerHash, phone: '0901234567', role: 'OWNER', status: 'ACTIVE', emailVerified: true },
  });
  ownerId = owner.id;
  await db.ownerTierRecord.create({ data: { userId: ownerId } });

  const branch = await db.branch.create({
    data: {
      ownerId, name: 'Admin Test Branch', address: '123 Test', city: 'TP HCM', district: 'Q1',
      openingHour: new Date('2000-01-01T06:00:00Z'), closingHour: new Date('2000-01-01T22:00:00Z'),
      operatingDays: [1, 2, 3, 4, 5, 6, 7], defaultPrice: 100000,
      contactName: 'Owner', contactPhone: '0901234567', contactEmail: OWNER_EMAIL, status: 'ACTIVE',
    },
  });
  branchId = branch.id;

  const court = await db.court.create({
    data: { branchId, name: 'Sân 1', courtType: 'Đôi', surfaceType: 'PVC' },
  });
  courtId = court.id;

  const ownerLogin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'owner')
    .send({ email: OWNER_EMAIL, password: 'Owner@Pass1' });
  ownerToken = ownerLogin.body.data.access_token;

  // Customer
  const custHash = await bcrypt.hash('CustPass123', 12);
  const cust = await db.user.create({
    data: { fullName: 'Cust Feat', email: CUST_EMAIL, passwordHash: custHash, role: 'CUSTOMER', status: 'ACTIVE', emailVerified: true },
  });
  custId = cust.id;
  await db.customerTierRecord.create({ data: { userId: custId } });

  const custLogin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'web')
    .send({ email: CUST_EMAIL, password: 'CustPass123' });
  custToken = custLogin.body.data.access_token;
});

afterAll(async () => {
  await db.loyaltyPointsLog.deleteMany({ where: { userId: custId } });
  await db.court.deleteMany({ where: { branchId } });
  await db.branch.deleteMany({ where: { ownerId } });
  await db.ownerTierRecord.deleteMany({ where: { userId: ownerId } });
  await db.customerTierRecord.deleteMany({ where: { userId: custId } });
  await db.systemConfig.deleteMany({ where: { key: { in: ['loyalty_rules', 'customer_tier_thresholds', 'owner_tier_thresholds', 'birthday_config', 'base_fees', 'volume_discount_tiers'] } } });
  await db.voucher.deleteMany({ where: { createdBy: adminId } });
  await db.passwordHistory.deleteMany({ where: { userId: { in: [adminId, ownerId, custId] } } });
  await db.user.deleteMany({ where: { email: { in: [ADMIN_EMAIL, OWNER_EMAIL, CUST_EMAIL] } } });
  await redis.quit();
  await db.$disconnect();
});

// ─── Revenue ────────────────────────────────────────────

describe('GET /api/v1/admin/revenue', () => {
  it('returns revenue report', async () => {
    const res = await request(app)
      .get('/api/v1/admin/revenue')
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ from: '2026-01-01', to: '2026-12-31' });

    expect(res.status).toBe(200);
    expect(res.body.data.total_revenue).toBeDefined();
  });

  it('rejects non-admin', async () => {
    const res = await request(app)
      .get('/api/v1/admin/revenue')
      .set('Authorization', `Bearer ${ownerToken}`)
      .query({ from: '2026-01-01', to: '2026-12-31' });

    expect(res.status).toBe(403);
  });
});

// ─── Config ─────────────────────────────────────────────

describe('Admin Config', () => {
  it('returns loyalty config', async () => {
    const res = await request(app)
      .get('/api/v1/admin/config/loyalty')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  it('returns fee config', async () => {
    const res = await request(app)
      .get('/api/v1/admin/config/fees')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  it('rejects non-admin for config', async () => {
    const res = await request(app)
      .get('/api/v1/admin/config/loyalty')
      .set('Authorization', `Bearer ${custToken}`);

    expect(res.status).toBe(403);
  });
});

// ─── Vouchers ───────────────────────────────────────────

describe('Admin Vouchers', () => {
  it('creates system voucher', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const res = await request(app)
      .post('/api/v1/admin/vouchers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'SYSTEST',
        name: 'System Test Voucher',
        type: 'PERCENT',
        value: 15,
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: nextMonth.toISOString().split('T')[0],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.code).toBe('SYSTEST');
  });

  it('lists system vouchers', async () => {
    const res = await request(app)
      .get('/api/v1/admin/vouchers')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('rejects duplicate code', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const res = await request(app)
      .post('/api/v1/admin/vouchers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: 'SYSTEST',
        name: 'Dup',
        type: 'FIXED',
        value: 10000,
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: nextMonth.toISOString().split('T')[0],
      });

    expect(res.status).toBe(409);
  });
});

// ─── Rankings ───────────────────────────────────────────

describe('Admin Rankings', () => {
  it('lists customer rankings', async () => {
    const res = await request(app)
      .get('/api/v1/admin/rankings/customers')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.meta.stats).toBeDefined();
    expect(res.body.data).toBeDefined();
  });

  it('adjusts customer points', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/rankings/customers/${custId}/adjust`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ points: 100, note: 'Test adjustment' });

    expect(res.status).toBe(200);

    // Verify points updated
    const tier = await db.customerTierRecord.findUnique({ where: { userId: custId } });
    expect(tier.activePoints).toBe(100);
  });

  it('lists owner rankings', async () => {
    const res = await request(app)
      .get('/api/v1/admin/rankings/owners')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.meta.stats).toBeDefined();
  });
});

// ─── Court Lock ─────────────────────────────────────────

describe('Admin Court Lock', () => {
  it('locks a court', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/courts/${courtId}/lock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'lock', reason: 'Maintenance' });

    expect(res.status).toBe(200);

    const court = await db.court.findUnique({ where: { id: courtId } });
    expect(court.status).toBe('LOCKED');
  });

  it('unlocks a court', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/courts/${courtId}/lock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'unlock' });

    expect(res.status).toBe(200);

    const court = await db.court.findUnique({ where: { id: courtId } });
    expect(court.status).toBe('ACTIVE');
  });

  it('rejects lock without reason', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/courts/${courtId}/lock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'lock' });

    expect(res.status).toBe(400);
  });
});

// ─── Income Stats ───────────────────────────────────────

describe('GET /api/v1/admin/income-stats', () => {
  it('returns income stats', async () => {
    const res = await request(app)
      .get('/api/v1/admin/income-stats')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  it('rejects non-admin', async () => {
    const res = await request(app)
      .get('/api/v1/admin/income-stats')
      .set('Authorization', `Bearer ${custToken}`);

    expect(res.status).toBe(403);
  });
});
