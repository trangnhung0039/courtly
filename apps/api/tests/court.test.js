import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const OWNER_EMAIL = 'courttest-owner@example.com';
const CUSTOMER_EMAIL = 'courttest-customer@example.com';
const OTHER_OWNER_EMAIL = 'courttest-other@example.com';

let ownerToken;
let customerToken;
let otherOwnerToken;
let ownerId;
let customerId;
let otherOwnerId;
let branchId;
let courtId;

beforeAll(async () => {
  await connectRedis();

  const passwordHash = await bcrypt.hash('TestPass123', 12);

  const owner = await db.user.create({
    data: {
      fullName: 'Court Test Owner',
      email: OWNER_EMAIL,
      phone: '0902111001',
      passwordHash,
      role: 'OWNER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  ownerId = owner.id;

  const customer = await db.user.create({
    data: {
      fullName: 'Court Test Customer',
      email: CUSTOMER_EMAIL,
      phone: '0902111002',
      passwordHash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  customerId = customer.id;

  const otherOwner = await db.user.create({
    data: {
      fullName: 'Court Other Owner',
      email: OTHER_OWNER_EMAIL,
      phone: '0902111003',
      passwordHash,
      role: 'OWNER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  otherOwnerId = otherOwner.id;

  const ownerLogin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'owner')
    .send({ email: OWNER_EMAIL, password: 'TestPass123' });
  ownerToken = ownerLogin.body.data.access_token;

  const customerLogin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'web')
    .send({ email: CUSTOMER_EMAIL, password: 'TestPass123' });
  customerToken = customerLogin.body.data.access_token;

  const otherLogin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'owner')
    .send({ email: OTHER_OWNER_EMAIL, password: 'TestPass123' });
  otherOwnerToken = otherLogin.body.data.access_token;

  // Create a branch with operating hours for schedule tests
  const branch = await db.branch.create({
    data: {
      ownerId,
      name: 'Court Test Branch',
      address: '789 Court Street',
      city: 'Hồ Chí Minh',
      district: 'Quận 3',
      defaultPrice: 100000,
      peakPrice: 150000,
      offPeakPrice: 80000,
      openingHour: new Date('1970-01-01T06:00:00.000Z'),
      closingHour: new Date('1970-01-01T22:00:00.000Z'),
      slotDuration: 60,
      peakHours: [{ start: '17:00', end: '20:00' }],
      hasBreak: false,
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      contactName: 'Test Contact',
      contactPhone: '0909999999',
      contactEmail: 'court@test.vn',
      status: 'ACTIVE',
      wizardStep: 4,
    },
  });
  branchId = branch.id;
});

afterAll(async () => {
  await db.maintenanceSlot.deleteMany({
    where: { court: { branchId } },
  });
  await db.court.deleteMany({
    where: { branchId },
  });
  await db.branch.deleteMany({
    where: { ownerId: { in: [ownerId, otherOwnerId] } },
  });
  await db.passwordHistory.deleteMany({
    where: { userId: { in: [ownerId, customerId, otherOwnerId] } },
  });
  await db.ownerTierRecord.deleteMany({
    where: { userId: { in: [ownerId, otherOwnerId] } },
  });
  await db.customerTierRecord.deleteMany({
    where: { userId: customerId },
  });
  await db.user.deleteMany({
    where: { email: { in: [OWNER_EMAIL, CUSTOMER_EMAIL, OTHER_OWNER_EMAIL] } },
  });
  await redis.quit();
  await db.$disconnect();
});

// ─── POST /api/v1/branches/:branchId/courts ─────────────

describe('POST /api/v1/branches/:branchId/courts', () => {
  it('creates a court for the branch', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Sân 1',
        court_type: 'double',
        surface_type: 'pvc',
        has_lighting: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.name).toBe('Sân 1');
    expect(res.body.data.court_type).toBe('double');
    expect(res.body.data.surface_type).toBe('pvc');
    expect(res.body.data.has_lighting).toBe(true);
    expect(res.body.data.status).toBe('ACTIVE');

    courtId = res.body.data.id;

    // Verify totalCourts incremented
    const branch = await db.branch.findUnique({ where: { id: branchId } });
    expect(branch.totalCourts).toBe(1);
  });

  it('creates a second court', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Sân 2',
        court_type: 'single',
        surface_type: 'wood',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.has_lighting).toBe(false);
  });

  it('rejects without auth (401)', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .send({ name: 'No Auth', court_type: 'double', surface_type: 'pvc' });

    expect(res.status).toBe(401);
  });

  it('rejects customer role (403)', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Customer Court', court_type: 'double', surface_type: 'pvc' });

    expect(res.status).toBe(403);
  });

  it('rejects another owner (403)', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .set('Authorization', `Bearer ${otherOwnerToken}`)
      .send({ name: 'Stolen Court', court_type: 'double', surface_type: 'pvc' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects empty body (400)', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid court_type enum', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Bad Type', court_type: 'badminton_triple', surface_type: 'pvc' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid surface_type enum', async () => {
    const res = await request(app)
      .post(`/api/v1/branches/${branchId}/courts`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Bad Surface', court_type: 'double', surface_type: 'glass' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 404 for non-existent branch', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .post(`/api/v1/branches/${fakeId}/courts`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Ghost', court_type: 'double', surface_type: 'pvc' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

// ─── GET /api/v1/branches/:branchId/courts ───────────────

describe('GET /api/v1/branches/:branchId/courts', () => {
  it('lists all courts for the branch', async () => {
    const res = await request(app)
      .get(`/api/v1/branches/${branchId}/courts`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);

    const court = res.body.data.find((c) => c.id === courtId);
    expect(court).toBeDefined();
    expect(court.name).toBe('Sân 1');
    expect(court.branch_id).toBe(branchId);
  });

  it('returns empty array for branch with no courts', async () => {
    const empty = await db.branch.create({
      data: { ownerId, name: 'Empty Branch', status: 'ACTIVE', wizardStep: 1 },
    });

    const res = await request(app)
      .get(`/api/v1/branches/${empty.id}/courts`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);

    await db.branch.delete({ where: { id: empty.id } });
  });
});

// ─── PATCH /api/v1/branches/:branchId/courts/:id ────────

describe('PATCH /api/v1/branches/:branchId/courts/:id', () => {
  it('updates court when branchId is preserved (nested router + validate)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Sân 1 Updated' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Sân 1 Updated');
  });

  it('rejects without auth (401)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}`)
      .send({ name: 'No Auth' });

    expect(res.status).toBe(401);
  });
});

// ─── PATCH /api/v1/branches/:branchId/courts/:id/status ─

describe('PATCH /api/v1/branches/:branchId/courts/:id/status', () => {
  it('locks court when branchId is preserved', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'LOCKED', lock_reason: 'Bảo trì sàn' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('LOCKED');
    expect(res.body.data.lock_reason).toBe('Bảo trì sàn');

    await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'ACTIVE' });
  });

  it('rejects LOCKED without lock_reason (400)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'LOCKED' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid status value', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'MAINTENANCE' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── GET /api/v1/branches/:branchId/courts/:id/schedule ─

describe('GET /api/v1/branches/:branchId/courts/:id/schedule', () => {
  it('returns schedule with time slots', async () => {
    // Clear schedule cache
    const today = new Date().toISOString().slice(0, 10);
    await redis.del(`schedule:${courtId}:${today}`);

    const res = await request(app)
      .get(`/api/v1/branches/${branchId}/courts/${courtId}/schedule`);

    expect(res.status).toBe(200);
    expect(res.body.data.court_id).toBe(courtId);
    expect(res.body.data.opening_hour).toBe('06:00');
    expect(res.body.data.closing_hour).toBe('22:00');
    expect(res.body.data.slot_duration).toBe(60);
    expect(Array.isArray(res.body.data.slots)).toBe(true);
    expect(res.body.data.slots.length).toBe(16);

    for (const slot of res.body.data.slots) {
      expect(slot.start).toBeDefined();
      expect(slot.end).toBeDefined();
      expect(slot.status).toBeDefined();
    }
  });

  it('returns schedule for a specific date', async () => {
    const targetDate = '2026-04-15';
    await redis.del(`schedule:${courtId}:${targetDate}`);

    const res = await request(app)
      .get(`/api/v1/branches/${branchId}/courts/${courtId}/schedule`)
      .query({ date: targetDate });

    expect(res.status).toBe(200);
    expect(res.body.data.date).toBe(targetDate);
  });

  it('marks peak hour slots with peak price', async () => {
    const targetDate = '2026-04-15';
    await redis.del(`schedule:${courtId}:${targetDate}`);

    const res = await request(app)
      .get(`/api/v1/branches/${branchId}/courts/${courtId}/schedule`)
      .query({ date: targetDate });

    expect(res.status).toBe(200);

    // Peak hours: 17:00-20:00, peak_price = 150000
    const peakSlot = res.body.data.slots.find((s) => s.start === '17:00');
    expect(peakSlot).toBeDefined();
    expect(peakSlot.price).toBe(150000);

    // Off-peak slot, off_peak_price = 80000
    const offPeakSlot = res.body.data.slots.find((s) => s.start === '06:00');
    expect(offPeakSlot).toBeDefined();
    expect(offPeakSlot.price).toBe(80000);
  });

  it('returns 404 for non-existent court', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .get(`/api/v1/branches/${branchId}/courts/${fakeId}/schedule`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects invalid date format', async () => {
    const res = await request(app)
      .get(`/api/v1/branches/${branchId}/courts/${courtId}/schedule`)
      .query({ date: '15-04-2026' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── PATCH /api/v1/branches/:branchId/courts/:id/maintenance ─

describe('PATCH /api/v1/branches/:branchId/courts/:id/maintenance', () => {
  const futureDate = '2026-05-01';

  it('adds maintenance when branchId is preserved', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/maintenance`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        date: futureDate,
        start_time: '08:00',
        end_time: '09:00',
        action: 'add',
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      court_id: courtId,
      date: futureDate,
      action: 'add',
      start_time: '08:00',
    });

    await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/maintenance`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        date: futureDate,
        start_time: '08:00',
        end_time: '09:00',
        action: 'remove',
      });
  });

  it('rejects without auth (401)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/maintenance`)
      .send({
        date: futureDate,
        start_time: '10:00',
        end_time: '11:00',
        action: 'add',
      });

    expect(res.status).toBe(401);
  });

  it('rejects customer role (403)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/maintenance`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        date: futureDate,
        start_time: '10:00',
        end_time: '11:00',
        action: 'add',
      });

    expect(res.status).toBe(403);
  });

  it('rejects missing required fields (400)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/maintenance`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects start_time >= end_time (400)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${branchId}/courts/${courtId}/maintenance`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        date: futureDate,
        start_time: '10:00',
        end_time: '09:00',
        action: 'add',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
