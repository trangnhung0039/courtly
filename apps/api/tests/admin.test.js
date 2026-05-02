import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const TEST_EMAILS = [
  'admin_test@courtly.vn',
  'owner_admin_test@example.com',
  'customer_admin_test@example.com',
];

let adminId;
let ownerId;
let customerId;
let verificationId;
let branchId;
let courtId;
let bookingId;
let bankAccountId;
let pendingRejectWithdrawalId;
let pendingApproveWithdrawalId;
let adminToken;
let ownerToken;

beforeAll(async () => {
  await connectRedis();

  const hashedPassword = await bcrypt.hash('Test1234!@', 12);

  const adminUser = await db.user.create({
    data: {
      fullName: 'Admin Test',
      email: 'admin_test@courtly.vn',
      phone: '0900000001',
      passwordHash: hashedPassword,
      role: 'ADMIN',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  adminId = adminUser.id;

  const ownerUser = await db.user.create({
    data: {
      fullName: 'Owner Admin Test',
      email: 'owner_admin_test@example.com',
      phone: '0901111111',
      passwordHash: hashedPassword,
      role: 'OWNER',
      status: 'PENDING_VERIFICATION',
      emailVerified: true,
    },
  });
  ownerId = ownerUser.id;

  const customerUser = await db.user.create({
    data: {
      fullName: 'Customer Admin Test',
      email: 'customer_admin_test@example.com',
      phone: '0902222222',
      passwordHash: hashedPassword,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  customerId = customerUser.id;

  await db.ownerTierRecord.create({
    data: {
      userId: ownerId,
      tier: 'PREMIUM',
      subscriptionPlan: 'PREMIUM',
      monthlyBookings: 42,
      avgRating: 4.7,
      fillRate: 78.5,
      cancellationRate: 3.5,
      feePercent: 6,
    },
  });

  await db.customerTierRecord.create({
    data: {
      userId: customerId,
      tier: 'GOLD',
      totalPoints: 840,
      activePoints: 520,
      reputationScore: 91,
      onTimeRate: 96.5,
      cancellationRate: 4.25,
      totalCompleted: 18,
      totalReviews: 6,
    },
  });

  const branch = await db.branch.create({
    data: {
      ownerId,
      name: 'Cơ sở Admin Center',
      brandName: 'Courtly Admin Club',
      address: '456 Đường Test',
      city: 'TP HCM',
      district: 'Quận 2',
      openingHour: new Date('1970-01-01T06:00:00.000Z'),
      closingHour: new Date('1970-01-01T22:00:00.000Z'),
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      defaultPrice: 120000,
      peakPrice: 180000,
      offPeakPrice: 90000,
      avgRating: 4.7,
      totalBookings: 18,
      totalCourts: 1,
      status: 'ACTIVE',
      contactName: 'Owner Admin Test',
      contactPhone: '0901111111',
      contactEmail: 'owner_admin_test@example.com',
    },
  });
  branchId = branch.id;

  const court = await db.court.create({
    data: {
      branchId,
      name: 'Sân trung tâm 1',
      courtType: 'Đôi',
      surfaceType: 'PVC',
      status: 'ACTIVE',
    },
  });
  courtId = court.id;

  const booking = await db.booking.create({
    data: {
      customerId,
      courtId,
      branchId,
      bookingType: 'HOURLY',
      date: new Date('2026-04-20'),
      startTime: new Date('1970-01-01T08:00:00.000Z'),
      endTime: new Date('1970-01-01T09:00:00.000Z'),
      totalAmount: 120000,
      finalAmount: 120000,
      status: 'COMPLETED',
      completedAt: new Date('2026-04-20T09:00:00.000Z'),
    },
  });
  bookingId = booking.id;

  await db.review.create({
    data: {
      bookingId,
      customerId,
      branchId,
      rating: 5,
      comment: 'Sân ổn và hỗ trợ nhanh',
    },
  });

  const bankAccount = await db.bankAccount.create({
    data: {
      ownerId,
      bankName: 'Vietcombank',
      accountNumber: '0123456789',
      accountHolder: 'OWNER ADMIN TEST',
      status: 'VERIFIED',
      reviewedBy: adminId,
      verifiedAt: new Date('2026-04-21T08:00:00.000Z'),
    },
  });
  bankAccountId = bankAccount.id;

  const pendingRejectWithdrawal = await db.ownerWithdrawal.create({
    data: {
      ownerId,
      bankAccountId,
      amount: 300000,
      status: 'PENDING',
      note: 'Rút tiền đợt 1',
    },
  });
  pendingRejectWithdrawalId = pendingRejectWithdrawal.id;

  const pendingApproveWithdrawal = await db.ownerWithdrawal.create({
    data: {
      ownerId,
      bankAccountId,
      amount: 450000,
      status: 'PENDING',
      note: 'Rút tiền đợt 2',
    },
  });
  pendingApproveWithdrawalId = pendingApproveWithdrawal.id;

  await db.ownerWalletTransaction.createMany({
    data: [
      {
        ownerId,
        type: 'WITHDRAWAL_REQUEST',
        amount: 300000,
        withdrawalId: pendingRejectWithdrawalId,
        note: 'Giữ tiền cho yêu cầu rút tiền đợt 1',
      },
      {
        ownerId,
        type: 'WITHDRAWAL_REQUEST',
        amount: 450000,
        withdrawalId: pendingApproveWithdrawalId,
        note: 'Giữ tiền cho yêu cầu rút tiền đợt 2',
      },
    ],
  });

  const verification = await db.ownerVerification.create({
    data: {
      ownerId,
      ownerName: 'Owner Admin Test',
      phone: '0901111111',
      email: 'owner_admin_test@example.com',
      idType: 'CCCD',
      idCardNumber: '012345678901',
      idCardIssuedDate: new Date('2020-01-15'),
      idCardIssuedPlace: 'Công an TP HCM',
      idCardFrontUrl: 'https://res.cloudinary.com/demo/front.jpg',
      idCardBackUrl: 'https://res.cloudinary.com/demo/back.jpg',
      courtPhotoOverview: 'https://res.cloudinary.com/demo/overview.jpg',
      courtPhotoSignage: 'https://res.cloudinary.com/demo/signage.jpg',
      courtPhotoPlaying: 'https://res.cloudinary.com/demo/playing.jpg',
      courtPhotoExterior: 'https://res.cloudinary.com/demo/exterior.jpg',
      branchName: 'Sân Test Admin',
      address: '456 Đường Test',
      district: 'Quận 2',
      city: 'TP HCM',
      googleMapsLink: 'https://www.google.com/maps/place/test',
      agreedTerms: true,
      agreedAccuracy: true,
    },
  });
  verificationId = verification.id;

  const adminLoginRes = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'admin')
    .send({ email: 'admin_test@courtly.vn', password: 'Test1234!@' });
  adminToken = adminLoginRes.body.data.access_token;

  const ownerLoginRes = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'owner')
    .send({ email: 'owner_admin_test@example.com', password: 'Test1234!@' });
  ownerToken = ownerLoginRes.body.data.access_token;
});

afterAll(async () => {
  await db.notification.deleteMany({
    where: { user: { email: { in: TEST_EMAILS } } },
  });
  await db.review.deleteMany({
    where: { customer: { email: { in: TEST_EMAILS } } },
  });
  await db.booking.deleteMany({
    where: {
      OR: [
        { customer: { email: { in: TEST_EMAILS } } },
        { branch: { owner: { email: { in: TEST_EMAILS } } } },
      ],
    },
  });
  await db.ownerWalletTransaction.deleteMany({
    where: { owner: { email: { in: TEST_EMAILS } } },
  });
  await db.ownerWithdrawal.deleteMany({
    where: { owner: { email: { in: TEST_EMAILS } } },
  });
  await db.bankAccount.deleteMany({
    where: { owner: { email: { in: TEST_EMAILS } } },
  });
  await db.court.deleteMany({
    where: { branch: { owner: { email: { in: TEST_EMAILS } } } },
  });
  await db.branch.deleteMany({
    where: { owner: { email: { in: TEST_EMAILS } } },
  });
  await db.ownerVerification.deleteMany({
    where: { owner: { email: { in: TEST_EMAILS } } },
  });
  await db.passwordHistory.deleteMany({
    where: { user: { email: { in: TEST_EMAILS } } },
  });
  await db.customerTierRecord.deleteMany({
    where: { user: { email: { in: TEST_EMAILS } } },
  });
  await db.ownerTierRecord.deleteMany({
    where: { user: { email: { in: TEST_EMAILS } } },
  });
  await db.user.deleteMany({
    where: { email: { in: TEST_EMAILS } },
  });
  await redis.quit();
  await db.$disconnect();
});

// ─── Dashboard ───────────────────────────────────────────

describe('GET /api/v1/admin/dashboard', () => {
  it('rejects non-admin', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(403);
  });

  it('returns pending counts', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.pending_approvals.owners).toBeGreaterThanOrEqual(1);
  });
});

// ─── List Owner Verifications ────────────────────────────

describe('GET /api/v1/admin/approvals/owners', () => {
  it('lists pending verifications', async () => {
    const res = await request(app)
      .get('/api/v1/admin/approvals/owners')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toMatchObject({
      total: expect.any(Number),
      page: expect.any(Number),
      limit: expect.any(Number),
      total_pages: expect.any(Number),
    });
  });

  it('filters by status', async () => {
    const res = await request(app)
      .get('/api/v1/admin/approvals/owners?status=PENDING')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.every((v) => v.status === 'PENDING')).toBe(true);
  });

  it('searches by name', async () => {
    const res = await request(app)
      .get('/api/v1/admin/approvals/owners?search=owner_admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const match = res.body.data.find((v) => v.email === 'owner_admin_test@example.com');
    expect(match).toBeDefined();
  });
});

// ─── Get Owner Verification Detail ──────────────────────

describe('GET /api/v1/admin/approvals/owners/:id', () => {
  it('returns verification detail', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/approvals/owners/${verificationId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: verificationId,
      owner_name: expect.any(String),
      id_type: expect.any(String),
      court_photo_overview: expect.any(String),
    });
  });

  it('returns 404 for invalid id', async () => {
    const res = await request(app)
      .get('/api/v1/admin/approvals/owners/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
  });
});

// ─── Review Owner Verification ───────────────────────────

describe('POST /api/v1/admin/approvals/owners/:id', () => {
  it('rejects without note for REJECT', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/approvals/owners/${verificationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'REJECT' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects without note for REQUEST_REVISION', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/approvals/owners/${verificationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'REQUEST_REVISION' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('approves verification', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/approvals/owners/${verificationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'APPROVE' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');
  });

  it('sets owner user status to ACTIVE after approve', async () => {
    const user = await db.user.findUnique({ where: { id: ownerId } });
    expect(user.status).toBe('ACTIVE');
  });

  it('rejects double review', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/approvals/owners/${verificationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'APPROVE' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_REVIEWED');
  });
});

// ─── List Customers ──────────────────────────────────────

describe('GET /api/v1/admin/customers', () => {
  it('lists customers', async () => {
    const res = await request(app)
      .get('/api/v1/admin/customers')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    const customer = res.body.data.find((u) => u.id === customerId);
    expect(customer).toMatchObject({
      tier: 'GOLD',
      reputation_score: 91,
      total_points: 840,
    });
  });

  it('searches customers', async () => {
    const res = await request(app)
      .get('/api/v1/admin/customers?search=customer_admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    const match = res.body.data.find((u) => u.email === 'customer_admin_test@example.com');
    expect(match).toBeDefined();
  });
});

// ─── Get Customer Detail ─────────────────────────────────

describe('GET /api/v1/admin/customers/:id', () => {
  it('returns customer detail', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/customers/${customerId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: customerId,
      full_name: expect.any(String),
      email: 'customer_admin_test@example.com',
      status: expect.any(String),
      tier: 'GOLD',
      customer_stats: {
        total_points: 840,
        active_points: 520,
        reputation_score: 91,
        on_time_rate: 96.5,
        cancellation_rate: 4.25,
        total_completed: 18,
        total_reviews: 6,
      },
    });
  });
});

// ─── Lock Customer ──────────────────────────────────────

describe('PATCH /api/v1/admin/customers/:id/lock', () => {
  it('locks customer', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/customers/${customerId}/lock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'lock', reason: 'test' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('LOCKED');
  });

  it('unlocks customer', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/customers/${customerId}/lock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'unlock' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('ACTIVE');
  });

  it('rejects invalid action', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/customers/${customerId}/lock`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'INVALID' });

    expect(res.status).toBe(400);
  });
});

// ─── List Owners ─────────────────────────────────────────

describe('GET /api/v1/admin/owners', () => {
  it('lists owners', async () => {
    const res = await request(app)
      .get('/api/v1/admin/owners')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    const owner = res.body.data.find((u) => u.id === ownerId);
    expect(owner).toMatchObject({
      tier: 'PREMIUM',
      subscription_plan: 'PREMIUM',
      branch_count: 1,
      court_count: 1,
    });
  });
});

// ─── Get Owner Detail ────────────────────────────────────

describe('GET /api/v1/admin/owners/:id', () => {
  it('returns owner with rich admin detail', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/owners/${ownerId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: ownerId,
      tier: 'PREMIUM',
      subscription_plan: 'PREMIUM',
      verification: {
        id: verificationId,
        status: 'APPROVED',
      },
      owner_stats: {
        monthly_bookings: 42,
        avg_rating: 4.7,
        fill_rate: 78.5,
        cancellation_rate: 3.5,
        fee_percent: 6,
        branch_count: 1,
        court_count: 1,
      },
      bank_account: {
        id: bankAccountId,
        bank_name: 'Vietcombank',
        status: 'VERIFIED',
      },
    });
    expect(res.body.data.branches).toHaveLength(1);
    expect(res.body.data.branches[0]).toMatchObject({
      id: branchId,
      name: 'Cơ sở Admin Center',
      total_courts: 1,
      total_bookings: 18,
      avg_rating: 4.7,
    });
    expect(res.body.data.branches[0].courts[0]).toMatchObject({
      id: courtId,
      name: 'Sân trung tâm 1',
      status: 'ACTIVE',
    });
    expect(res.body.data.reviews).toHaveLength(1);
    expect(res.body.data.reviews[0]).toMatchObject({
      rating: 5,
      comment: 'Sân ổn và hỗ trợ nhanh',
      branch: {
        id: branchId,
        name: 'Cơ sở Admin Center',
      },
      customer: {
        id: customerId,
        full_name: 'Customer Admin Test',
      },
    });
    expect(res.body.data.withdrawals).toHaveLength(2);
  });
});

// ─── Withdrawals ────────────────────────────────────────

describe('GET /api/v1/admin/finance/withdrawals', () => {
  it('lists owner withdrawal requests', async () => {
    const res = await request(app)
      .get('/api/v1/admin/finance/withdrawals?status=PENDING')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: pendingRejectWithdrawalId,
          amount: 300000,
          status: 'PENDING',
        }),
        expect.objectContaining({
          id: pendingApproveWithdrawalId,
          amount: 450000,
          status: 'PENDING',
        }),
      ]),
    );
  });

  it('searches withdrawal requests by bank or owner', async () => {
    const res = await request(app)
      .get('/api/v1/admin/finance/withdrawals?search=Vietcombank')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.some((item) => item.id === pendingRejectWithdrawalId)).toBe(true);
  });
});

describe('GET /api/v1/admin/finance/withdrawals/:id', () => {
  it('returns withdrawal detail with owner tier and bank info', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/finance/withdrawals/${pendingRejectWithdrawalId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: pendingRejectWithdrawalId,
      amount: 300000,
      status: 'PENDING',
      owner: {
        id: ownerId,
        full_name: 'Owner Admin Test',
        tier: 'PREMIUM',
        subscription_plan: 'PREMIUM',
        fee_percent: 6,
      },
      bank_account: {
        id: bankAccountId,
        bank_name: 'Vietcombank',
        account_number: '0123456789',
        account_holder: 'OWNER ADMIN TEST',
        status: 'VERIFIED',
      },
      reviewer: null,
    });
  });
});

describe('POST /api/v1/admin/finance/withdrawals/:id', () => {
  it('rejects without note for REJECT', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/finance/withdrawals/${pendingRejectWithdrawalId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'REJECT' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a withdrawal and releases wallet hold', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/finance/withdrawals/${pendingRejectWithdrawalId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'REJECT', note: 'Sai thông tin nhận tiền' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('REJECTED');

    const walletTx = await db.ownerWalletTransaction.findUnique({
      where: { withdrawalId: pendingRejectWithdrawalId },
    });
    expect(walletTx).toMatchObject({
      type: 'WITHDRAWAL_REJECT',
      note: 'Sai thông tin nhận tiền',
    });
  });

  it('approves a pending withdrawal request', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/finance/withdrawals/${pendingApproveWithdrawalId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'APPROVE' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');
  });
});
