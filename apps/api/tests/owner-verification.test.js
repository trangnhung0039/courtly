import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { createApp } from '../src/app.js';
import { db } from '../src/lib/db.js';
import { redis, connectRedis } from '../src/lib/redis.js';

const app = createApp();

const OWNER_EMAIL = 'owner_verify_test@example.com';
const CUSTOMER_EMAIL = 'owner_verify_customer_helper@example.com';

const VALID_VERIFICATION = {
  owner_name: 'Nguyễn Văn Test',
  phone: '0901234567',
  email: OWNER_EMAIL,
  id_type: 'CCCD',
  id_card_number: '012345678901',
  id_card_issued_date: '2020-01-15',
  id_card_issued_place: 'Công an TP HCM',
  id_card_front_url: 'https://res.cloudinary.com/demo/image/upload/front.jpg',
  id_card_back_url: 'https://res.cloudinary.com/demo/image/upload/back.jpg',
  court_photo_overview: 'https://res.cloudinary.com/demo/image/upload/overview.jpg',
  court_photo_signage: 'https://res.cloudinary.com/demo/image/upload/signage.jpg',
  court_photo_playing: 'https://res.cloudinary.com/demo/image/upload/playing.jpg',
  court_photo_exterior: 'https://res.cloudinary.com/demo/image/upload/exterior.jpg',
  branch_name: 'Sân cầu lông Test',
  address: '123 Đường Test',
  district: 'Quận 1',
  city: 'TP HCM',
  google_maps_link: 'https://www.google.com/maps/place/test',
  agreed_terms: true,
  agreed_accuracy: true,
};

let ownerToken;
let ownerUserId;
let secondOwnerToken;
let secondOwnerUserId;

beforeAll(async () => {
  await connectRedis();

  const passwordHash = await bcrypt.hash('Owner@Pass1', 12);

  const owner = await db.user.create({
    data: {
      fullName: 'Owner Verify Test',
      email: OWNER_EMAIL,
      passwordHash,
      role: 'OWNER',
      status: 'PENDING_VERIFICATION',
      emailVerified: true,
    },
  });
  ownerUserId = owner.id;

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .set('X-Courtly-Client', 'owner')
    .send({ email: OWNER_EMAIL, password: 'Owner@Pass1' });
  ownerToken = loginRes.body.data.access_token;

  const customerHash = await bcrypt.hash('Customer@Pass1', 12);
  await db.user.create({
    data: {
      fullName: 'Customer Helper Test',
      email: CUSTOMER_EMAIL,
      passwordHash: customerHash,
      role: 'CUSTOMER',
      status: 'ACTIVE',
      emailVerified: true,
    },
  });
});

afterAll(async () => {
  const testEmails = [OWNER_EMAIL, CUSTOMER_EMAIL];
  if (secondOwnerUserId) {
    const secondOwner = await db.user.findUnique({ where: { id: secondOwnerUserId } });
    if (secondOwner) testEmails.push(secondOwner.email);
  }

  await db.ownerVerification.deleteMany({
    where: { owner: { email: { in: testEmails } } },
  });
  await db.passwordHistory.deleteMany({
    where: { user: { email: { in: testEmails } } },
  });
  await db.customerTierRecord.deleteMany({
    where: { user: { email: { in: testEmails } } },
  });
  await db.ownerTierRecord.deleteMany({
    where: { user: { email: { in: testEmails } } },
  });
  await db.user.deleteMany({
    where: { email: { in: testEmails } },
  });

  await redis.quit();
  await db.$disconnect();
});

// ─── POST /api/v1/owner/verification ────────────────────

describe('POST /api/v1/owner/verification', () => {
  it('rejects unauthenticated request', async () => {
    const res = await request(app)
      .post('/api/v1/owner/verification')
      .send(VALID_VERIFICATION);

    expect(res.status).toBe(401);
  });

  it('rejects customer role', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'web')
      .send({ email: CUSTOMER_EMAIL, password: 'Customer@Pass1' });

    const customerToken = loginRes.body.data.access_token;

    const res = await request(app)
      .post('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(VALID_VERIFICATION);

    expect(res.status).toBe(403);
  });

  it('rejects invalid body', async () => {
    const res = await request(app)
      .post('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid phone format', async () => {
    const res = await request(app)
      .post('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...VALID_VERIFICATION, phone: '123' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects without agreed_terms', async () => {
    const res = await request(app)
      .post('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ ...VALID_VERIFICATION, agreed_terms: false });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('submits verification successfully', async () => {
    const res = await request(app)
      .post('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(VALID_VERIFICATION);

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.created_at).toBeDefined();
  });

  it('rejects duplicate submission', async () => {
    const res = await request(app)
      .post('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(VALID_VERIFICATION);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ALREADY_SUBMITTED');
  });
});

// ─── GET /api/v1/owner/verification ─────────────────────

describe('GET /api/v1/owner/verification', () => {
  it('returns verification data', async () => {
    const res = await request(app)
      .get('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.owner_name).toBe(VALID_VERIFICATION.owner_name);
    expect(res.body.data.phone).toBe(VALID_VERIFICATION.phone);
    expect(res.body.data.email).toBe(VALID_VERIFICATION.email);
    expect(res.body.data.id_type).toBe(VALID_VERIFICATION.id_type);
    expect(res.body.data.id_card_number).toBe(VALID_VERIFICATION.id_card_number);
    expect(res.body.data.branch_name).toBe(VALID_VERIFICATION.branch_name);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.created_at).toBeDefined();
  });

  it('returns 404 for owner without verification', async () => {
    const secondOwnerHash = await bcrypt.hash('Owner@Pass2', 12);
    const secondOwner = await db.user.create({
      data: {
        fullName: 'Owner No Verify Test',
        email: 'owner_no_verify_test@example.com',
        passwordHash: secondOwnerHash,
        role: 'OWNER',
        status: 'PENDING_VERIFICATION',
        emailVerified: true,
      },
    });
    secondOwnerUserId = secondOwner.id;

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Courtly-Client', 'owner')
      .send({ email: 'owner_no_verify_test@example.com', password: 'Owner@Pass2' });
    secondOwnerToken = loginRes.body.data.access_token;

    const res = await request(app)
      .get('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${secondOwnerToken}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('VERIFICATION_NOT_FOUND');
  });
});

// ─── PUT /api/v1/owner/verification ─────────────────────

describe('PUT /api/v1/owner/verification', () => {
  it('rejects update when status is PENDING', async () => {
    const res = await request(app)
      .put('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(VALID_VERIFICATION);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('REVISION_ONLY');
  });

  it('allows update when REVISION_REQUESTED', async () => {
    await db.ownerVerification.update({
      where: { ownerId: ownerUserId },
      data: { status: 'REVISION_REQUESTED', adminNote: 'Vui lòng cập nhật thông tin' },
    });

    const updatedBody = { ...VALID_VERIFICATION, branch_name: 'Sân cầu lông Test Updated' };

    const res = await request(app)
      .put('/api/v1/owner/verification')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(updatedBody);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.id).toBeDefined();
  });
});
