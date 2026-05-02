import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const OWNER_EMAIL = 'ownerfeatures@example.com';
const CUSTOMER_EMAIL = 'ownerfeatures_cust@example.com';
let ownerToken;
let ownerId;
let customerToken;
let branchId;

beforeAll(async () => {
  await connectRedis();

  const passwordHash = await bcrypt.hash('Owner@Pass1', 12);

  // Create owner with ACTIVE status (approved)
  const owner = await db.user.create({
    data: {
      fullName: 'Owner Features Test',
      email: OWNER_EMAIL,
      passwordHash,
      phone: '0901234567',
      role: 'OWNER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  ownerId = owner.id;

  // Create owner tier record (STARTER by default)
  await db.ownerTierRecord.create({
    data: { userId: ownerId },
  });

  // Create a branch for this owner
  const branch = await db.branch.create({
    data: {
      ownerId,
      name: 'Sân Test Owner Features',
      address: '123 Test Street',
      city: 'TP HCM',
      district: 'Quận 1',
      openingHour: new Date('2000-01-01T06:00:00Z'),
      closingHour: new Date('2000-01-01T22:00:00Z'),
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      defaultPrice: 100000,
      contactName: 'Owner Test',
      contactPhone: '0901234567',
      contactEmail: OWNER_EMAIL,
      status: 'ACTIVE',
    },
  });
  branchId = branch.id;

  // Login owner
  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'owner')
    .send({ email: OWNER_EMAIL, password: 'Owner@Pass1' });
  ownerToken = loginRes.body.data.access_token;

  // Create customer for auth tests
  const custHash = await bcrypt.hash('CustPass123', 12);
  const cust = await db.user.create({
    data: {
      fullName: 'Customer Helper',
      email: CUSTOMER_EMAIL,
      passwordHash: custHash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  await db.customerTierRecord.create({ data: { userId: cust.id } });

  const custLogin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'web')
    .send({ email: CUSTOMER_EMAIL, password: 'CustPass123' });
  customerToken = custLogin.body.data.access_token;
});

afterAll(async () => {
  await db.voucher.deleteMany({ where: { createdBy: ownerId } });
  await db.branchBranding.deleteMany({ where: { branchId } });
  await db.ownerWalletTransaction.deleteMany({ where: { ownerId } });
  await db.notification.deleteMany({ where: { userId: ownerId } });
  await db.bankAccount.deleteMany({ where: { ownerId } });
  await db.branch.deleteMany({ where: { ownerId } });
  await db.ownerTierRecord.deleteMany({ where: { userId: ownerId } });
  await db.passwordHistory.deleteMany({ where: { userId: ownerId } });
  await db.customerTierRecord.deleteMany({ where: { user: { email: CUSTOMER_EMAIL } } });
  await db.user.deleteMany({ where: { email: { in: [OWNER_EMAIL, CUSTOMER_EMAIL] } } });
  await redis.quit();
  await db.$disconnect();
});

// ─── Bank Account ───────────────────────────────────────

describe('Owner Bank Account', () => {
  it('returns 404 when no bank account exists', async () => {
    const res = await request(app)
      .get('/api/v1/owner/finance/bank-account')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
  });

  it('creates bank account', async () => {
    const res = await request(app)
      .post('/api/v1/owner/finance/bank-account')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        bank_name: 'Vietcombank',
        account_number: '1234567890',
        account_holder: 'NGUYEN VAN TEST',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.bank_name).toBe('Vietcombank');
    expect(res.body.data.status).toBe('PENDING');
  });

  it('rejects duplicate while PENDING exists', async () => {
    const res = await request(app)
      .post('/api/v1/owner/finance/bank-account')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        bank_name: 'MB Bank',
        account_number: '9876543210',
        account_holder: 'NGUYEN VAN TEST',
      });

    expect(res.status).toBe(409);
  });

  it('gets bank account', async () => {
    const res = await request(app)
      .get('/api/v1/owner/finance/bank-account')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.bank_name).toBe('Vietcombank');
  });

  it('rejects customer role', async () => {
    const res = await request(app)
      .get('/api/v1/owner/finance/bank-account')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
  });

  it('rejects invalid account_number', async () => {
    // First, remove existing so we can test validation
    await db.bankAccount.deleteMany({ where: { ownerId } });

    const res = await request(app)
      .post('/api/v1/owner/finance/bank-account')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        bank_name: 'Vietcombank',
        account_number: 'abc',
        account_holder: 'NGUYEN VAN TEST',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── Tier Info ──────────────────────────────────────────

describe('Owner Tier', () => {
  it('returns tier info for owner', async () => {
    const res = await request(app)
      .get('/api/v1/owner/tier')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.current_tier).toBeDefined();
    expect(res.body.data.tier_roadmap).toHaveLength(4);
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .get('/api/v1/owner/tier');

    expect(res.status).toBe(401);
  });

  it('rejects customer role', async () => {
    const res = await request(app)
      .get('/api/v1/owner/tier')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
  });
});

// ─── Branding (Elite only) ─────────────────────────────

describe('Owner Branding', () => {
  it('rejects non-ELITE owner', async () => {
    const res = await request(app)
      .get('/api/v1/owner/branding')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('TIER_REQUIRED');
  });

  it('allows ELITE owner to get branding', async () => {
    // Upgrade tier to ELITE
    await db.ownerTierRecord.update({
      where: { userId: ownerId },
      data: { tier: 'ELITE', subscriptionPlan: 'ELITE' },
    });

    const res = await request(app)
      .get('/api/v1/owner/branding')
      .set('Authorization', `Bearer ${ownerToken}`);

    // Either 200 (branding exists) or 404 (no branding yet) — both are valid
    expect([200, 404]).toContain(res.status);
  });

  it('allows ELITE owner to update branding', async () => {
    const res = await request(app)
      .patch('/api/v1/owner/branding')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        display_name: 'Sân Test Brand',
        tagline: 'Chất lượng hàng đầu',
        brand_color: '#2563EB',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.display_name).toBe('Sân Test Brand');
  });
});

// ─── Promotions (Premium+ only) ────────────────────────

describe('Owner Promotions', () => {
  it('rejects STARTER tier', async () => {
    // Downgrade back to STARTER
    await db.ownerTierRecord.update({
      where: { userId: ownerId },
      data: { tier: 'STARTER', subscriptionPlan: 'STARTER' },
    });

    const res = await request(app)
      .get('/api/v1/owner/promotions')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('TIER_REQUIRED');
  });

  it('allows PREMIUM to list promotions', async () => {
    await db.ownerTierRecord.update({
      where: { userId: ownerId },
      data: { tier: 'PREMIUM', subscriptionPlan: 'PREMIUM' },
    });

    const res = await request(app)
      .get('/api/v1/owner/promotions')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.promotions).toBeDefined();
  });

  it('creates a promotion', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const res = await request(app)
      .post('/api/v1/owner/promotions')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        code: 'TEST20',
        name: 'Test Promo',
        type: 'PERCENT',
        value: 20,
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: nextMonth.toISOString().split('T')[0],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.code).toBe('TEST20');
  });

  it('rejects duplicate promo code', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const res = await request(app)
      .post('/api/v1/owner/promotions')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        code: 'TEST20',
        name: 'Duplicate',
        type: 'FIXED',
        value: 10000,
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: nextMonth.toISOString().split('T')[0],
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE');
  });

  it('creates auto-generated promo code', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    const res = await request(app)
      .post('/api/v1/owner/promotions')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        code: 'AUTO',
        name: 'Auto Code Promo',
        type: 'FIXED',
        value: 50000,
        start_date: tomorrow.toISOString().split('T')[0],
        end_date: nextMonth.toISOString().split('T')[0],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.code).not.toBe('AUTO');
    expect(res.body.data.code.length).toBe(8);
  });
});

// ─── Finance ────────────────────────────────────────────

describe('Owner Finance', () => {
  it('returns fee plans', async () => {
    const res = await request(app)
      .get('/api/v1/owner/finance/fees')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.current_plan).toBeDefined();
    expect(res.body.data.plans).toHaveLength(4);
  });

  it('calculates fees', async () => {
    const res = await request(app)
      .post('/api/v1/owner/finance/fees/calculate')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ estimated_revenue: 20000000, plan: 'PREMIUM' });

    expect(res.status).toBe(200);
    expect(res.body.data.estimated_revenue).toBe(20000000);
    expect(res.body.data.monthly_fee).toBe(999000);
    expect(res.body.data.platform_fee).toBe(800000); // 4%
    expect(res.body.data.payment_fee).toBe(300000); // 1.5%
    expect(res.body.data.net_revenue).toBe(17901000);
  });

  it('rejects invalid plan', async () => {
    const res = await request(app)
      .post('/api/v1/owner/finance/fees/calculate')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ estimated_revenue: 1000000, plan: 'INVALID' });

    expect(res.status).toBe(400);
  });

  it('upgrades plan with wallet balance', async () => {
    await db.ownerTierRecord.update({
      where: { userId: ownerId },
      data: { tier: 'STARTER', subscriptionPlan: 'STARTER' },
    });

    await db.ownerWalletTransaction.create({
      data: {
        ownerId,
        type: 'BOOKING_EARNING',
        amount: 1500000,
        note: 'Seed wallet balance',
      },
    });

    const res = await request(app)
      .post('/api/v1/owner/finance/fees/upgrade/wallet')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ plan: 'PREMIUM' });

    expect(res.status).toBe(200);
    expect(res.body.data.plan).toBe('PREMIUM');

    const tierRecord = await db.ownerTierRecord.findUnique({
      where: { userId: ownerId },
    });
    expect(tierRecord?.subscriptionPlan).toBe('PREMIUM');
  });

  it('returns finance report', async () => {
    const res = await request(app)
      .get('/api/v1/owner/finance/report')
      .set('Authorization', `Bearer ${ownerToken}`)
      .query({ from: '2026-01-01', to: '2026-12-31' });

    expect(res.status).toBe(200);
    expect(res.body.data.summary).toBeDefined();
    expect(res.body.data.summary.total_revenue).toBeDefined();
  });

  it('rejects customer role for finance', async () => {
    const res = await request(app)
      .get('/api/v1/owner/finance/fees')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
  });
});
