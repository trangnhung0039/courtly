import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env.js';

const app = createApp();

const CUST_EMAIL = 'bookingtest_cust@example.com';
const OWNER_EMAIL = 'bookingtest_owner@example.com';
const CUST2_EMAIL = 'bookingtest_cust2@example.com';
const ALL_EMAILS = [CUST_EMAIL, OWNER_EMAIL, CUST2_EMAIL];

const state = {
  custToken: null,
  custId: null,
  ownerToken: null,
  ownerId: null,
  cust2Token: null,
  cust2Id: null,
  branchId: null,
  courtId: null,
  bookingId: null,
};

function makeToken(userId, email, role) {
  return jwt.sign(
    { sub: userId, email, role, session_id: 'test' },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '1h' },
  );
}

function futureDate(daysAhead = 7) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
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
    const bookingIds = (
      await db.booking.findMany({
        where: { branchId: { in: branchIds } },
        select: { id: true },
      })
    ).map((b) => b.id);

    if (bookingIds.length > 0) {
      await db.voucherUsage.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await db.payment.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await db.review.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await db.loyaltyPointsLog.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await db.bookingSession.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await db.eventBooking.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await db.longTermBooking.deleteMany({
        where: { bookingId: { in: bookingIds } },
      });
      await db.booking.deleteMany({
        where: { id: { in: bookingIds } },
      });
    }

    await db.court.deleteMany({
      where: { branchId: { in: branchIds } },
    });
    await db.branch.deleteMany({
      where: { id: { in: branchIds } },
    });
  }

  await db.voucherUsage.deleteMany({
    where: { userId: { in: userIds } },
  });
  await db.voucher.deleteMany({
    where: { createdBy: { in: userIds } },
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
  await db.notification.deleteMany({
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
      fullName: 'Booking Cust',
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

  const customer2 = await db.user.create({
    data: {
      email: CUST2_EMAIL,
      passwordHash: hash,
      fullName: 'Booking Cust 2',
      phone: '0902222222',
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  state.cust2Id = customer2.id;
  state.cust2Token = makeToken(customer2.id, CUST2_EMAIL, 'CUSTOMER');

  await db.customerTierRecord.create({
    data: { userId: customer2.id, tier: 'BRONZE' },
  });

  const owner = await db.user.create({
    data: {
      email: OWNER_EMAIL,
      passwordHash: hash,
      fullName: 'Booking Owner',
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
      name: 'Booking Test Branch',
      status: 'ACTIVE',
      defaultPrice: 100000,
      openingHour: new Date('1970-01-01T06:00:00.000Z'),
      closingHour: new Date('1970-01-01T22:00:00.000Z'),
    },
  });
  state.branchId = branch.id;

  const court = await db.court.create({
    data: {
      branchId: branch.id,
      name: 'Court A',
      courtType: 'STANDARD',
      surfaceType: 'PVC',
      status: 'ACTIVE',
    },
  });
  state.courtId = court.id;
});

afterAll(async () => {
  await cleanupTestData();

  const keys = [];
  for await (const key of redis.scanIterator({
    MATCH: 'booking_lock:*', COUNT: 100,
  })) {
    keys.push(key);
  }
  if (keys.length > 0) await redis.del(keys);

  await redis.quit();
  await db.$disconnect();
});

// ─── POST /api/v1/bookings (create) ─────────────────────

describe('POST /api/v1/bookings', () => {
  it('creates HOURLY booking successfully', async () => {
    const date = futureDate(7);
    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date,
        start_time: '08:00',
        end_time: '09:00',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.expires_at).toBeDefined();
    expect(res.body.data.booking_type).toBe('HOURLY');
    expect(res.body.data.total_amount).toBe(100000);

    state.bookingId = res.body.data.id;
  });

  it('prices bookings using configured peak_hours', async () => {
    await db.branch.update({
      where: { id: state.branchId },
      data: {
        defaultPrice: 100000,
        peakPrice: 180000,
        offPeakPrice: 90000,
        peakHours: [{ start: '18:00', end: '21:00' }],
      },
    });

    const offPeakRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date: futureDate(11),
        start_time: '09:00',
        end_time: '10:00',
      });

    expect(offPeakRes.status).toBe(201);
    expect(offPeakRes.body.data.total_amount).toBe(90000);

    const peakRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date: futureDate(12),
        start_time: '18:00',
        end_time: '19:00',
      });

    expect(peakRes.status).toBe(201);
    expect(peakRes.body.data.total_amount).toBe(180000);
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .post('/api/v1/bookings')
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date: futureDate(8),
        start_time: '10:00',
        end_time: '11:00',
      });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects OWNER role', async () => {
    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.ownerToken}`)
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date: futureDate(8),
        start_time: '10:00',
        end_time: '11:00',
      });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects with invalid court_id', async () => {
    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        booking_type: 'HOURLY',
        court_id: 'not-a-uuid',
        branch_id: state.branchId,
        date: futureDate(8),
        start_time: '10:00',
        end_time: '11:00',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects slot already taken (same slot twice)', async () => {
    const date = futureDate(9);

    await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date,
        start_time: '14:00',
        end_time: '15:00',
      });

    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.cust2Token}`)
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date,
        start_time: '14:00',
        end_time: '15:00',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('SLOT_TAKEN');
  });

  it('rejects time outside operating hours', async () => {
    const res = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({
        booking_type: 'HOURLY',
        court_id: state.courtId,
        branch_id: state.branchId,
        date: futureDate(10),
        start_time: '04:00',
        end_time: '05:00',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OUTSIDE_HOURS');
  });
});

// ─── GET /api/v1/bookings/me ─────────────────────────────

describe('GET /api/v1/bookings/me', () => {
  it('lists customer bookings', async () => {
    const res = await request(app)
      .get('/api/v1/bookings/me')
      .set('Authorization', `Bearer ${state.custToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.meta).toBeDefined();
  });

  it('returns empty for new customer', async () => {
    const res = await request(app)
      .get('/api/v1/bookings/me')
      .set('Authorization', `Bearer ${state.cust2Token}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .get('/api/v1/bookings/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

// ─── GET /api/v1/bookings/:id ────────────────────────────

describe('GET /api/v1/bookings/:id', () => {
  it('returns booking detail for owning customer', async () => {
    const res = await request(app)
      .get(`/api/v1/bookings/${state.bookingId}`)
      .set('Authorization', `Bearer ${state.custToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(state.bookingId);
    expect(res.body.data.customer).toBeDefined();
    expect(res.body.data.branch).toBeDefined();
    expect(res.body.data.court).toBeDefined();
  });

  it('rejects other customer viewing the booking', async () => {
    const res = await request(app)
      .get(`/api/v1/bookings/${state.bookingId}`)
      .set('Authorization', `Bearer ${state.cust2Token}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .get(`/api/v1/bookings/${state.bookingId}`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

// ─── GET /api/v1/payments/:bookingId/vouchers ──────────

describe('GET /api/v1/payments/:bookingId/vouchers', () => {
  let otherBranchId;
  const voucherCodes = {
    fixed: 'BOOKING20K',
    percent: 'BOOKING10P',
    wrongBranch: 'OTHERBRANCH',
    highMinOrder: 'MIN150K',
    expired: 'EXPIRED10',
  };

  beforeAll(async () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);

    const otherBranch = await db.branch.create({
      data: {
        ownerId: state.ownerId,
        name: 'Booking Test Other Branch',
        status: 'ACTIVE',
        defaultPrice: 90000,
        openingHour: new Date('1970-01-01T06:00:00.000Z'),
        closingHour: new Date('1970-01-01T22:00:00.000Z'),
      },
    });
    otherBranchId = otherBranch.id;

    await db.voucher.createMany({
      data: [
        {
          code: voucherCodes.fixed,
          name: 'Giảm 20K',
          type: 'FIXED',
          value: 20000,
          branchId: state.branchId,
          createdBy: state.ownerId,
          startDate: yesterday,
          endDate: nextWeek,
        },
        {
          code: voucherCodes.percent,
          name: 'Giảm 10%',
          type: 'PERCENT',
          value: 10,
          branchId: state.branchId,
          createdBy: state.ownerId,
          startDate: yesterday,
          endDate: nextWeek,
        },
        {
          code: voucherCodes.highMinOrder,
          name: 'Chỉ áp dụng đơn lớn',
          type: 'FIXED',
          value: 50000,
          minOrderAmount: 150000,
          branchId: state.branchId,
          createdBy: state.ownerId,
          startDate: yesterday,
          endDate: nextWeek,
        },
        {
          code: voucherCodes.wrongBranch,
          name: 'Sai chi nhánh',
          type: 'FIXED',
          value: 15000,
          branchId: otherBranchId,
          createdBy: state.ownerId,
          startDate: yesterday,
          endDate: nextWeek,
        },
        {
          code: voucherCodes.expired,
          name: 'Đã hết hạn',
          type: 'PERCENT',
          value: 10,
          branchId: state.branchId,
          createdBy: state.ownerId,
          startDate: yesterday,
          endDate: yesterday,
        },
      ],
    });
  });

  afterAll(async () => {
    await db.voucherUsage.deleteMany({
      where: { voucher: { code: { in: Object.values(voucherCodes) } } },
    });
    await db.voucher.deleteMany({
      where: { code: { in: Object.values(voucherCodes) } },
    });
    if (otherBranchId) {
      await db.branch.delete({
        where: { id: otherBranchId },
      });
    }
  });

  it('lists only vouchers that can actually be applied to the booking', async () => {
    const res = await request(app)
      .get(`/api/v1/payments/${state.bookingId}/vouchers`)
      .set('Authorization', `Bearer ${state.custToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.booking_id).toBe(state.bookingId);
    const codes = res.body.data.vouchers.map((voucher) => voucher.code);
    expect(codes).toContain(voucherCodes.fixed);
    expect(codes).toContain(voucherCodes.percent);
    expect(codes).not.toContain(voucherCodes.highMinOrder);
    expect(codes).not.toContain(voucherCodes.wrongBranch);
    expect(codes).not.toContain(voucherCodes.expired);

    const fixedVoucher = res.body.data.vouchers.find(
      (voucher) => voucher.code === voucherCodes.fixed,
    );
    const percentVoucher = res.body.data.vouchers.find(
      (voucher) => voucher.code === voucherCodes.percent,
    );

    expect(fixedVoucher?.discount_amount).toBe(20000);
    expect(percentVoucher?.discount_amount).toBe(10000);
  });

  it('does not expose another customer booking vouchers', async () => {
    const res = await request(app)
      .get(`/api/v1/payments/${state.bookingId}/vouchers`)
      .set('Authorization', `Bearer ${state.cust2Token}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

// ─── POST /api/v1/bookings/:id/cancel ───────────────────

describe('POST /api/v1/bookings/:id/cancel', () => {
  it('cancels a PENDING booking', async () => {
    const res = await request(app)
      .post(`/api/v1/bookings/${state.bookingId}/cancel`)
      .set('Authorization', `Bearer ${state.custToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
  });

  it('rejects cancelling already cancelled booking', async () => {
    const res = await request(app)
      .post(`/api/v1/bookings/${state.bookingId}/cancel`)
      .set('Authorization', `Bearer ${state.custToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_STATUS');
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .post(`/api/v1/bookings/${state.bookingId}/cancel`);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

// ─── GET /api/v1/bookings/owner ──────────────────────────

describe('GET /api/v1/bookings/owner', () => {
  it('lists bookings for owner', async () => {
    const res = await request(app)
      .get('/api/v1/bookings/owner')
      .set('Authorization', `Bearer ${state.ownerToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toBeDefined();
  });

  it('rejects customer role', async () => {
    const res = await request(app)
      .get('/api/v1/bookings/owner')
      .set('Authorization', `Bearer ${state.custToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

// ─── POST /api/v1/bookings/:id/review ───────────────────

describe('POST /api/v1/bookings/:id/review', () => {
  let completedBookingId;
  let pendingBookingId;

  beforeAll(async () => {
    const dateCompleted = new Date(futureDate(30));
    const completed = await db.booking.create({
      data: {
        customerId: state.custId,
        courtId: state.courtId,
        branchId: state.branchId,
        bookingType: 'HOURLY',
        date: dateCompleted,
        startTime: new Date('1970-01-01T12:00:00.000Z'),
        endTime: new Date('1970-01-01T13:00:00.000Z'),
        totalAmount: 100000,
        serviceFee: 0,
        discountAmount: 0,
        finalAmount: 100000,
        status: 'COMPLETED',
      },
    });
    completedBookingId = completed.id;

    const datePending = new Date(futureDate(31));
    const pending = await db.booking.create({
      data: {
        customerId: state.custId,
        courtId: state.courtId,
        branchId: state.branchId,
        bookingType: 'HOURLY',
        date: datePending,
        startTime: new Date('1970-01-01T14:00:00.000Z'),
        endTime: new Date('1970-01-01T15:00:00.000Z'),
        totalAmount: 100000,
        serviceFee: 0,
        discountAmount: 0,
        finalAmount: 100000,
        status: 'PENDING',
      },
    });
    pendingBookingId = pending.id;
  });

  afterAll(async () => {
    await db.review.deleteMany({
      where: { bookingId: { in: [completedBookingId, pendingBookingId] } },
    });
    await db.loyaltyPointsLog.deleteMany({
      where: { bookingId: { in: [completedBookingId, pendingBookingId] } },
    });
    await db.booking.deleteMany({
      where: { id: { in: [completedBookingId, pendingBookingId] } },
    });
  });

  it('creates review for COMPLETED booking (201)', async () => {
    const res = await request(app)
      .post(`/api/v1/bookings/${completedBookingId}/review`)
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({ rating: 5, comment: 'Sân tốt' });

    expect(res.status).toBe(201);
    expect(res.body.data.rating).toBe(5);
    expect(res.body.data.comment).toBe('Sân tốt');
    expect(res.body.data.points_earned).toBe(5);
    expect(res.body.data.id).toBeDefined();
  });

  it('returns 400 ALREADY_REVIEWED on second submit', async () => {
    const res = await request(app)
      .post(`/api/v1/bookings/${completedBookingId}/review`)
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({ rating: 4 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ALREADY_REVIEWED');
  });

  it('returns 400 NOT_COMPLETED for PENDING booking', async () => {
    const res = await request(app)
      .post(`/api/v1/bookings/${pendingBookingId}/review`)
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({ rating: 5 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOT_COMPLETED');
  });

  it('returns 403 when another customer submits review', async () => {
    const date = new Date(futureDate(32));
    const other = await db.booking.create({
      data: {
        customerId: state.custId,
        courtId: state.courtId,
        branchId: state.branchId,
        bookingType: 'HOURLY',
        date,
        startTime: new Date('1970-01-01T16:00:00.000Z'),
        endTime: new Date('1970-01-01T17:00:00.000Z'),
        totalAmount: 100000,
        serviceFee: 0,
        discountAmount: 0,
        finalAmount: 100000,
        status: 'COMPLETED',
      },
    });

    const res = await request(app)
      .post(`/api/v1/bookings/${other.id}/review`)
      .set('Authorization', `Bearer ${state.cust2Token}`)
      .send({ rating: 5 });

    await db.booking.delete({ where: { id: other.id } });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns 404 for unknown booking id', async () => {
    const res = await request(app)
      .post('/api/v1/bookings/00000000-0000-4000-8000-000000000001/review')
      .set('Authorization', `Bearer ${state.custToken}`)
      .send({ rating: 5 });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('BOOKING_NOT_FOUND');
  });

  it('rejects without auth', async () => {
    const res = await request(app)
      .post(`/api/v1/bookings/${completedBookingId}/review`)
      .send({ rating: 5 });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});
