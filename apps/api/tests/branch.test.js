import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const OWNER_EMAIL = 'branchtest-owner@example.com';
const CUSTOMER_EMAIL = 'branchtest-customer@example.com';
const OTHER_OWNER_EMAIL = 'branchtest-other@example.com';

let ownerToken;
let customerToken;
let otherOwnerToken;
let ownerId;
let customerId;
let otherOwnerId;
let draftBranchId;
let activeBranchId;
let budgetBranchId;
let premiumBranchId;

beforeAll(async () => {
  await connectRedis();
  await db.notification.deleteMany({
    where: {
      userId: {
        in: [ownerId, customerId, otherOwnerId].filter(Boolean),
      },
    },
  });
  await db.court.deleteMany({
    where: {
      branch: {
        owner: {
          email: { in: [OWNER_EMAIL, OTHER_OWNER_EMAIL] },
        },
      },
    },
  });
  await db.branch.deleteMany({
    where: {
      owner: {
        email: { in: [OWNER_EMAIL, OTHER_OWNER_EMAIL] },
      },
    },
  });
  await db.passwordHistory.deleteMany({
    where: {
      user: {
        email: { in: [OWNER_EMAIL, CUSTOMER_EMAIL, OTHER_OWNER_EMAIL] },
      },
    },
  });
  await db.ownerTierRecord.deleteMany({
    where: {
      user: {
        email: { in: [OWNER_EMAIL, OTHER_OWNER_EMAIL] },
      },
    },
  });
  await db.customerTierRecord.deleteMany({
    where: {
      user: {
        email: { in: [CUSTOMER_EMAIL] },
      },
    },
  });
  await db.user.deleteMany({
    where: { email: { in: [OWNER_EMAIL, CUSTOMER_EMAIL, OTHER_OWNER_EMAIL] } },
  });

  const passwordHash = await bcrypt.hash('TestPass123', 12);

  const owner = await db.user.create({
    data: {
      fullName: 'Branch Test Owner',
      email: OWNER_EMAIL,
      phone: '0901111001',
      passwordHash,
      role: 'OWNER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  ownerId = owner.id;

  const customer = await db.user.create({
    data: {
      fullName: 'Branch Test Customer',
      email: CUSTOMER_EMAIL,
      phone: '0901111002',
      passwordHash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  customerId = customer.id;

  const otherOwner = await db.user.create({
    data: {
      fullName: 'Branch Other Owner',
      email: OTHER_OWNER_EMAIL,
      phone: '0901111003',
      passwordHash,
      role: 'OWNER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
  otherOwnerId = otherOwner.id;

  // Login to get tokens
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

  // Create an ACTIVE branch for public endpoint tests
  const activeBranch = await db.branch.create({
    data: {
      ownerId,
      name: 'Sân Active Test',
      address: '123 Test Street',
      city: 'Hồ Chí Minh',
      district: 'Quận 1',
      lat: 10.7769,
      lng: 106.7009,
      description: 'Test active branch',
      amenities: ['parking', 'lighting'],
      defaultPrice: 150000,
      peakPrice: 200000,
      offPeakPrice: 100000,
      openingHour: new Date('1970-01-01T06:00:00.000Z'),
      closingHour: new Date('1970-01-01T22:00:00.000Z'),
      slotDuration: 60,
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      contactName: 'Test Owner',
      contactPhone: '0901234567',
      contactEmail: 'test@courtly.vn',
      status: 'ACTIVE',
      wizardStep: 4,
      totalCourts: 1,
    },
  });
  activeBranchId = activeBranch.id;

  await db.court.create({
    data: {
      branchId: activeBranchId,
      name: 'Sân 1',
      courtType: 'double',
      surfaceType: 'pvc',
      hasLighting: true,
    },
  });

  const budgetBranch = await db.branch.create({
    data: {
      ownerId,
      name: 'Sân Giá Rẻ',
      address: '45 Budget Street',
      city: 'Hồ Chí Minh',
      district: 'Quận 3',
      lat: 10.782,
      lng: 106.689,
      description: 'Branch giá thấp để test filter',
      amenities: ['parking'],
      defaultPrice: 80000,
      peakPrice: 120000,
      offPeakPrice: 60000,
      openingHour: new Date('1970-01-01T06:00:00.000Z'),
      closingHour: new Date('1970-01-01T22:00:00.000Z'),
      slotDuration: 60,
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      contactName: 'Budget Owner',
      contactPhone: '0902222333',
      contactEmail: 'budget@courtly.vn',
      status: 'ACTIVE',
      wizardStep: 4,
      totalCourts: 1,
    },
  });
  budgetBranchId = budgetBranch.id;

  await db.court.create({
    data: {
      branchId: budgetBranchId,
      name: 'Sân Budget 1',
      courtType: 'double',
      surfaceType: 'pvc',
      hasLighting: true,
    },
  });

  const premiumBranch = await db.branch.create({
    data: {
      ownerId,
      name: 'Sân Giá Cao',
      address: '88 Premium Avenue',
      city: 'Hồ Chí Minh',
      district: 'Quận 1',
      lat: 10.7785,
      lng: 106.705,
      description: 'Branch giá cao để test sort',
      amenities: ['parking', 'lighting', 'shower'],
      defaultPrice: 220000,
      peakPrice: 260000,
      offPeakPrice: 180000,
      openingHour: new Date('1970-01-01T06:00:00.000Z'),
      closingHour: new Date('1970-01-01T22:00:00.000Z'),
      slotDuration: 60,
      operatingDays: [1, 2, 3, 4, 5, 6, 7],
      contactName: 'Premium Owner',
      contactPhone: '0904444555',
      contactEmail: 'premium@courtly.vn',
      status: 'ACTIVE',
      wizardStep: 4,
      totalCourts: 1,
    },
  });
  premiumBranchId = premiumBranch.id;

  await db.court.create({
    data: {
      branchId: premiumBranchId,
      name: 'Sân Premium 1',
      courtType: 'double',
      surfaceType: 'pvc',
      hasLighting: true,
    },
  });
});

afterAll(async () => {
  // Clean up in FK-safe order
  await db.notification.deleteMany({
    where: { userId: { in: [ownerId, customerId, otherOwnerId].filter(Boolean) } },
  });
  await db.maintenanceSlot.deleteMany({
    where: { court: { branchId: { in: [draftBranchId, activeBranchId].filter(Boolean) } } },
  });
  await db.court.deleteMany({
    where: {
      branchId: {
        in: [draftBranchId, activeBranchId, budgetBranchId, premiumBranchId].filter(Boolean),
      },
    },
  });
  await db.branch.deleteMany({
    where: { ownerId: { in: [ownerId, otherOwnerId].filter(Boolean) } },
  });
  await db.passwordHistory.deleteMany({
    where: { userId: { in: [ownerId, customerId, otherOwnerId].filter(Boolean) } },
  });
  await db.ownerTierRecord.deleteMany({
    where: { userId: { in: [ownerId, otherOwnerId].filter(Boolean) } },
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

// ─── POST /api/v1/branches (create draft) ───────────────

describe('POST /api/v1/branches', () => {
  it('creates a draft branch for an owner', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Sân Draft Test' });

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.status).toBe('DRAFT');
    expect(res.body.data.wizard_step).toBe(1);

    draftBranchId = res.body.data.id;
  });

  it('rejects without auth token (401)', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .send({ name: 'No Auth Branch' });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects customer role (403)', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Customer Branch' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects empty body (400)', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects name shorter than 2 chars', async () => {
    const res = await request(app)
      .post('/api/v1/branches')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'A' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── GET /api/v1/branches/me ─────────────────────────────

describe('GET /api/v1/branches/me', () => {
  it('returns owner branches', async () => {
    const res = await request(app)
      .get('/api/v1/branches/me')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);

    const branch = res.body.data.find((b) => b.id === activeBranchId);
    expect(branch).toBeDefined();
    expect(branch.name).toBe('Sân Active Test');
  });

  it('does not return DELETED branches', async () => {
    const res = await request(app)
      .get('/api/v1/branches/me')
      .set('Authorization', `Bearer ${ownerToken}`);

    const deleted = res.body.data.find((b) => b.status === 'DELETED');
    expect(deleted).toBeUndefined();
  });

  it('rejects without auth (401)', async () => {
    const res = await request(app).get('/api/v1/branches/me');
    expect(res.status).toBe(401);
  });

  it('rejects customer role (403)', async () => {
    const res = await request(app)
      .get('/api/v1/branches/me')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(403);
  });
});

// ─── GET /api/v1/branches/:id/draft ──────────────────────

describe('GET /api/v1/branches/:id/draft', () => {
  it('returns draft for the owner', async () => {
    const res = await request(app)
      .get(`/api/v1/branches/${draftBranchId}/draft`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(draftBranchId);
    expect(res.body.data.status).toBe('DRAFT');
  });

  it('rejects another owner (403)', async () => {
    const res = await request(app)
      .get(`/api/v1/branches/${draftBranchId}/draft`)
      .set('Authorization', `Bearer ${otherOwnerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects non-draft branch (400)', async () => {
    const res = await request(app)
      .get(`/api/v1/branches/${activeBranchId}/draft`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_STATUS');
  });

  it('allows owner to reopen wizard for revision-requested branch', async () => {
    const revisionBranch = await db.branch.create({
      data: {
        ownerId,
        name: 'Sân Cần Chỉnh Sửa',
        status: 'REVISION_REQUESTED',
        wizardStep: 3,
      },
    });

    const res = await request(app)
      .get(`/api/v1/branches/${revisionBranch.id}/draft`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('REVISION_REQUESTED');

    await db.branch.delete({ where: { id: revisionBranch.id } });
  });

  it('returns 404 for non-existent id', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .get(`/api/v1/branches/${fakeId}/draft`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects invalid uuid param (400)', async () => {
    const res = await request(app)
      .get('/api/v1/branches/not-a-uuid/draft')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── PATCH /api/v1/branches/:id ──────────────────────────

describe('PATCH /api/v1/branches/:id', () => {
  it('updates a draft branch (step 2 - address)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${draftBranchId}?step=2`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        address: '456 Nguyễn Trãi',
        city: 'Hồ Chí Minh',
        district: 'Quận 5',
        lat: 10.7560,
        lng: 106.6692,
        contact_name: 'Nguyễn Test',
        contact_phone: '0909876543',
        contact_email: 'owner@test.vn',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.address).toBe('456 Nguyễn Trãi');
    expect(res.body.data.city).toBe('Hồ Chí Minh');
    expect(res.body.data.wizard_step).toBe(2);
  });

  it('updates step 3 - courts and pricing', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${draftBranchId}?step=3`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        courts: [
          { name: 'Sân A', court_type: 'double', surface_type: 'pvc', has_lighting: true },
          { name: 'Sân B', court_type: 'single', surface_type: 'wood', has_lighting: false },
        ],
        default_price: 120000,
        opening_hour: '06:00',
        closing_hour: '22:00',
        operating_days: [1, 2, 3, 4, 5],
        slot_duration: 60,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.default_price).toBe(120000);
    expect(res.body.data.wizard_step).toBe(3);
  });

  it('rejects another owner (403)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${draftBranchId}`)
      .set('Authorization', `Bearer ${otherOwnerToken}`)
      .send({ name: 'Hijacked' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rejects without auth (401)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${draftBranchId}`)
      .send({ name: 'No Auth' });

    expect(res.status).toBe(401);
  });

  it('returns 404 for non-existent branch', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/branches/${fakeId}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Ghost' });

    expect(res.status).toBe(404);
  });
});

// ─── PATCH /api/v1/branches/:id/submit ───────────────────

describe('PATCH /api/v1/branches/:id/submit', () => {
  it('rejects incomplete branch submission', async () => {
    // Create a minimal draft that is missing required fields
    const createRes = await request(app)
      .post('/api/v1/branches')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Incomplete Branch' });

    const incompleteId = createRes.body.data.id;

    const res = await request(app)
      .patch(`/api/v1/branches/${incompleteId}/submit`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INCOMPLETE_BRANCH');

    // Clean up
    await db.branch.delete({ where: { id: incompleteId } });
  });

  it('submits a complete draft branch', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${draftBranchId}/submit`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.id).toBe(draftBranchId);
  });

  it('rejects submitting non-DRAFT branch (400)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${draftBranchId}/submit`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_STATUS');
  });

  it('rejects another owner (403)', async () => {
    const res = await request(app)
      .patch(`/api/v1/branches/${draftBranchId}/submit`)
      .set('Authorization', `Bearer ${otherOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it('returns 404 for non-existent branch', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/branches/${fakeId}/submit`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
  });

  it('allows re-submitting a revision-requested branch', async () => {
    const branch = await db.branch.create({
      data: {
        ownerId,
        name: 'Sân Nộp Lại',
        address: '1 Revision Street',
        city: 'Hồ Chí Minh',
        district: 'Quận 1',
        defaultPrice: 120000,
        openingHour: new Date('1970-01-01T06:00:00.000Z'),
        closingHour: new Date('1970-01-01T22:00:00.000Z'),
        operatingDays: [1, 2, 3, 4, 5],
        contactName: 'Revision Owner',
        contactPhone: '0909999888',
        contactEmail: 'revision@courtly.vn',
        status: 'REVISION_REQUESTED',
        wizardStep: 3,
      },
    });

    await db.court.create({
      data: {
        branchId: branch.id,
        name: 'Sân Revision 1',
        courtType: 'double',
        surfaceType: 'pvc',
        hasLighting: true,
      },
    });

    const res = await request(app)
      .patch(`/api/v1/branches/${branch.id}/submit`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('PENDING');

    await db.court.deleteMany({ where: { branchId: branch.id } });
    await db.branch.delete({ where: { id: branch.id } });
  });
});

// ─── GET /api/v1/branches/:id (public detail) ───────────

describe('GET /api/v1/branches/:id', () => {
  it('returns active branch detail (public)', async () => {
    // Clear cache first
    await redis.del(`branch:${activeBranchId}`);

    const res = await request(app)
      .get(`/api/v1/branches/${activeBranchId}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(activeBranchId);
    expect(res.body.data.name).toBe('Sân Active Test');
    expect(res.body.data.default_price).toBe(150000);
    expect(res.body.data.courts).toBeDefined();
    expect(Array.isArray(res.body.data.recent_reviews)).toBe(true);
  });

  it('returns cached result on second call', async () => {
    const res = await request(app)
      .get(`/api/v1/branches/${activeBranchId}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(activeBranchId);
  });

  it('returns 404 for non-active branch', async () => {
    // draftBranchId is now PENDING, not ACTIVE
    await redis.del(`branch:${draftBranchId}`);
    const res = await request(app)
      .get(`/api/v1/branches/${draftBranchId}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('allows owner to view a non-public branch they own', async () => {
    const inactiveBranch = await db.branch.create({
      data: {
        ownerId,
        name: 'Sân Tạm Ngừng',
        status: 'INACTIVE',
        defaultPrice: 140000,
        openingHour: new Date('1970-01-01T06:00:00.000Z'),
        closingHour: new Date('1970-01-01T22:00:00.000Z'),
      },
    });

    const ownerRes = await request(app)
      .get(`/api/v1/branches/${inactiveBranch.id}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(ownerRes.status).toBe(200);
    expect(ownerRes.body.data.status).toBe('INACTIVE');

    const publicRes = await request(app).get(`/api/v1/branches/${inactiveBranch.id}`);
    expect(publicRes.status).toBe(404);

    await db.branch.delete({ where: { id: inactiveBranch.id } });
  });

  it('returns 404 for non-existent id', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app).get(`/api/v1/branches/${fakeId}`);

    expect(res.status).toBe(404);
  });

  it('rejects invalid uuid param (400)', async () => {
    const res = await request(app).get('/api/v1/branches/not-a-uuid');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── GET /api/v1/branches (search) ──────────────────────

describe('GET /api/v1/branches', () => {
  it('returns paginated list of active branches', async () => {
    // Clear list cache
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app).get('/api/v1/branches');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toBeDefined();
    expect(res.body.meta.page).toBe(1);
    expect(res.body.meta.limit).toBe(20);
    expect(typeof res.body.meta.total).toBe('number');
  });

  it('filters by city', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app)
      .get('/api/v1/branches')
      .query({ city: 'Hồ Chí Minh' });

    expect(res.status).toBe(200);
    for (const b of res.body.data) {
      expect(b.city).toBe('Hồ Chí Minh');
    }
  });

  it('filters by search name', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app)
      .get('/api/v1/branches')
      .query({ search: 'Active Test' });

    expect(res.status).toBe(200);
    if (res.body.data.length > 0) {
      expect(res.body.data[0].name.toLowerCase()).toContain('active test');
    }
  });

  it('respects page and limit params', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app)
      .get('/api/v1/branches')
      .query({ page: 1, limit: 5 });

    expect(res.status).toBe(200);
    expect(res.body.meta.limit).toBe(5);
    expect(res.body.data.length).toBeLessThanOrEqual(5);
  });

  it('rejects invalid limit > 100', async () => {
    const res = await request(app)
      .get('/api/v1/branches')
      .query({ limit: 200 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts sort=popular and returns 200', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app)
      .get('/api/v1/branches')
      .query({ sort: 'popular', limit: 4 });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('accepts sort=rating, rating_desc, newest, price_asc, price_desc', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    for (const sort of ['rating', 'rating_desc', 'newest', 'price_asc', 'price_desc']) {
      const res = await request(app).get('/api/v1/branches').query({ sort, limit: 2 });
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    }
  });

  it('sorts by highest price when sort=price_desc', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app)
      .get('/api/v1/branches')
      .query({ sort: 'price_desc', limit: 3 });

    expect(res.status).toBe(200);
    expect(res.body.data[0].id).toBe(premiumBranchId);
    expect(res.body.data[0].default_price).toBe(220000);
    expect(
      res.body.data.every((branch, index, list) => (
        index === 0 || list[index - 1].default_price >= branch.default_price
      )),
    ).toBe(true);
  });

  it('filters branches within a min/max price range', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:list:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app)
      .get('/api/v1/branches')
      .query({ min_price: 90000, max_price: 200000, limit: 10 });

    expect(res.status).toBe(200);
    const ids = res.body.data.map((branch) => branch.id);
    expect(ids).toContain(activeBranchId);
    expect(ids).not.toContain(budgetBranchId);
    expect(ids).not.toContain(premiumBranchId);
    expect(
      res.body.data.every(
        (branch) => branch.default_price >= 90000 && branch.default_price <= 200000,
      ),
    ).toBe(true);
  });

  it('rejects invalid sort value', async () => {
    const res = await request(app)
      .get('/api/v1/branches')
      .query({ sort: 'not-a-sort' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── GET /api/v1/branches/locations ──────────────────────

describe('GET /api/v1/branches/locations', () => {
  it('returns city/district list', async () => {
    await redis.del('branches:locations');

    const res = await request(app).get('/api/v1/branches/locations');

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});

// ─── GET /api/v1/branches/map ────────────────────────────

describe('GET /api/v1/branches/map', () => {
  it('returns branches within radius', async () => {
    for await (const key of redis.scanIterator({ MATCH: 'branches:map:*', COUNT: 100 })) {
      await redis.del(key);
    }

    const res = await request(app)
      .get('/api/v1/branches/map')
      .query({ lat: 10.7769, lng: 106.7009, radius: 10 });

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('returns 400 when lat is missing', async () => {
    const res = await request(app)
      .get('/api/v1/branches/map')
      .query({ lng: 106.7009 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 when lng is missing', async () => {
    const res = await request(app)
      .get('/api/v1/branches/map')
      .query({ lat: 10.7769 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

// ─── DELETE /api/v1/branches/:id ─────────────────────────

describe('DELETE /api/v1/branches/:id', () => {
  let deletableBranchId;

  beforeAll(async () => {
    const branch = await db.branch.create({
      data: {
        ownerId,
        name: 'Sân Xóa Test',
        status: 'DRAFT',
        wizardStep: 1,
      },
    });
    deletableBranchId = branch.id;
  });

  it('rejects another owner (403)', async () => {
    const res = await request(app)
      .delete(`/api/v1/branches/${deletableBranchId}`)
      .set('Authorization', `Bearer ${otherOwnerToken}`);

    expect(res.status).toBe(403);
  });

  it('rejects customer role (403)', async () => {
    const res = await request(app)
      .delete(`/api/v1/branches/${deletableBranchId}`)
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
  });

  it('rejects without auth (401)', async () => {
    const res = await request(app)
      .delete(`/api/v1/branches/${deletableBranchId}`);

    expect(res.status).toBe(401);
  });

  it('soft-deletes a branch (sets DELETED status)', async () => {
    const res = await request(app)
      .delete(`/api/v1/branches/${deletableBranchId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.message).toContain('xóa');

    const deleted = await db.branch.findUnique({ where: { id: deletableBranchId } });
    expect(deleted.status).toBe('DELETED');
  });

  it('returns 404 for non-existent branch', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .delete(`/api/v1/branches/${fakeId}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/v1/branches/:id/status', () => {
  it('allows owner to stop and resume an active branch', async () => {
    const branch = await db.branch.create({
      data: {
        ownerId,
        name: 'Sân Toggle Status',
        status: 'ACTIVE',
        defaultPrice: 160000,
        openingHour: new Date('1970-01-01T06:00:00.000Z'),
        closingHour: new Date('1970-01-01T22:00:00.000Z'),
      },
    });

    const stopRes = await request(app)
      .patch(`/api/v1/branches/${branch.id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'INACTIVE' });

    expect(stopRes.status).toBe(200);
    expect(stopRes.body.data.status).toBe('INACTIVE');

    const resumeRes = await request(app)
      .patch(`/api/v1/branches/${branch.id}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'ACTIVE' });

    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.data.status).toBe('ACTIVE');

    await db.branch.delete({ where: { id: branch.id } });
  });
});
