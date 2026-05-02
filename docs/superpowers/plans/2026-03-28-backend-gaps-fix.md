# Backend Gaps Fix — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all gaps between specs and implementation across 11 backend modules — missing endpoints, path mismatches, background job workers, and notification coverage.

**Architecture:** 5 work packages (WP1-3 independent, WP4 depends on WP3, WP5 depends on WP4). Each WP adds to existing module files following the established controller → service → routes pattern. New modules (report, upload) follow the same structure.

**Tech Stack:** Express.js (ESM), Prisma, BullMQ, Redis, Cloudinary, Zod, vitest + supertest

**Spec:** `docs/superpowers/specs/2026-03-27-backend-gaps-fix-design.md`

---

## File Structure

### New Files
```
apps/api/src/lib/otp.js                              ← Extract OTP logic from auth
apps/api/src/modules/report/report.routes.js          ← Customer reports
apps/api/src/modules/report/report.controller.js
apps/api/src/modules/report/report.service.js
apps/api/src/modules/report/report.validation.js
apps/api/src/modules/upload/upload.routes.js           ← Owner verification uploads
apps/api/src/modules/upload/upload.controller.js
apps/api/src/jobs/workers/booking-expiry.worker.js     ← 7 BullMQ workers
apps/api/src/jobs/workers/loyalty-expiry.worker.js
apps/api/src/jobs/workers/loyalty-warning.worker.js
apps/api/src/jobs/workers/birthday.worker.js
apps/api/src/jobs/workers/customer-tier.worker.js
apps/api/src/jobs/workers/owner-tier.worker.js
apps/api/src/jobs/workers/reputation.worker.js
apps/api/tests/report.test.js
```

### Modified Files
```
apps/api/src/modules/admin/admin.routes.js             ← Path renames
apps/api/src/modules/admin/admin.controller.js         ← Lock schema change
apps/api/src/modules/admin/admin.service.js            ← Lock logic change
apps/api/src/modules/admin/admin-config.routes.js      ← +2 endpoints
apps/api/src/modules/admin/admin-config.controller.js  ← +2 handlers
apps/api/src/modules/admin/admin-config.service.js     ← +1 function
apps/api/src/modules/admin/admin-config.validation.js  ← +1 schema
apps/api/src/modules/owner/owner.routes.js             ← +2 endpoints
apps/api/src/modules/owner/owner.controller.js         ← +2 handlers
apps/api/src/modules/owner/owner.service.js            ← +2 functions
apps/api/src/modules/owner/owner-finance.routes.js     ← +2 endpoints
apps/api/src/modules/owner/owner-finance.controller.js ← +2 handlers
apps/api/src/modules/owner/owner-finance.service.js    ← +2 functions
apps/api/src/modules/owner/owner-tier.routes.js        ← +1 endpoint
apps/api/src/modules/owner/owner-tier.controller.js    ← +1 handler
apps/api/src/modules/owner/owner-tier.service.js       ← +1 function
apps/api/src/modules/loyalty/loyalty.routes.js         ← +1 endpoint
apps/api/src/modules/loyalty/loyalty.controller.js     ← +1 handler
apps/api/src/modules/loyalty/loyalty.service.js        ← +reputation, badges
apps/api/src/modules/auth/auth.service.js              ← Extract OTP to lib
apps/api/src/modules/booking/booking.service.js        ← +notify calls
apps/api/src/modules/payment/payment.service.js        ← +notify calls
apps/api/src/jobs/index.js                             ← Import workers
apps/api/src/app.js                                    ← +report, upload routes
apps/api/tests/admin.test.js                           ← Path updates
apps/api/tests/admin-features.test.js                  ← Path updates
apps/api/tests/owner-features.test.js                  ← +new endpoint tests
```

---

## Task 1: Extract OTP to shared lib

**Files:**
- Create: `apps/api/src/lib/otp.js`
- Modify: `apps/api/src/modules/auth/auth.service.js:22-69`

- [ ] **Step 1: Create `apps/api/src/lib/otp.js`**

Extract `generateOtp`, `verifyOtp`, `sendOtpEmail` from auth.service.js:

```javascript
import crypto from 'node:crypto';
import { redis } from './redis.js';
import { resend } from './resend.js';
import { env } from '../config/env.js';
import { AppError } from './error.js';
import { renderOtpEmail } from '@courtly/email';

const OTP_TTL = 300;
const OTP_MAX_ATTEMPTS = 3;
const OTP_COOLDOWN = 60;

export async function generateOtp(key) {
  const otp = String(crypto.randomInt(100000, 999999));
  await redis.set(`otp:${key}`, otp, { EX: OTP_TTL });
  await redis.del(`otp_attempts:${key}`);
  return otp;
}

export async function verifyOtp(key, otp) {
  const cooldown = await redis.get(`otp_cooldown:${key}`);
  if (cooldown) {
    throw new AppError(
      'Đã nhập sai 3 lần. Vui lòng yêu cầu OTP mới sau 60 giây',
      429, 'OTP_LOCKED',
    );
  }

  const storedOtp = await redis.get(`otp:${key}`);
  if (!storedOtp) {
    throw new AppError(
      'Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại',
      400, 'OTP_EXPIRED',
    );
  }

  const attempts = await redis.incr(`otp_attempts:${key}`);
  await redis.expire(`otp_attempts:${key}`, OTP_TTL);

  if (attempts >= OTP_MAX_ATTEMPTS) {
    await redis.set(`otp_cooldown:${key}`, '1', { EX: OTP_COOLDOWN });
    await redis.del(`otp:${key}`);
    await redis.del(`otp_attempts:${key}`);
    throw new AppError(
      'Đã nhập sai 3 lần. Vui lòng yêu cầu OTP mới sau 60 giây',
      429, 'OTP_LOCKED',
    );
  }

  if (storedOtp !== otp) {
    const remaining = OTP_MAX_ATTEMPTS - attempts;
    throw new AppError(
      `Mã OTP không đúng. Bạn còn ${remaining} lần thử`,
      400, 'OTP_INVALID',
    );
  }

  await redis.del(`otp:${key}`);
  await redis.del(`otp_attempts:${key}`);
}

export async function sendOtpEmail(email, name, otp) {
  const html = await renderOtpEmail({ otp, name });
  await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: email,
    subject: 'Mã xác thực Courtly',
    html,
  });
}
```

- [ ] **Step 2: Update auth.service.js to import from lib**

Replace lines 22-69 with:

```javascript
import { generateOtp, verifyOtp, sendOtpEmail } from '../../lib/otp.js';
```

Remove local `OTP_TTL`, `OTP_MAX_ATTEMPTS`, `OTP_COOLDOWN` imports from auth.constants.js (keep only the ones still used in auth.service.js). Update auth.constants.js if those constants are no longer imported.

- [ ] **Step 3: Run tests to verify no regressions**

Run: `cd /home/eddiesngu/Desktop/Dang/Nhung && pnpm --filter @courtly/api test`
Expected: All 195 tests pass

- [ ] **Step 4: Lint**

Run: `pnpm --filter @courtly/api lint`
Expected: 0 warnings, 0 errors

---

## Task 2: Admin Path Alignment (WP1)

**Files:**
- Modify: `apps/api/src/modules/admin/admin.routes.js`
- Modify: `apps/api/src/modules/admin/admin.controller.js`
- Modify: `apps/api/src/modules/admin/admin.service.js:514-540`
- Modify: `apps/api/tests/admin.test.js`
- Modify: `apps/api/tests/admin-features.test.js`

- [ ] **Step 1: Rename routes in admin.routes.js**

Replace lines 15-48:

```javascript
// Approvals
adminRoutes.get('/approvals/owners', ctrl.listOwnerVerifications);
adminRoutes.get('/approvals/owners/:id', ctrl.getOwnerVerification);
adminRoutes.post(
  '/approvals/owners/:id',
  validate({ body: approvalActionSchema }),
  ctrl.reviewOwnerVerification,
);

adminRoutes.get('/approvals/branches', ctrl.listBranches);
adminRoutes.get('/approvals/branches/:id', ctrl.getBranch);
adminRoutes.post(
  '/approvals/branches/:id',
  validate({ body: approvalActionSchema }),
  ctrl.reviewBranch,
);

adminRoutes.get('/approvals/bank-accounts', ctrl.listBankAccounts);
adminRoutes.get('/approvals/bank-accounts/:id', ctrl.getBankAccount);
adminRoutes.post(
  '/approvals/bank-accounts/:id',
  validate({ body: approvalActionSchema }),
  ctrl.reviewBankAccount,
);

// Users
adminRoutes.get('/customers', ctrl.listCustomers);
adminRoutes.get('/customers/:id', ctrl.getCustomer);
adminRoutes.patch(
  '/customers/:id/lock',
  validate({ body: customerLockSchema }),
  ctrl.lockCustomer,
);

adminRoutes.get('/owners', ctrl.listOwners);
adminRoutes.get('/owners/:id', ctrl.getOwner);
```

Update import to use `customerLockSchema` instead of `customerStatusSchema`. Create `customerLockSchema` in shared validation or inline:

```javascript
import { z } from 'zod';
const customerLockSchema = z.object({
  action: z.enum(['lock', 'unlock']),
  reason: z.string().min(1).optional(),
}).refine(
  (d) => d.action !== 'lock' || (d.reason && d.reason.length > 0),
  { message: 'Vui lòng nhập lý do khóa tài khoản', path: ['reason'] },
);
```

- [ ] **Step 2: Update admin.service.js lock logic**

Rename `updateUserStatus` to `lockUser` and change it to accept `{action, reason}`:

```javascript
export async function lockUser(id, expectedRole, { action, reason }) {
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.role !== expectedRole) {
    throw new AppError('Không tìm thấy người dùng', 404, 'NOT_FOUND');
  }

  const status = action === 'lock' ? 'LOCKED' : 'ACTIVE';
  const lockReason = action === 'lock' ? reason : null;

  await db.user.update({
    where: { id },
    data: { status, lockReason },
  });

  return { id, status, lock_reason: lockReason };
}
```

- [ ] **Step 3: Update admin.controller.js**

Rename `updateCustomerStatus` to `lockCustomer`, call `adminService.lockUser(id, 'CUSTOMER', req.body)`.

- [ ] **Step 4: Update test files**

In `tests/admin.test.js` and `tests/admin-features.test.js`:
- Replace all `/users/customers` → `/customers`
- Replace all `/users/owners` → `/owners`
- Replace all `/approvals/banks` → `/approvals/bank-accounts`
- Replace all `/approvals/owners/:id/review` → `/approvals/owners/:id`
- Replace all `/approvals/branches/:id/review` → `/approvals/branches/:id`
- Replace all `/approvals/banks/:id/review` → `/approvals/bank-accounts/:id`
- Update lock test body from `{status, reason}` to `{action, reason}`

- [ ] **Step 5: Run tests**

Run: `pnpm --filter @courtly/api test`
Expected: All tests pass

---

## Task 3: Admin Missing Endpoints (WP1)

**Files:**
- Modify: `apps/api/src/modules/admin/admin-config.routes.js`
- Modify: `apps/api/src/modules/admin/admin-config.controller.js`
- Modify: `apps/api/src/modules/admin/admin-config.service.js`
- Modify: `apps/api/src/modules/admin/admin-config.validation.js`

- [ ] **Step 1: Add revenue export endpoint**

In admin-config.routes.js, add after line 24:

```javascript
adminConfigRoutes.get('/revenue/export', ctrl.exportRevenue);
```

In admin-config.controller.js:

```javascript
export async function exportRevenue(req, res, next) {
  try {
    const data = await configService.queueRevenueExport(req.user.sub, req.query);
    res.status(202).json({ data });
  } catch (err) {
    next(err);
  }
}
```

In admin-config.service.js:

```javascript
import { exportQueue } from '../../jobs/index.js';

export async function queueRevenueExport(adminId, query) {
  await exportQueue.add('revenue-export', { adminId, ...query });
  return { message: 'Đang xử lý, sẽ gửi thông báo khi hoàn tất' };
}
```

- [ ] **Step 2: Add fee calculate endpoint**

In admin-config.routes.js, add after fee config PATCH:

```javascript
adminConfigRoutes.post(
  '/config/fees/calculate',
  validate({ body: feeCalculateBodySchema }),
  ctrl.calculateFees,
);
```

Add `feeCalculateBodySchema` to admin-config.validation.js:

```javascript
export const feeCalculateBodySchema = z.object({
  estimated_revenue: z.number().int().min(0),
  plan: z.enum(['STARTER', 'PARTNER', 'PREMIUM', 'ELITE']),
});
```

In admin-config.controller.js:

```javascript
export async function calculateFees(req, res, next) {
  try {
    const { calculateFees: calc } = await import(
      '../owner/owner-finance.service.js'
    );
    const data = calc(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 3: Run tests + lint**

Run: `pnpm --filter @courtly/api test && pnpm --filter @courtly/api lint`
Expected: All pass

---

## Task 4: Owner Verification Endpoints (WP2)

**Files:**
- Modify: `apps/api/src/modules/owner/owner.routes.js`
- Modify: `apps/api/src/modules/owner/owner.controller.js`
- Modify: `apps/api/src/modules/owner/owner.service.js`

- [ ] **Step 1: Add verify-phone endpoint**

In owner.routes.js, add after line 19:

```javascript
ownerRoutes.get('/verification/status', ctrl.getVerificationStatus);
ownerRoutes.post('/verification/verify-phone', ctrl.verifyPhone);
```

In owner.service.js:

```javascript
import { generateOtp, sendOtpEmail } from '../../lib/otp.js';

export async function getVerificationStatus(userId) {
  const v = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
    select: { status: true, adminNote: true, createdAt: true, reviewedAt: true },
  });
  if (!v) return { status: null };
  return {
    status: v.status,
    admin_note: v.adminNote,
    created_at: v.createdAt.toISOString(),
    reviewed_at: v.reviewedAt?.toISOString() ?? null,
  };
}

export async function verifyPhone(userId, { phone }) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('Không tìm thấy tài khoản', 404, 'NOT_FOUND');

  const otp = await generateOtp(`phone:${phone}`);
  await sendOtpEmail(user.email, user.fullName, otp);

  return { message: 'Mã OTP đã được gửi đến email' };
}
```

In owner.controller.js, add handlers:

```javascript
export async function getVerificationStatus(req, res, next) {
  try {
    const data = await ownerService.getVerificationStatus(req.user.sub);
    res.json({ data });
  } catch (err) { next(err); }
}

export async function verifyPhone(req, res, next) {
  try {
    const data = await ownerService.verifyPhone(req.user.sub, req.body);
    res.json({ data });
  } catch (err) { next(err); }
}
```

- [ ] **Step 2: Run tests**

Run: `pnpm --filter @courtly/api test`
Expected: All pass

---

## Task 5: Owner Finance + Tier Missing Endpoints (WP2)

**Files:**
- Modify: `apps/api/src/modules/owner/owner-finance.routes.js`
- Modify: `apps/api/src/modules/owner/owner-finance.controller.js`
- Modify: `apps/api/src/modules/owner/owner-finance.service.js`
- Modify: `apps/api/src/modules/owner/owner-tier.routes.js`
- Modify: `apps/api/src/modules/owner/owner-tier.controller.js`
- Modify: `apps/api/src/modules/owner/owner-tier.service.js`

- [ ] **Step 1: Add fee upgrade endpoint**

In owner-finance.routes.js, add:

```javascript
ownerFinanceRoutes.post('/fees/upgrade', ctrl.upgradePlan);
ownerFinanceRoutes.get('/fees/history', ctrl.getFeeHistory);
```

In owner-finance.service.js, add:

```javascript
export async function upgradePlan(userId, { plan }) {
  const tierRecord = await db.ownerTierRecord.findUnique({
    where: { userId },
  });
  if (tierRecord?.subscriptionPlan === plan) {
    throw new AppError('Bạn đang sử dụng gói này', 400, 'SAME_PLAN');
  }

  const planConfig = FEE_PLANS[plan];
  if (!planConfig) {
    throw new AppError('Gói không hợp lệ', 400, 'INVALID_PLAN');
  }

  // PayOS integration placeholder
  return {
    plan,
    monthly_fee: planConfig.monthlyFee,
    payment_url: null,
    message: planConfig.monthlyFee === 0
      ? 'Đã chuyển sang gói Starter'
      : 'Chức năng thanh toán đang được phát triển',
  };
}

export async function getFeeHistory(userId, { page = 1, limit = 20 }) {
  // Subscription payment history — returns empty until PayOS subscription is implemented
  return [];
}
```

- [ ] **Step 2: Add tier history endpoint**

In owner-tier.routes.js, add after line 19:

```javascript
ownerTierRoutes.get('/tier/history', ctrl.getTierHistory);
```

In owner-tier.service.js, add:

```javascript
export async function getTierHistory(userId) {
  const record = await db.ownerTierRecord.findUnique({
    where: { userId },
  });
  if (!record) return [];

  const now = new Date();
  return [{
    month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    tier: record.tier,
    bookings: record.monthlyBookings,
    rating: Number(record.avgRating),
    change: null,
  }];
}
```

- [ ] **Step 3: Run tests + lint**

Run: `pnpm --filter @courtly/api test && pnpm --filter @courtly/api lint`

---

## Task 6: Upload Endpoints (WP2)

**Files:**
- Create: `apps/api/src/modules/upload/upload.routes.js`
- Create: `apps/api/src/modules/upload/upload.controller.js`
- Modify: `apps/api/src/app.js`

- [ ] **Step 1: Create upload module**

`apps/api/src/modules/upload/upload.controller.js`:

```javascript
import { cloudinary } from '../../lib/cloudinary.js';
import { AppError } from '../../lib/error.js';

async function uploadToCloudinary(buffer, mimetype, folder) {
  const ext = mimetype === 'image/png' ? 'png' : 'jpg';
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, format: ext },
      (error, result) => (error ? reject(error) : resolve(result)),
    );
    stream.end(buffer);
  });
}

export async function uploadIdCard(req, res, next) {
  try {
    if (!req.file) {
      throw new AppError('Vui lòng chọn file ảnh', 400, 'INVALID_FILE');
    }
    const folder = `courtly/verifications/${req.user.sub}/id-card`;
    const result = await uploadToCloudinary(
      req.file.buffer, req.file.mimetype, folder,
    );
    res.json({ data: { url: result.secure_url } });
  } catch (err) { next(err); }
}

export async function uploadCourtPhotos(req, res, next) {
  try {
    if (!req.files || req.files.length === 0) {
      throw new AppError('Vui lòng chọn ít nhất 1 ảnh', 400, 'INVALID_FILE');
    }
    const folder = `courtly/verifications/${req.user.sub}/court-photos`;
    const urls = await Promise.all(
      req.files.map((f) => uploadToCloudinary(f.buffer, f.mimetype, folder)
        .then((r) => r.secure_url)),
    );
    res.json({ data: { urls } });
  } catch (err) { next(err); }
}
```

`apps/api/src/modules/upload/upload.routes.js`:

```javascript
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import multer from 'multer';
import { AppError } from '../../lib/error.js';
import * as ctrl from './upload.controller.js';

const ALLOWED = ['image/jpeg', 'image/png', 'image/jpg'];
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_, file, cb) {
    if (ALLOWED.includes(file.mimetype)) cb(null, true);
    else cb(new AppError('Chỉ chấp nhận file JPG/PNG', 400, 'INVALID_FILE'));
  },
});

export const uploadRoutes = Router();

uploadRoutes.use(authenticate);
uploadRoutes.use(authorize('OWNER'));

uploadRoutes.post('/id-card', upload.single('file'), ctrl.uploadIdCard);
uploadRoutes.post('/court-photos', upload.array('files', 4), ctrl.uploadCourtPhotos);
```

- [ ] **Step 2: Register in app.js**

Add import and mount:

```javascript
import { uploadRoutes } from './modules/upload/upload.routes.js';
// ...
app.use('/api/v1/upload', uploadRoutes);
```

- [ ] **Step 3: Run tests + lint**

Run: `pnpm --filter @courtly/api test && pnpm --filter @courtly/api lint`

---

## Task 7: Reports Module (WP3)

**Files:**
- Create: `apps/api/src/modules/report/report.routes.js`
- Create: `apps/api/src/modules/report/report.controller.js`
- Create: `apps/api/src/modules/report/report.service.js`
- Create: `apps/api/src/modules/report/report.validation.js`
- Create: `apps/api/tests/report.test.js`
- Modify: `apps/api/src/app.js`

- [ ] **Step 1: Create report.validation.js**

```javascript
import { z } from 'zod';

export const createReportSchema = z.object({
  branch_id: z.string().uuid(),
  reason: z.enum(['WRONG_INFO', 'LOW_QUALITY', 'INAPPROPRIATE', 'OTHER']),
  description: z.string().max(1000).optional(),
});
```

- [ ] **Step 2: Create report.service.js**

```javascript
import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';
import { notify } from '../notification/notification.service.js';

export async function createReport(customerId, body) {
  const branch = await db.branch.findUnique({
    where: { id: body.branch_id },
    select: { id: true, status: true },
  });
  if (!branch || branch.status !== 'ACTIVE') {
    throw new AppError('Cơ sở không tồn tại hoặc không hoạt động', 404, 'NOT_FOUND');
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayCount = await db.report.count({
    where: {
      customerId,
      createdAt: { gte: today },
    },
  });
  if (todayCount >= 3) {
    throw new AppError('Bạn đã gửi tối đa 3 báo cáo trong ngày', 429, 'REPORT_LIMIT');
  }

  const report = await db.report.create({
    data: {
      branchId: body.branch_id,
      customerId,
      reason: body.reason,
      description: body.description,
    },
  });

  // Notify all admins
  const admins = await db.user.findMany({
    where: { role: 'ADMIN' },
    select: { id: true },
  });
  for (const admin of admins) {
    await notify({
      userId: admin.id,
      type: 'REPORT_NEW',
      title: 'Báo cáo vi phạm mới',
      message: `Có báo cáo mới cho cơ sở`,
      data: { reportId: report.id, branchId: body.branch_id },
    });
  }

  return { id: report.id, status: report.status };
}
```

- [ ] **Step 3: Create report.controller.js**

```javascript
import * as reportService from './report.service.js';

export async function createReport(req, res, next) {
  try {
    const data = await reportService.createReport(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) { next(err); }
}
```

- [ ] **Step 4: Create report.routes.js**

```javascript
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { createReportSchema } from './report.validation.js';
import * as ctrl from './report.controller.js';

export const reportRoutes = Router();

reportRoutes.use(authenticate);
reportRoutes.use(authorize('CUSTOMER'));

reportRoutes.post('/', validate({ body: createReportSchema }), ctrl.createReport);
```

- [ ] **Step 5: Register in app.js**

```javascript
import { reportRoutes } from './modules/report/report.routes.js';
// ...
app.use('/api/v1/reports', reportRoutes);
```

- [ ] **Step 6: Write tests (tests/report.test.js)**

Test: create report (201), rate limit 3/day (429), invalid branch (404), auth required (401), wrong role (403).

- [ ] **Step 7: Run tests + lint**

Run: `pnpm --filter @courtly/api test && pnpm --filter @courtly/api lint`

---

## Task 8: Loyalty Reputation + Badges (WP3)

**Files:**
- Modify: `apps/api/src/modules/loyalty/loyalty.routes.js`
- Modify: `apps/api/src/modules/loyalty/loyalty.controller.js`
- Modify: `apps/api/src/modules/loyalty/loyalty.service.js`

- [ ] **Step 1: Add reputation endpoint to routes**

In loyalty.routes.js, add after line 13:

```javascript
loyaltyRoutes.get('/me/reputation', ctrl.getReputation);
```

- [ ] **Step 2: Add service logic**

In loyalty.service.js, add:

```javascript
export function calculateBadges(tierRecord) {
  const badges = [];
  if (tierRecord.reputationScore >= 90) badges.push('trusted');
  if (tierRecord.totalCompleted >= 50) badges.push('frequent');
  if (tierRecord.tier === 'PLATINUM') badges.push('vip');
  return badges;
}

export async function getReputation(userId) {
  const record = await db.customerTierRecord.findUnique({
    where: { userId },
  });
  if (!record) {
    throw new AppError('Không tìm thấy thông tin', 404, 'NOT_FOUND');
  }

  const badges = calculateBadges(record);

  return {
    reputation_score: record.reputationScore,
    on_time_rate: Number(record.onTimeRate),
    cancellation_rate: Number(record.cancellationRate),
    total_completed: record.totalCompleted,
    total_reviews: record.totalReviews,
    badges,
  };
}
```

- [ ] **Step 3: Add controller handler**

In loyalty.controller.js, add:

```javascript
export async function getReputation(req, res, next) {
  try {
    const data = await loyaltyService.getReputation(req.user.sub);
    res.json({ data });
  } catch (err) { next(err); }
}
```

- [ ] **Step 4: Run tests + lint**

Run: `pnpm --filter @courtly/api test && pnpm --filter @courtly/api lint`

---

## Task 9: Background Job Workers (WP4)

**Files:**
- Create: `apps/api/src/jobs/workers/booking-expiry.worker.js`
- Create: `apps/api/src/jobs/workers/loyalty-expiry.worker.js`
- Create: `apps/api/src/jobs/workers/loyalty-warning.worker.js`
- Create: `apps/api/src/jobs/workers/birthday.worker.js`
- Create: `apps/api/src/jobs/workers/customer-tier.worker.js`
- Create: `apps/api/src/jobs/workers/owner-tier.worker.js`
- Create: `apps/api/src/jobs/workers/reputation.worker.js`
- Modify: `apps/api/src/jobs/index.js`

- [ ] **Step 1: Create booking-expiry.worker.js**

```javascript
import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { env } from '../../config/env.js';

export function startBookingExpiryWorker() {
  return new Worker('booking', async () => {
    const expired = await db.booking.findMany({
      where: {
        status: 'PENDING',
        expiresAt: { lt: new Date() },
      },
      select: { id: true, courtId: true, date: true, startTime: true },
    });

    for (const b of expired) {
      await db.booking.update({
        where: { id: b.id },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      });

      const dateStr = b.date?.toISOString().split('T')[0];
      const timeStr = b.startTime?.toISOString().substring(11, 16);
      if (dateStr && timeStr) {
        await redis.del(`booking_lock:${b.courtId}:${dateStr}:${timeStr}`);
      }
    }

    if (expired.length > 0) {
      console.log(`Expired ${expired.length} booking(s)`);
    }
  }, { connection: { url: env.REDIS_URL } });
}
```

- [ ] **Step 2: Create loyalty-expiry.worker.js**

```javascript
import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { env } from '../../config/env.js';
import { notify } from '../../modules/notification/notification.service.js';

export function startLoyaltyExpiryWorker() {
  return new Worker('loyalty', async (job) => {
    if (job.name !== 'check-expiry') return;

    const now = new Date();
    const expiredLogs = await db.loyaltyPointsLog.findMany({
      where: {
        points: { gt: 0 },
        expiresAt: { lt: now },
      },
      select: { id: true, userId: true, points: true },
    });

    for (const log of expiredLogs) {
      await db.$transaction([
        db.loyaltyPointsLog.create({
          data: {
            userId: log.userId,
            points: -log.points,
            source: 'EXPIRED',
            note: `Hết hạn từ log #${log.id}`,
          },
        }),
        db.loyaltyPointsLog.update({
          where: { id: log.id },
          data: { expiresAt: null },
        }),
        db.customerTierRecord.update({
          where: { userId: log.userId },
          data: { activePoints: { decrement: log.points } },
        }),
      ]);

      await notify({
        userId: log.userId,
        type: 'POINTS_EXPIRED',
        title: 'Điểm đã hết hạn',
        message: `${log.points} điểm đã hết hạn`,
        data: { points: log.points },
      });
    }
  }, { connection: { url: env.REDIS_URL } });
}
```

- [ ] **Step 3: Create loyalty-warning.worker.js**

```javascript
import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { env } from '../../config/env.js';
import { notify } from '../../modules/notification/notification.service.js';

export function startLoyaltyWarningWorker() {
  return new Worker('loyalty', async (job) => {
    if (job.name !== 'expiry-warning') return;

    const warningDate = new Date();
    warningDate.setDate(warningDate.getDate() + 30);

    const expiring = await db.loyaltyPointsLog.groupBy({
      by: ['userId'],
      where: {
        points: { gt: 0 },
        expiresAt: { gt: new Date(), lt: warningDate },
      },
      _sum: { points: true },
    });

    for (const entry of expiring) {
      await notify({
        userId: entry.userId,
        type: 'POINTS_EXPIRING',
        title: 'Điểm sắp hết hạn',
        message: `${entry._sum.points} điểm sẽ hết hạn trong 30 ngày`,
        data: { points: entry._sum.points },
      });
    }
  }, { connection: { url: env.REDIS_URL } });
}
```

- [ ] **Step 4: Create birthday.worker.js**

```javascript
import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { env } from '../../config/env.js';
import { notify } from '../../modules/notification/notification.service.js';

export function startBirthdayWorker() {
  return new Worker('loyalty', async (job) => {
    if (job.name !== 'birthday') return;

    const now = new Date();
    const month = now.getMonth() + 1;
    const day = now.getDate();

    const users = await db.user.findMany({
      where: {
        role: 'CUSTOMER',
        status: 'ACTIVE',
        dateOfBirth: { not: null },
      },
      select: { id: true, dateOfBirth: true, customerTierRecord: true },
    });

    for (const u of users) {
      const dob = u.dateOfBirth;
      if (dob.getMonth() + 1 !== month || dob.getDate() !== day) continue;

      const tier = u.customerTierRecord?.tier ?? 'BRONZE';
      let base = 100;
      if (tier === 'GOLD') base *= 2;
      if (tier === 'PLATINUM') base *= 3;

      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + 12);

      await db.$transaction([
        db.loyaltyPointsLog.create({
          data: {
            userId: u.id,
            points: base,
            source: 'BIRTHDAY',
            note: `Chúc mừng sinh nhật! +${base} điểm`,
            expiresAt,
          },
        }),
        db.customerTierRecord.update({
          where: { userId: u.id },
          data: {
            activePoints: { increment: base },
            totalPoints: { increment: base },
          },
        }),
      ]);

      await notify({
        userId: u.id,
        type: 'BIRTHDAY',
        title: 'Chúc mừng sinh nhật!',
        message: `Bạn nhận được ${base} điểm thưởng sinh nhật`,
        data: { points: base },
      });
    }
  }, { connection: { url: env.REDIS_URL } });
}
```

- [ ] **Step 5: Create customer-tier.worker.js**

```javascript
import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { env } from '../../config/env.js';
import { notify } from '../../modules/notification/notification.service.js';

const THRESHOLDS = [
  { tier: 'PLATINUM', min: 5000 },
  { tier: 'GOLD', min: 2500 },
  { tier: 'SILVER', min: 1000 },
  { tier: 'BRONZE', min: 0 },
];

function tierFromPoints(totalPoints) {
  for (const t of THRESHOLDS) {
    if (totalPoints >= t.min) return t.tier;
  }
  return 'BRONZE';
}

export function startCustomerTierWorker() {
  return new Worker('tier', async (job) => {
    if (job.name !== 'customer-recalculate') return;

    const records = await db.customerTierRecord.findMany({
      select: { userId: true, tier: true, totalPoints: true },
    });

    for (const r of records) {
      const newTier = tierFromPoints(r.totalPoints);
      if (newTier !== r.tier) {
        await db.customerTierRecord.update({
          where: { userId: r.userId },
          data: { tier: newTier },
        });
        await notify({
          userId: r.userId,
          type: 'TIER_CHANGE',
          title: newTier > r.tier ? 'Chúc mừng lên hạng!' : 'Thay đổi hạng',
          message: `Hạng của bạn đã thay đổi: ${r.tier} → ${newTier}`,
          data: { oldTier: r.tier, newTier },
        });
      }
    }
  }, { connection: { url: env.REDIS_URL } });
}
```

- [ ] **Step 6: Create owner-tier.worker.js**

```javascript
import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { env } from '../../config/env.js';
import { notify } from '../../modules/notification/notification.service.js';

const OWNER_THRESHOLDS = [
  { tier: 'ELITE', minBookings: 600, minRating: 4.6 },
  { tier: 'PREMIUM', minBookings: 300, minRating: 4.3 },
  { tier: 'PARTNER', minBookings: 100, minRating: 4.0 },
  { tier: 'STARTER', minBookings: 0, minRating: 0 },
];

export function startOwnerTierWorker() {
  return new Worker('tier', async (job) => {
    if (job.name !== 'owner-recalculate') return;

    const records = await db.ownerTierRecord.findMany({
      select: {
        userId: true, tier: true,
        monthlyBookings: true, avgRating: true, isGraceMonth: true,
      },
    });

    for (const r of records) {
      let newTier = 'STARTER';
      for (const t of OWNER_THRESHOLDS) {
        if (r.monthlyBookings >= t.minBookings
            && Number(r.avgRating) >= t.minRating) {
          newTier = t.tier;
          break;
        }
      }

      if (newTier !== r.tier) {
        const isDowngrade = OWNER_THRESHOLDS.findIndex((t) => t.tier === newTier)
          > OWNER_THRESHOLDS.findIndex((t) => t.tier === r.tier);

        if (isDowngrade && !r.isGraceMonth) {
          await db.ownerTierRecord.update({
            where: { userId: r.userId },
            data: { isGraceMonth: true },
          });
        } else {
          await db.ownerTierRecord.update({
            where: { userId: r.userId },
            data: { tier: newTier, isGraceMonth: false },
          });
          await notify({
            userId: r.userId,
            type: 'TIER_CHANGE',
            title: isDowngrade ? 'Hạng đã thay đổi' : 'Chúc mừng lên hạng!',
            message: `Hạng của bạn: ${r.tier} → ${newTier}`,
            data: { oldTier: r.tier, newTier },
          });
        }
      }
    }
  }, { connection: { url: env.REDIS_URL } });
}
```

- [ ] **Step 7: Create reputation.worker.js**

```javascript
import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { env } from '../../config/env.js';
import { calculateBadges } from '../../modules/loyalty/loyalty.service.js';

export function startReputationWorker() {
  return new Worker('booking', async (job) => {
    if (job.name !== 'recalculate-reputation') return;

    const { userId } = job.data;
    const bookings = await db.booking.groupBy({
      by: ['status'],
      where: { customerId: userId },
      _count: true,
    });

    const counts = {};
    for (const b of bookings) counts[b.status] = b._count;

    const completed = counts.COMPLETED || 0;
    const cancelled = counts.CANCELLED || 0;
    const total = completed + cancelled + (counts.CONFIRMED || 0);

    const cancellationRate = total > 0
      ? Math.round(cancelled / total * 10000) / 100 : 0;
    const onTimeRate = total > 0
      ? Math.round(completed / total * 10000) / 100 : 100;
    const reputationScore = Math.max(0, Math.min(100,
      Math.round(100 - cancellationRate * 5)));

    const record = await db.customerTierRecord.update({
      where: { userId },
      data: {
        cancellationRate,
        onTimeRate,
        reputationScore,
        totalCompleted: completed,
      },
    });

    const badges = calculateBadges(record);
    await db.customerTierRecord.update({
      where: { userId },
      data: { badges },
    });
  }, { connection: { url: env.REDIS_URL } });
}
```

- [ ] **Step 8: Update jobs/index.js to start workers**

Add at the bottom of `initJobs()`:

```javascript
import { startBookingExpiryWorker } from './workers/booking-expiry.worker.js';
import { startLoyaltyExpiryWorker } from './workers/loyalty-expiry.worker.js';
import { startLoyaltyWarningWorker } from './workers/loyalty-warning.worker.js';
import { startBirthdayWorker } from './workers/birthday.worker.js';
import { startCustomerTierWorker } from './workers/customer-tier.worker.js';
import { startOwnerTierWorker } from './workers/owner-tier.worker.js';
import { startReputationWorker } from './workers/reputation.worker.js';

// Add to initJobs():
startBookingExpiryWorker();
startLoyaltyExpiryWorker();
startLoyaltyWarningWorker();
startBirthdayWorker();
startCustomerTierWorker();
startOwnerTierWorker();
startReputationWorker();
```

- [ ] **Step 9: Run lint**

Run: `pnpm --filter @courtly/api lint`

---

## Task 10: Notification Type Coverage (WP5)

**Files:**
- Modify: `apps/api/src/modules/booking/booking.service.js`
- Modify: `apps/api/src/modules/payment/payment.service.js`
- Modify: `apps/api/src/modules/admin/admin.service.js`

- [ ] **Step 1: Add notify calls to booking.service.js**

In `cancelBooking`, after status update:

```javascript
import { notify } from '../notification/notification.service.js';
import { bookingQueue } from '../../jobs/index.js';

// After cancel:
const branch = await db.branch.findUnique({
  where: { id: booking.branchId },
  select: { ownerId: true },
});
if (branch && booking.status === 'CONFIRMED') {
  await notify({
    userId: branch.ownerId,
    type: 'BOOKING_CANCELLED',
    title: 'Booking đã bị hủy',
    message: `Booking #${booking.id.slice(0, 8)} đã bị hủy`,
    data: { bookingId: booking.id },
  });
}

// Queue reputation recalculation
await bookingQueue.add('recalculate-reputation', { userId: customerId });
```

- [ ] **Step 2: Add notify calls to admin.service.js**

In `reviewOwnerVerification` (after approve/reject):

```javascript
import { notify } from '../notification/notification.service.js';

// After each action:
await notify({
  userId: verification.ownerId,
  type: 'APPROVAL_RESULT',
  title: action === 'approve' ? 'Hồ sơ được duyệt' : 'Kết quả xét duyệt',
  message: action === 'approve'
    ? 'Hồ sơ xác minh đã được phê duyệt'
    : `Hồ sơ xác minh: ${action}. ${note || ''}`,
  data: { action, verificationId },
});
```

In `lockUser` (after lock):

```javascript
if (action === 'lock') {
  await notify({
    userId: id,
    type: 'ACCOUNT_LOCKED',
    title: 'Tài khoản bị khóa',
    message: `Tài khoản bị khóa: ${reason}`,
    data: { reason },
  });
}
```

- [ ] **Step 3: Verify existing notify calls in payment webhook**

Check payment.service.js webhook handler already has `PAYMENT_CONFIRMED`, `BOOKING_NEW`, `POINTS_EARNED` notifications. If any are missing, add them.

- [ ] **Step 4: Run full test suite + lint**

Run: `pnpm --filter @courtly/api test && pnpm --filter @courtly/api lint`
Expected: All pass, 0 errors

---

## Task 11: Final Verification

- [ ] **Step 1: Run full test suite**

```bash
cd /home/eddiesngu/Desktop/Dang/Nhung
pnpm --filter @courtly/api test
pnpm --filter @courtly/api lint
```

- [ ] **Step 2: Verify endpoint count**

Run a grep to count all registered routes and compare against spec totals.

- [ ] **Step 3: Update .backend-progress**

Mark all gaps as fixed.
