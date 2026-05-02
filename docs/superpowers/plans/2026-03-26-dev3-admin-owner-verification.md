# Dev 3 — Admin Shell + Owner Verification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build owner verification submission, admin approval workflow, admin dashboard shell, and user management.

**Architecture:** Backend-first — shared constants/validation → email templates → owner module (3 endpoints) → admin module (9 endpoints) → owner frontend (verification wizard + status) → admin frontend (shell + approvals + user management). Each module follows the existing routes → controller → service pattern with Zod validation.

**Tech Stack:** Express.js (ESM), Prisma, Zod, React Email, Next.js 15, Tailwind CSS 4, Zustand, Phosphor Icons

**Spec:** `docs/superpowers/specs/2026-03-26-dev3-admin-owner-verification-design.md`

---

## File Map

### Shared Package (`packages/shared/`)

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/constants/id-type.js` | CCCD, BUSINESS_LICENSE |
| Create | `src/constants/bank-account-status.js` | PENDING, VERIFIED, REJECTED |
| Create | `src/constants/admin-action.js` | APPROVE, REJECT, REQUEST_REVISION |
| Modify | `src/constants/tiers.js` | Add Object.freeze to existing VERIFICATION_STATUS, BRANCH_STATUS |
| Modify | `src/constants/index.js` | Re-export new constants |
| Create | `src/validation/owner.js` | verificationSubmissionSchema |
| Create | `src/validation/admin.js` | approvalActionSchema, customerStatusSchema |
| Modify | `src/validation/index.js` | Re-export new schemas |

### Backend (`apps/api/`)

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `prisma/schema.prisma` | Add updatedAt to OwnerVerification, expand id_card_number VarChar |
| Modify | `src/modules/owner/owner.routes.js` | 3 routes: POST/GET/PUT verification |
| Create | `src/modules/owner/owner.controller.js` | Request handling for owner endpoints |
| Create | `src/modules/owner/owner.service.js` | Verification CRUD business logic |
| Modify | `src/modules/admin/admin.routes.js` | 9 routes: dashboard, approvals, users |
| Create | `src/modules/admin/admin.controller.js` | Request handling for admin endpoints |
| Create | `src/modules/admin/admin.service.js` | Approval workflow + user management logic |

### Email (`packages/email/`)

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/templates/verification-approved.js` | Approval email template |
| Create | `src/templates/verification-rejected.js` | Rejection email template |
| Create | `src/templates/verification-revision.js` | Revision request email template |
| Modify | `src/index.js` | Export 3 new render functions |

### Owner Frontend (`apps/owner/`)

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/stores/verification-store.ts` | Wizard form data + step state |
| Modify | `src/app/(main)/layout.tsx` | Add header with logo + logout for authenticated pages |
| Create | `src/app/(main)/verification/page.tsx` | 4-step verification wizard |
| Create | `src/app/(main)/verification/status/page.tsx` | Verification status display |
| Create | `src/components/step-indicator.tsx` | Horizontal stepper (4 steps) |
| Create | `src/components/photo-uploader.tsx` | Image upload with preview |

### Admin Frontend (`apps/admin/`)

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/stores/sidebar-store.ts` | Sidebar collapsed state |
| Create | `src/components/admin-sidebar.tsx` | Glassmorphism sidebar navigation |
| Create | `src/components/data-table.tsx` | Reusable table with pagination/search/filters |
| Create | `src/components/status-badge.tsx` | Status → color/label mapping |
| Create | `src/components/confirm-dialog.tsx` | Confirmation modal |
| Create | `src/components/dashboard-card.tsx` | Metric card (icon + count + label) |
| Create | `src/app/(main)/layout.tsx` | AdminLayout (sidebar + content) |
| Create | `src/app/(main)/dashboard/page.tsx` | Dashboard with pending counts |
| Create | `src/app/(main)/approvals/owners/page.tsx` | Verification list table |
| Create | `src/app/(main)/approvals/owners/[id]/page.tsx` | Verification detail + review actions |
| Create | `src/app/(main)/users/customers/page.tsx` | Customer list |
| Create | `src/app/(main)/users/customers/[id]/page.tsx` | Customer detail + lock/unlock |
| Create | `src/app/(main)/users/owners/page.tsx` | Owner list |
| Create | `src/app/(main)/users/owners/[id]/page.tsx` | Owner detail |

---

## Task 1: Shared Constants

**Files:**
- Create: `packages/shared/src/constants/id-type.js`
- Create: `packages/shared/src/constants/bank-account-status.js`
- Create: `packages/shared/src/constants/admin-action.js`
- Modify: `packages/shared/src/constants/tiers.js` (add Object.freeze to existing exports)
- Modify: `packages/shared/src/constants/index.js`

**Note:** `VERIFICATION_STATUS` and `BRANCH_STATUS` already exist in `tiers.js`. Do NOT create duplicate files. Only add `Object.freeze()` to those existing exports.

- [ ] **Step 1: Update tiers.js — add Object.freeze to existing exports**

Wrap the existing `BRANCH_STATUS` and `VERIFICATION_STATUS` objects with `Object.freeze()`. Also freeze `CUSTOMER_TIER` and `OWNER_TIER` for consistency.

- [ ] **Step 2: Create id-type.js**

```js
export const ID_TYPE = Object.freeze({
  CCCD: 'CCCD',
  BUSINESS_LICENSE: 'BUSINESS_LICENSE',
});
```

- [ ] **Step 3: Create bank-account-status.js**

```js
export const BANK_ACCOUNT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
});
```

- [ ] **Step 4: Create admin-action.js**

```js
export const ADMIN_ACTION = Object.freeze({
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
  REQUEST_REVISION: 'REQUEST_REVISION',
});
```

- [ ] **Step 5: Update constants/index.js**

```js
export * from './user-roles.js';
export * from './booking-status.js';
export * from './tiers.js';
export * from './id-type.js';
export * from './bank-account-status.js';
export * from './admin-action.js';
```

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/constants/
git commit -m "feat(shared): add constants for id-type, bank-account-status, admin-action"
```

---

## Task 2: Shared Validation Schemas

**Files:**
- Create: `packages/shared/src/validation/owner.js`
- Create: `packages/shared/src/validation/admin.js`
- Modify: `packages/shared/src/validation/index.js`

- [ ] **Step 1: Create owner.js validation**

```js
import { z } from 'zod';
import { ID_TYPE } from '../constants/id-type.js';

const VN_PHONE = /^0[3-9]\d{8,9}$/;
const GOOGLE_MAPS = /google\.com\/maps|goo\.gl/;

export const verificationSubmissionSchema = z.object({
  owner_name: z.string().min(2).max(100),
  phone: z.string().regex(VN_PHONE, 'Số điện thoại không hợp lệ'),
  email: z.string().email('Email không hợp lệ'),

  id_type: z.nativeEnum(ID_TYPE),
  id_card_number: z.string().min(9).max(20),
  id_card_issued_date: z.string().date('Ngày cấp không hợp lệ'),
  id_card_issued_place: z.string().min(2).max(100),
  id_card_front_url: z.string().url('URL ảnh mặt trước không hợp lệ'),
  id_card_back_url: z.string().url('URL ảnh mặt sau không hợp lệ'),

  court_photo_overview: z.string().url('URL ảnh tổng quan không hợp lệ'),
  court_photo_signage: z.string().url('URL ảnh biển hiệu không hợp lệ'),
  court_photo_playing: z.string().url('URL ảnh sân chơi không hợp lệ'),
  court_photo_exterior: z.string().url('URL ảnh mặt ngoài không hợp lệ'),

  branch_name: z.string().min(2).max(150),
  address: z.string().min(5).max(255),
  district: z.string().min(1).max(50),
  city: z.string().min(1).max(50),
  google_maps_link: z.string().url().regex(GOOGLE_MAPS, 'Link phải là Google Maps'),

  agreed_terms: z.literal(true, {
    errorMap: () => ({ message: 'Vui lòng đồng ý điều khoản sử dụng' }),
  }),
  agreed_accuracy: z.literal(true, {
    errorMap: () => ({ message: 'Vui lòng xác nhận thông tin chính xác' }),
  }),
});
```

- [ ] **Step 2: Create admin.js validation**

```js
import { z } from 'zod';
import { ADMIN_ACTION } from '../constants/admin-action.js';

export const approvalActionSchema = z.object({
  action: z.nativeEnum(ADMIN_ACTION),
  note: z.string().max(1000).optional(),
}).refine(
  (d) => d.action === 'APPROVE' || (d.note && d.note.trim().length > 0),
  { message: 'Ghi chú là bắt buộc', path: ['note'] },
);

export const customerStatusSchema = z.object({
  status: z.enum(['LOCKED', 'ACTIVE']),
  reason: z.string().max(500).optional(),
});
```

- [ ] **Step 3: Update validation/index.js**

```js
export * from './auth.js';
export * from './booking.js';
export * from './user.js';
export * from './owner.js';
export * from './admin.js';
```

- [ ] **Step 4: Commit**

```bash
git add packages/shared/src/validation/
git commit -m "feat(shared): add owner verification and admin approval validation schemas"
```

---

## Task 3: Prisma Schema Update

**Files:**
- Modify: `apps/api/prisma/schema.prisma`

- [ ] **Step 1: Update OwnerVerification model**

Add `updatedAt` field and expand `idCardNumber` VarChar:

In `schema.prisma`, inside the `OwnerVerification` model:
- Change `idCardNumber` from `@db.VarChar(12)` to `@db.VarChar(20)`
- Add `updatedAt DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz()` after `createdAt`

- [ ] **Step 2: Push schema changes**

Run: `cd apps/api && npx prisma db push`

- [ ] **Step 3: Regenerate Prisma client**

Run: `cd apps/api && npx prisma generate`

- [ ] **Step 4: Commit**

```bash
git add apps/api/prisma/schema.prisma
git commit -m "feat(db): add updatedAt to OwnerVerification, expand id_card_number to VarChar(20)"
```

---

## Task 4: Owner Backend — Service

**Files:**
- Create: `apps/api/src/modules/owner/owner.service.js`

**Reference:** Existing pattern in `apps/api/src/modules/user/user.service.js`

- [ ] **Step 1: Create owner.service.js**

```js
import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';

function formatVerification(v) {
  return {
    id: v.id,
    owner_name: v.ownerName,
    phone: v.phone,
    email: v.email,
    id_type: v.idType,
    id_card_number: v.idCardNumber,
    id_card_issued_date: v.idCardIssuedDate.toISOString().split('T')[0],
    id_card_issued_place: v.idCardIssuedPlace,
    id_card_front_url: v.idCardFrontUrl,
    id_card_back_url: v.idCardBackUrl,
    court_photo_overview: v.courtPhotoOverview,
    court_photo_signage: v.courtPhotoSignage,
    court_photo_playing: v.courtPhotoPlaying,
    court_photo_exterior: v.courtPhotoExterior,
    branch_name: v.branchName,
    address: v.address,
    district: v.district,
    city: v.city,
    google_maps_link: v.googleMapsLink,
    agreed_terms: v.agreedTerms,
    agreed_accuracy: v.agreedAccuracy,
    status: v.status,
    admin_note: v.adminNote,
    created_at: v.createdAt.toISOString(),
    reviewed_at: v.reviewedAt?.toISOString() ?? null,
  };
}

export async function submitVerification(userId, body) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'NOT_FOUND');
  }
  if (!user.emailVerified) {
    throw new AppError('Vui lòng xác minh email trước', 403, 'EMAIL_NOT_VERIFIED');
  }
  if (user.status !== 'PENDING_VERIFICATION') {
    throw new AppError(
      'Tài khoản không ở trạng thái cần xác minh',
      403,
      'NOT_PENDING_VERIFICATION',
    );
  }

  const existing = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
  });
  if (existing) {
    throw new AppError('Bạn đã nộp hồ sơ xác minh rồi', 409, 'ALREADY_SUBMITTED');
  }

  const verification = await db.ownerVerification.create({
    data: {
      ownerId: userId,
      ownerName: body.owner_name,
      phone: body.phone,
      email: body.email,
      idType: body.id_type,
      idCardNumber: body.id_card_number,
      idCardIssuedDate: new Date(body.id_card_issued_date),
      idCardIssuedPlace: body.id_card_issued_place,
      idCardFrontUrl: body.id_card_front_url,
      idCardBackUrl: body.id_card_back_url,
      courtPhotoOverview: body.court_photo_overview,
      courtPhotoSignage: body.court_photo_signage,
      courtPhotoPlaying: body.court_photo_playing,
      courtPhotoExterior: body.court_photo_exterior,
      branchName: body.branch_name,
      address: body.address,
      district: body.district,
      city: body.city,
      googleMapsLink: body.google_maps_link,
      agreedTerms: body.agreed_terms,
      agreedAccuracy: body.agreed_accuracy,
    },
  });

  return { id: verification.id, status: verification.status, created_at: verification.createdAt.toISOString() };
}

export async function getVerification(userId) {
  const verification = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
  });
  if (!verification) {
    throw new AppError('Chưa có hồ sơ xác minh', 404, 'VERIFICATION_NOT_FOUND');
  }
  return formatVerification(verification);
}

export async function updateVerification(userId, body) {
  const verification = await db.ownerVerification.findUnique({
    where: { ownerId: userId },
  });
  if (!verification) {
    throw new AppError('Chưa có hồ sơ xác minh', 404, 'VERIFICATION_NOT_FOUND');
  }
  if (verification.status !== 'REVISION_REQUESTED') {
    throw new AppError(
      'Chỉ có thể chỉnh sửa hồ sơ khi được yêu cầu bổ sung',
      403,
      'REVISION_ONLY',
    );
  }

  const updated = await db.ownerVerification.update({
    where: { ownerId: userId },
    data: {
      ownerName: body.owner_name,
      phone: body.phone,
      email: body.email,
      idType: body.id_type,
      idCardNumber: body.id_card_number,
      idCardIssuedDate: new Date(body.id_card_issued_date),
      idCardIssuedPlace: body.id_card_issued_place,
      idCardFrontUrl: body.id_card_front_url,
      idCardBackUrl: body.id_card_back_url,
      courtPhotoOverview: body.court_photo_overview,
      courtPhotoSignage: body.court_photo_signage,
      courtPhotoPlaying: body.court_photo_playing,
      courtPhotoExterior: body.court_photo_exterior,
      branchName: body.branch_name,
      address: body.address,
      district: body.district,
      city: body.city,
      googleMapsLink: body.google_maps_link,
      agreedTerms: body.agreed_terms,
      agreedAccuracy: body.agreed_accuracy,
      status: 'PENDING',
      adminNote: null,
    },
  });

  return { id: updated.id, status: updated.status, created_at: updated.createdAt.toISOString() };
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/modules/owner/owner.service.js
git commit -m "feat(owner): implement verification service (submit, get, update)"
```

---

## Task 5: Owner Backend — Controller + Routes

**Files:**
- Create: `apps/api/src/modules/owner/owner.controller.js`
- Modify: `apps/api/src/modules/owner/owner.routes.js`

- [ ] **Step 1: Create owner.controller.js**

```js
import * as ownerService from './owner.service.js';

export async function submitVerification(req, res, next) {
  try {
    const data = await ownerService.submitVerification(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getVerification(req, res, next) {
  try {
    const data = await ownerService.getVerification(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateVerification(req, res, next) {
  try {
    const data = await ownerService.updateVerification(req.user.sub, req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Update owner.routes.js**

```js
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { verificationSubmissionSchema } from '@courtly/shared/validation';
import * as ctrl from './owner.controller.js';

export const ownerRoutes = Router();

ownerRoutes.use(authenticate);
ownerRoutes.use(authorize('OWNER'));

ownerRoutes.post(
  '/verification',
  validate({ body: verificationSubmissionSchema }),
  ctrl.submitVerification,
);

ownerRoutes.get('/verification', ctrl.getVerification);

ownerRoutes.put(
  '/verification',
  validate({ body: verificationSubmissionSchema }),
  ctrl.updateVerification,
);
```

- [ ] **Step 3: Verify API starts without errors**

Run: `cd apps/api && node --check src/modules/owner/owner.routes.js`

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/modules/owner/
git commit -m "feat(owner): add verification controller and routes"
```

---

## Task 6: Email Templates

**Files:**
- Create: `packages/email/src/templates/verification-approved.js`
- Create: `packages/email/src/templates/verification-rejected.js`
- Create: `packages/email/src/templates/verification-revision.js`
- Modify: `packages/email/src/index.js`

**Reference:** `packages/email/src/templates/welcome-owner.js` for style pattern. All templates reuse the same style objects (body, container, logo, heading, paragraph, button, hr, footer).

**Must be completed before admin service** because admin service imports email render functions from `@courtly/email`.

(See Task 8 below for the original email template steps — they have been moved here in dependency order. Implement the email template steps from former Task 8 now.)

---

## Task 7: Admin Backend — Service

**Files:**
- Create: `apps/api/src/modules/admin/admin.service.js`

**Reference:** Spec section "Admin Backend", `apps/api/src/modules/user/user.service.js` for pattern

- [ ] **Step 1: Create admin.service.js**

```js
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { resend } from '../../lib/resend.js';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/error.js';
import {
  renderVerificationApprovedEmail,
  renderVerificationRejectedEmail,
  renderVerificationRevisionEmail,
} from '@courtly/email';

export async function getDashboard() {
  const [owners, branches, bankAccounts] = await Promise.all([
    db.ownerVerification.count({ where: { status: 'PENDING' } }),
    db.branch.count({ where: { status: 'PENDING' } }),
    db.bankAccount.count({ where: { status: 'PENDING' } }),
  ]);

  return {
    pending_approvals: {
      owners,
      branches,
      bank_accounts: bankAccounts,
    },
  };
}

export async function listOwnerVerifications({ page = 1, limit = 20, status, search }) {
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { ownerName: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }

  const [items, total] = await Promise.all([
    db.ownerVerification.findMany({
      where,
      include: { owner: { select: { id: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.ownerVerification.count({ where }),
  ]);

  const data = items.map((v) => ({
    id: v.id,
    owner_name: v.ownerName,
    phone: v.phone,
    email: v.email,
    status: v.status,
    created_at: v.createdAt.toISOString(),
    avatar_url: v.owner.avatarUrl,
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

export async function getOwnerVerification(id) {
  const v = await db.ownerVerification.findUnique({
    where: { id },
    include: { owner: { select: { id: true, email: true, avatarUrl: true, createdAt: true } } },
  });
  if (!v) {
    throw new AppError('Hồ sơ xác minh không tồn tại', 404, 'VERIFICATION_NOT_FOUND');
  }

  return {
    id: v.id,
    owner_name: v.ownerName,
    phone: v.phone,
    email: v.email,
    id_type: v.idType,
    id_card_number: v.idCardNumber,
    id_card_issued_date: v.idCardIssuedDate.toISOString().split('T')[0],
    id_card_issued_place: v.idCardIssuedPlace,
    id_card_front_url: v.idCardFrontUrl,
    id_card_back_url: v.idCardBackUrl,
    court_photo_overview: v.courtPhotoOverview,
    court_photo_signage: v.courtPhotoSignage,
    court_photo_playing: v.courtPhotoPlaying,
    court_photo_exterior: v.courtPhotoExterior,
    branch_name: v.branchName,
    address: v.address,
    district: v.district,
    city: v.city,
    google_maps_link: v.googleMapsLink,
    agreed_terms: v.agreedTerms,
    agreed_accuracy: v.agreedAccuracy,
    status: v.status,
    admin_note: v.adminNote,
    created_at: v.createdAt.toISOString(),
    reviewed_at: v.reviewedAt?.toISOString() ?? null,
    avatar_url: v.owner.avatarUrl,
    user_email: v.owner.email,
    user_created_at: v.owner.createdAt.toISOString(),
  };
}

export async function reviewOwnerVerification(verificationId, adminId, { action, note }) {
  const STATUS_MAP = {
    APPROVE: 'APPROVED',
    REJECT: 'REJECTED',
    REQUEST_REVISION: 'REVISION_REQUESTED',
  };

  const result = await db.$transaction(async (tx) => {
    // Optimistic locking: only update if status is PENDING
    const { count } = await tx.ownerVerification.updateMany({
      where: { id: verificationId, status: 'PENDING' },
      data: {
        status: STATUS_MAP[action],
        adminNote: note ?? null,
        reviewedBy: adminId,
        reviewedAt: new Date(),
      },
    });

    if (count === 0) {
      const existing = await tx.ownerVerification.findUnique({ where: { id: verificationId } });
      if (!existing) {
        throw new AppError('Hồ sơ xác minh không tồn tại', 404, 'VERIFICATION_NOT_FOUND');
      }
      throw new AppError('Hồ sơ này đã được xử lý', 409, 'ALREADY_REVIEWED');
    }

    const verification = await tx.ownerVerification.findUnique({
      where: { id: verificationId },
    });

    // Update user status based on action
    if (action === 'APPROVE') {
      await tx.user.update({ where: { id: verification.ownerId }, data: { status: 'ACTIVE' } });
    } else if (action === 'REQUEST_REVISION') {
      await tx.user.update({ where: { id: verification.ownerId }, data: { status: 'PENDING_VERIFICATION' } });
    }

    return verification;
  });

  // Send email (outside transaction)
  sendReviewEmail(action, result.ownerName, result.email, note).catch((err) => {
    console.error('Failed to send review email:', err);
  });

  return {
    id: result.id,
    status: result.status,
    reviewed_at: result.reviewedAt.toISOString(),
  };
}

async function sendReviewEmail(action, ownerName, email, note) {
  const templates = {
    APPROVE: {
      render: () => renderVerificationApprovedEmail({ name: ownerName, ownerUrl: env.OWNER_URL }),
      subject: 'Hồ sơ xác minh đã được duyệt — Courtly',
    },
    REJECT: {
      render: () => renderVerificationRejectedEmail({ name: ownerName, adminNote: note }),
      subject: 'Hồ sơ xác minh không được chấp nhận — Courtly',
    },
    REQUEST_REVISION: {
      render: () => renderVerificationRevisionEmail({ name: ownerName, adminNote: note, ownerUrl: env.OWNER_URL }),
      subject: 'Hồ sơ xác minh cần bổ sung — Courtly',
    },
  };

  const tmpl = templates[action];
  const html = await tmpl.render();
  await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: email,
    subject: tmpl.subject,
    html,
  });
}

export async function listUsers({ role, page = 1, limit = 20, search, status }) {
  const where = { role };
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }

  const [items, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.user.count({ where }),
  ]);

  const data = items.map((u) => ({
    id: u.id,
    full_name: u.fullName,
    email: u.email,
    phone: u.phone,
    avatar_url: u.avatarUrl,
    status: u.status,
    created_at: u.createdAt.toISOString(),
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

export async function getUser(id, expectedRole) {
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.role !== expectedRole) {
    throw new AppError('Người dùng không tồn tại', 404, 'USER_NOT_FOUND');
  }

  const result = {
    id: user.id,
    full_name: user.fullName,
    email: user.email,
    phone: user.phone,
    avatar_url: user.avatarUrl,
    status: user.status,
    role: user.role,
    created_at: user.createdAt.toISOString(),
  };

  // Include verification info for owners
  if (expectedRole === 'OWNER') {
    const verification = await db.ownerVerification.findUnique({
      where: { ownerId: id },
    });
    if (verification) {
      result.verification = {
        status: verification.status,
        created_at: verification.createdAt.toISOString(),
        reviewed_at: verification.reviewedAt?.toISOString() ?? null,
      };
    }
  }

  return result;
}

export async function updateUserStatus(id, expectedRole, { status, reason }) {
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.role !== expectedRole) {
    throw new AppError('Người dùng không tồn tại', 404, 'USER_NOT_FOUND');
  }

  const updateData = { status };
  if (status === 'LOCKED') {
    updateData.lockReason = reason ?? null;
  } else {
    updateData.lockReason = null;
  }

  await db.user.update({ where: { id }, data: updateData });

  // Invalidate refresh tokens when locking
  if (status === 'LOCKED') {
    const keys = [];
    for await (const key of redis.scanIterator({ MATCH: `refresh_token:${id}:*`, COUNT: 100 })) {
      keys.push(key);
    }
    if (keys.length > 0) {
      await redis.del(keys);
    }
  }

  return { id, status };
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/modules/admin/admin.service.js
git commit -m "feat(admin): implement service (dashboard, approvals, user management)"
```

---

## Task 8: Admin Backend — Controller + Routes

**Files:**
- Create: `apps/api/src/modules/admin/admin.controller.js`
- Modify: `apps/api/src/modules/admin/admin.routes.js`

- [ ] **Step 1: Create admin.controller.js**

```js
import * as adminService from './admin.service.js';

export async function getDashboard(req, res, next) {
  try {
    const data = await adminService.getDashboard();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listOwnerVerifications(req, res, next) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await adminService.listOwnerVerifications({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getOwnerVerification(req, res, next) {
  try {
    const data = await adminService.getOwnerVerification(req.params.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reviewOwnerVerification(req, res, next) {
  try {
    const data = await adminService.reviewOwnerVerification(
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listCustomers(req, res, next) {
  try {
    const { page, limit, search, status } = req.query;
    const result = await adminService.listUsers({
      role: 'CUSTOMER',
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      status,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getCustomer(req, res, next) {
  try {
    const data = await adminService.getUser(req.params.id, 'CUSTOMER');
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateCustomerStatus(req, res, next) {
  try {
    const data = await adminService.updateUserStatus(req.params.id, 'CUSTOMER', req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listOwners(req, res, next) {
  try {
    const { page, limit, search, status } = req.query;
    const result = await adminService.listUsers({
      role: 'OWNER',
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      status,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getOwner(req, res, next) {
  try {
    const data = await adminService.getUser(req.params.id, 'OWNER');
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Update admin.routes.js**

```js
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { approvalActionSchema, customerStatusSchema } from '@courtly/shared/validation';
import * as ctrl from './admin.controller.js';

export const adminRoutes = Router();

adminRoutes.use(authenticate);
adminRoutes.use(authorize('ADMIN'));

// Dashboard
adminRoutes.get('/dashboard', ctrl.getDashboard);

// Owner verification approvals
adminRoutes.get('/approvals/owners', ctrl.listOwnerVerifications);
adminRoutes.get('/approvals/owners/:id', ctrl.getOwnerVerification);
adminRoutes.post(
  '/approvals/owners/:id/review',
  validate({ body: approvalActionSchema }),
  ctrl.reviewOwnerVerification,
);

// Customer management
adminRoutes.get('/users/customers', ctrl.listCustomers);
adminRoutes.get('/users/customers/:id', ctrl.getCustomer);
adminRoutes.patch(
  '/users/customers/:id/status',
  validate({ body: customerStatusSchema }),
  ctrl.updateCustomerStatus,
);

// Owner management
adminRoutes.get('/users/owners', ctrl.listOwners);
adminRoutes.get('/users/owners/:id', ctrl.getOwner);
```

- [ ] **Step 3: Verify API starts without errors**

Run: `cd apps/api && node --check src/modules/admin/admin.routes.js`

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/modules/admin/
git commit -m "feat(admin): add controller and routes (dashboard, approvals, user management)"
```

---

## Task 6 continued: Email Template Implementation

**These steps belong to Task 6 (Email Templates) — execute in order.**

- [ ] **Step 1: Create verification-approved.js**

```js
import React from 'react';
import {
  Html, Head, Body, Container, Section, Text, Button, Hr,
} from '@react-email/components';

const body = { backgroundColor: '#f4f9fd', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 };
const container = { backgroundColor: '#ffffff', margin: '40px auto', padding: '32px', maxWidth: '480px', borderRadius: '16px' };
const logo = { fontSize: '24px', fontWeight: 'bold', color: '#0F2854', textAlign: 'center', margin: '0 0 24px' };
const content = { padding: '0' };
const heading = { fontSize: '20px', fontWeight: 'bold', color: '#0F2854', margin: '0 0 16px' };
const paragraph = { fontSize: '16px', color: '#4A6A8A', lineHeight: '1.5', margin: '0 0 24px' };
const button = { backgroundColor: '#4988C4', color: '#ffffff', padding: '14px 24px', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px', textDecoration: 'none', display: 'inline-block' };
const hr = { borderColor: '#D6E6F2', margin: '24px 0' };
const footer = { fontSize: '12px', color: '#7393B0', textAlign: 'center', margin: 0 };

export function VerificationApprovedEmail({
  name = '',
  ownerUrl = 'http://localhost:3002',
}) {
  return React.createElement(Html, { lang: 'vi' },
    React.createElement(Head),
    React.createElement(Body, { style: body },
      React.createElement(Container, { style: container },
        React.createElement(Text, { style: logo }, 'Courtly'),
        React.createElement(Section, { style: content },
          React.createElement(Text, { style: heading }, `Chào ${name}!`),
          React.createElement(Text, { style: paragraph },
            'Hồ sơ xác minh của bạn đã được duyệt. Bạn có thể đăng nhập và bắt đầu quản lý sân ngay bây giờ.',
          ),
          React.createElement(Button, { href: `${ownerUrl}/dashboard`, style: button }, 'Vào trang quản lý'),
        ),
        React.createElement(Hr, { style: hr }),
        React.createElement(Text, { style: footer }, 'Courtly — Nền tảng đặt sân cầu lông trực tuyến'),
      ),
    ),
  );
}
```

- [ ] **Step 2: Create verification-rejected.js**

```js
import React from 'react';
import {
  Html, Head, Body, Container, Section, Text, Hr,
} from '@react-email/components';

const body = { backgroundColor: '#f4f9fd', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 };
const container = { backgroundColor: '#ffffff', margin: '40px auto', padding: '32px', maxWidth: '480px', borderRadius: '16px' };
const logo = { fontSize: '24px', fontWeight: 'bold', color: '#0F2854', textAlign: 'center', margin: '0 0 24px' };
const content = { padding: '0' };
const heading = { fontSize: '20px', fontWeight: 'bold', color: '#0F2854', margin: '0 0 16px' };
const paragraph = { fontSize: '16px', color: '#4A6A8A', lineHeight: '1.5', margin: '0 0 24px' };
const noteBox = { backgroundColor: '#FFF0F3', borderRadius: '12px', padding: '16px', margin: '0 0 24px' };
const noteText = { fontSize: '14px', color: '#DF1C41', lineHeight: '1.5', margin: 0 };
const hr = { borderColor: '#D6E6F2', margin: '24px 0' };
const footer = { fontSize: '12px', color: '#7393B0', textAlign: 'center', margin: 0 };

export function VerificationRejectedEmail({
  name = '',
  adminNote = '',
}) {
  return React.createElement(Html, { lang: 'vi' },
    React.createElement(Head),
    React.createElement(Body, { style: body },
      React.createElement(Container, { style: container },
        React.createElement(Text, { style: logo }, 'Courtly'),
        React.createElement(Section, { style: content },
          React.createElement(Text, { style: heading }, `Chào ${name}`),
          React.createElement(Text, { style: paragraph },
            'Hồ sơ xác minh của bạn không được chấp nhận.',
          ),
          React.createElement(Section, { style: noteBox },
            React.createElement(Text, { style: { ...noteText, fontWeight: 'bold' } }, 'Lý do:'),
            React.createElement(Text, { style: noteText }, adminNote),
          ),
          React.createElement(Text, { style: paragraph },
            'Vui lòng liên hệ hỗ trợ nếu bạn cần thêm thông tin.',
          ),
        ),
        React.createElement(Hr, { style: hr }),
        React.createElement(Text, { style: footer }, 'Courtly — Nền tảng đặt sân cầu lông trực tuyến'),
      ),
    ),
  );
}
```

- [ ] **Step 3: Create verification-revision.js**

```js
import React from 'react';
import {
  Html, Head, Body, Container, Section, Text, Button, Hr,
} from '@react-email/components';

const body = { backgroundColor: '#f4f9fd', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 };
const container = { backgroundColor: '#ffffff', margin: '40px auto', padding: '32px', maxWidth: '480px', borderRadius: '16px' };
const logo = { fontSize: '24px', fontWeight: 'bold', color: '#0F2854', textAlign: 'center', margin: '0 0 24px' };
const content = { padding: '0' };
const heading = { fontSize: '20px', fontWeight: 'bold', color: '#0F2854', margin: '0 0 16px' };
const paragraph = { fontSize: '16px', color: '#4A6A8A', lineHeight: '1.5', margin: '0 0 24px' };
const noteBox = { backgroundColor: '#EAF3FA', borderRadius: '12px', padding: '16px', margin: '0 0 24px' };
const noteText = { fontSize: '14px', color: '#1C4D8D', lineHeight: '1.5', margin: 0 };
const button = { backgroundColor: '#4988C4', color: '#ffffff', padding: '14px 24px', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px', textDecoration: 'none', display: 'inline-block' };
const hr = { borderColor: '#D6E6F2', margin: '24px 0' };
const footer = { fontSize: '12px', color: '#7393B0', textAlign: 'center', margin: 0 };

export function VerificationRevisionEmail({
  name = '',
  adminNote = '',
  ownerUrl = 'http://localhost:3002',
}) {
  return React.createElement(Html, { lang: 'vi' },
    React.createElement(Head),
    React.createElement(Body, { style: body },
      React.createElement(Container, { style: container },
        React.createElement(Text, { style: logo }, 'Courtly'),
        React.createElement(Section, { style: content },
          React.createElement(Text, { style: heading }, `Chào ${name}`),
          React.createElement(Text, { style: paragraph },
            'Hồ sơ xác minh của bạn cần bổ sung thông tin.',
          ),
          React.createElement(Section, { style: noteBox },
            React.createElement(Text, { style: { ...noteText, fontWeight: 'bold' } }, 'Nội dung cần bổ sung:'),
            React.createElement(Text, { style: noteText }, adminNote),
          ),
          React.createElement(Button, { href: `${ownerUrl}/verification`, style: button }, 'Cập nhật hồ sơ'),
        ),
        React.createElement(Hr, { style: hr }),
        React.createElement(Text, { style: footer }, 'Courtly — Nền tảng đặt sân cầu lông trực tuyến'),
      ),
    ),
  );
}
```

- [ ] **Step 4: Update packages/email/src/index.js**

```js
import { render } from '@react-email/render';
import { OtpVerificationEmail } from './templates/otp-verification.js';
import { WelcomeCustomerEmail } from './templates/welcome-customer.js';
import { WelcomeOwnerEmail } from './templates/welcome-owner.js';
import { VerificationApprovedEmail } from './templates/verification-approved.js';
import { VerificationRejectedEmail } from './templates/verification-rejected.js';
import { VerificationRevisionEmail } from './templates/verification-revision.js';

export async function renderOtpEmail({ otp, name }) {
  return render(OtpVerificationEmail({ otp, name }));
}

export async function renderWelcomeCustomerEmail({ name, webUrl }) {
  return render(WelcomeCustomerEmail({ name, webUrl }));
}

export async function renderWelcomeOwnerEmail({ name, ownerUrl }) {
  return render(WelcomeOwnerEmail({ name, ownerUrl }));
}

export async function renderVerificationApprovedEmail({ name, ownerUrl }) {
  return render(VerificationApprovedEmail({ name, ownerUrl }));
}

export async function renderVerificationRejectedEmail({ name, adminNote }) {
  return render(VerificationRejectedEmail({ name, adminNote }));
}

export async function renderVerificationRevisionEmail({ name, adminNote, ownerUrl }) {
  return render(VerificationRevisionEmail({ name, adminNote, ownerUrl }));
}
```

- [ ] **Step 5: Commit**

```bash
git add packages/email/
git commit -m "feat(email): add verification approved/rejected/revision email templates"
```

---

## Task 9: Owner Frontend — Verification Store

**Files:**
- Create: `apps/owner/src/stores/verification-store.ts`

- [ ] **Step 1: Create verification-store.ts**

```ts
import { create } from 'zustand';

interface VerificationFormData {
  owner_name: string;
  phone: string;
  email: string;
  agreed_terms: boolean;
  agreed_accuracy: boolean;
  id_type: 'CCCD' | 'BUSINESS_LICENSE';
  id_card_number: string;
  id_card_issued_date: string;
  id_card_issued_place: string;
  id_card_front_url: string;
  id_card_back_url: string;
  court_photo_overview: string;
  court_photo_signage: string;
  court_photo_playing: string;
  court_photo_exterior: string;
  branch_name: string;
  address: string;
  district: string;
  city: string;
  google_maps_link: string;
}

interface VerificationStore {
  currentStep: number;
  formData: Partial<VerificationFormData>;
  setStep: (step: number) => void;
  updateFormData: (data: Partial<VerificationFormData>) => void;
  reset: () => void;
}

export const useVerificationStore = create<VerificationStore>((set) => ({
  currentStep: 0,
  formData: { id_type: 'CCCD', agreed_terms: false, agreed_accuracy: false },
  setStep: (step) => set({ currentStep: step }),
  updateFormData: (data) =>
    set((state) => ({ formData: { ...state.formData, ...data } })),
  reset: () =>
    set({
      currentStep: 0,
      formData: { id_type: 'CCCD', agreed_terms: false, agreed_accuracy: false },
    }),
}));
```

- [ ] **Step 2: Commit**

```bash
git add apps/owner/src/stores/verification-store.ts
git commit -m "feat(owner): add verification wizard Zustand store"
```

---

## Task 10: Owner Frontend — Shared Components

**Files:**
- Create: `apps/owner/src/components/step-indicator.tsx`
- Create: `apps/owner/src/components/photo-uploader.tsx`

- [ ] **Step 1: Create step-indicator.tsx**

A horizontal stepper component with 4 circles connected by lines. Props: `steps: string[]`, `currentStep: number`. Active step uses primary fill, completed steps show check icon, upcoming steps are grey outline.

```tsx
'use client';

import { Check } from '@phosphor-icons/react';

interface StepIndicatorProps {
  steps: string[];
  currentStep: number;
}

export function StepIndicator({ steps, currentStep }: StepIndicatorProps) {
  return (
    <div className="flex items-center w-full">
      {steps.map((label, i) => (
        <div key={label} className="flex items-center flex-1 last:flex-none">
          <div className="flex flex-col items-center gap-2">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                i < currentStep
                  ? 'bg-primary text-white'
                  : i === currentStep
                    ? 'bg-primary text-white ring-4 ring-primary/20'
                    : 'bg-grey-50 text-grey-400 border-2 border-grey-100'
              }`}
            >
              {i < currentStep ? <Check size={20} weight="bold" /> : i + 1}
            </div>
            <span
              className={`text-xs font-medium whitespace-nowrap ${
                i <= currentStep ? 'text-primary-dark' : 'text-grey-400'
              }`}
            >
              {label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={`flex-1 h-0.5 mx-3 mt-[-20px] ${
                i < currentStep ? 'bg-primary' : 'bg-grey-100'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create photo-uploader.tsx**

A drag-and-drop image upload component. Props: `label: string`, `description: string`, `value: string` (URL), `onChange: (url: string) => void`, `onRemove: () => void`. Shows thumbnail preview after upload, loading spinner during upload, error state.

```tsx
'use client';

import { useState, useCallback } from 'react';
import { CloudArrowUp, X, SpinnerGap, Warning } from '@phosphor-icons/react';
import { api } from '@/lib/api';

interface PhotoUploaderProps {
  label: string;
  description: string;
  value: string;
  onChange: (url: string) => void;
  onRemove: () => void;
}

export function PhotoUploader({ label, description, value, onChange, onRemove }: PhotoUploaderProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const upload = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Chỉ chấp nhận file ảnh');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File không được vượt quá 5MB');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('image', file);
      const res = await api('/api/v1/upload/image', { method: 'POST', body: formData });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || 'Upload thất bại');
      onChange(json.data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload thất bại');
    } finally {
      setLoading(false);
    }
  }, [onChange]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) upload(file);
  }, [upload]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) upload(file);
  }, [upload]);

  if (value) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-grey-500">{label}</p>
        <div className="relative w-full h-40 rounded-xl overflow-hidden border border-grey-100">
          <img src={value} alt={label} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={onRemove}
            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-grey-900/60 text-white flex items-center justify-center hover:bg-grey-900/80 transition-colors"
          >
            <X size={16} weight="bold" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-grey-500">{label}</p>
      <label
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        className={`flex flex-col items-center justify-center gap-3 h-40 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
          dragOver
            ? 'border-primary bg-primary/5'
            : error
              ? 'border-red bg-red-light'
              : 'border-grey-100 hover:border-grey-300 bg-grey-25'
        }`}
      >
        <input type="file" accept="image/jpeg,image/png" onChange={handleChange} className="hidden" />
        {loading ? (
          <SpinnerGap size={32} className="text-primary animate-spin" />
        ) : error ? (
          <>
            <Warning size={32} className="text-red" />
            <p className="text-xs text-red">{error}</p>
          </>
        ) : (
          <>
            <CloudArrowUp size={32} className="text-grey-400" />
            <p className="text-xs text-grey-400 text-center px-4">{description}</p>
          </>
        )}
      </label>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/owner/src/components/step-indicator.tsx apps/owner/src/components/photo-uploader.tsx
git commit -m "feat(owner): add StepIndicator and PhotoUploader components"
```

---

## Task 11: Owner Frontend — Main Layout

**Files:**
- Modify: `apps/owner/src/app/(main)/layout.tsx` (file already exists with basic auth guard, adding header with logo + logout)

- [ ] **Step 1: Update (main)/layout.tsx**

Replace existing minimal layout with header that includes logo, user email, and logout button. Keep the existing auth guard logic.

```tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { SignOut } from '@phosphor-icons/react';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isAuthenticated, logout, initialize } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    initialize();
  }, [initialize]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    router.replace('/login');
    return null;
  }

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="min-h-screen bg-grey-25">
      <header className="sticky top-0 z-50 bg-white/70 backdrop-blur-xl border-b border-white/20">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <span className="text-xl font-bold text-primary-dark">Courtly</span>
          <div className="flex items-center gap-4">
            <span className="text-sm text-grey-500">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-grey-400 hover:text-red hover:bg-red-light transition-colors"
            >
              <SignOut size={20} />
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/owner/src/app/\(main\)/layout.tsx
git commit -m "feat(owner): add main layout with header for authenticated pages"
```

---

## Task 12: Owner Frontend — Verification Wizard Page

**Files:**
- Create: `apps/owner/src/app/(main)/verification/page.tsx`

This is the largest frontend file. A 4-step wizard form with step navigation, Zod validation per step, and final submission.

- [ ] **Step 1: Create verification/page.tsx**

Build the 4-step wizard page with these sections:
- Step 0: Owner info (name, phone, email, checkboxes)
- Step 1: ID card (type, number, issued date/place, upload front/back)
- Step 2: Court photos (4 uploads)
- Step 3: Branch info (name, address, district, city, maps link) + review summary + submit

Use `useVerificationStore` for state. Each step validates before advancing. Submit calls `POST /api/v1/owner/verification`. On success, redirect to `/verification/status`.

The page should use StepIndicator component at top, form fields in center, prev/next buttons at bottom.

Key implementation details:
- Use `@phosphor-icons/react` for icons
- Use `api()` from `@/lib/api` for API calls
- Use `useToast()` from `@/hooks/use-toast` for notifications
- Input styling: `h-12 rounded-xl px-3 border border-grey-100 focus:ring-2 focus:ring-primary/30 focus:border-primary`
- Button styling: Primary `bg-primary text-white hover:bg-primary-pressed h-12 rounded-xl font-bold`
- Vietnamese city dropdown with major cities (Hà Nội, TP.HCM, Đà Nẵng, etc.)

- [ ] **Step 2: Commit**

```bash
git add apps/owner/src/app/\(main\)/verification/page.tsx
git commit -m "feat(owner): add 4-step verification wizard page"
```

---

## Task 13: Owner Frontend — Verification Status Page

**Files:**
- Create: `apps/owner/src/app/(main)/verification/status/page.tsx`

- [ ] **Step 1: Create status/page.tsx**

Page that fetches `GET /api/v1/owner/verification` on mount + polls every 30s. Displays:
- Large centered status badge with icon and text
- Admin note card (when present)
- "Chỉnh sửa hồ sơ" button when REVISION_REQUESTED
- Timeline: submitted date, reviewed date

Status badge mapping:
- PENDING: `Clock` icon, amber, "Đang chờ xét duyệt"
- APPROVED: `CheckCircle` icon, green, "Đã được duyệt"
- REJECTED: `XCircle` icon, red, "Hồ sơ bị từ chối"
- REVISION_REQUESTED: `PencilSimple` icon, blue, "Cần bổ sung thông tin"

```tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, CheckCircle, XCircle, PencilSimple, ArrowRight } from '@phosphor-icons/react';
import { api } from '@/lib/api';

interface Verification {
  id: string;
  status: string;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

const STATUS_CONFIG: Record<string, { icon: typeof Clock; color: string; bg: string; label: string }> = {
  PENDING: { icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50', label: 'Đang chờ xét duyệt' },
  APPROVED: { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50', label: 'Đã được duyệt' },
  REJECTED: { icon: XCircle, color: 'text-red', bg: 'bg-red-light', label: 'Hồ sơ bị từ chối' },
  REVISION_REQUESTED: { icon: PencilSimple, color: 'text-primary', bg: 'bg-primary-light/30', label: 'Cần bổ sung thông tin' },
};

export default function VerificationStatusPage() {
  const [verification, setVerification] = useState<Verification | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const fetchStatus = useCallback(async () => {
    try {
      const res = await api('/api/v1/owner/verification');
      if (res.ok) {
        const json = await res.json();
        setVerification(json.data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 30_000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!verification) {
    return (
      <div className="text-center py-20">
        <p className="text-grey-500 mb-4">Chưa có hồ sơ xác minh</p>
        <button
          onClick={() => router.push('/verification')}
          className="bg-primary text-white h-12 px-6 rounded-xl font-bold hover:bg-primary-pressed transition-colors"
        >
          Nộp hồ sơ xác minh
        </button>
      </div>
    );
  }

  const config = STATUS_CONFIG[verification.status] ?? STATUS_CONFIG.PENDING;
  const StatusIcon = config.icon;

  return (
    <div className="max-w-lg mx-auto space-y-6">
      {/* Status badge */}
      <div className={`${config.bg} rounded-2xl p-8 text-center space-y-4`}>
        <StatusIcon size={56} weight="fill" className={`${config.color} mx-auto`} />
        <h1 className={`text-2xl font-bold ${config.color}`}>{config.label}</h1>
      </div>

      {/* Admin note */}
      {verification.admin_note && (
        <div className="bg-grey-25 rounded-xl p-5 space-y-2">
          <p className="text-sm font-medium text-grey-500">Ghi chú từ admin</p>
          <p className="text-grey-900">{verification.admin_note}</p>
        </div>
      )}

      {/* Timeline */}
      <div className="bg-white rounded-xl border border-grey-100 p-5 space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-grey-400">Ngày nộp</span>
          <span className="text-grey-900">{new Date(verification.created_at).toLocaleDateString('vi-VN')}</span>
        </div>
        {verification.reviewed_at && (
          <div className="flex justify-between text-sm">
            <span className="text-grey-400">Ngày xét duyệt</span>
            <span className="text-grey-900">{new Date(verification.reviewed_at).toLocaleDateString('vi-VN')}</span>
          </div>
        )}
      </div>

      {/* Resubmit button */}
      {verification.status === 'REVISION_REQUESTED' && (
        <button
          onClick={() => router.push('/verification')}
          className="w-full bg-primary text-white h-12 rounded-xl font-bold hover:bg-primary-pressed transition-colors flex items-center justify-center gap-2"
        >
          Chỉnh sửa hồ sơ
          <ArrowRight size={20} weight="bold" />
        </button>
      )}

      {/* Go to dashboard if approved */}
      {verification.status === 'APPROVED' && (
        <button
          onClick={() => router.push('/dashboard')}
          className="w-full bg-primary text-white h-12 rounded-xl font-bold hover:bg-primary-pressed transition-colors flex items-center justify-center gap-2"
        >
          Vào trang quản lý
          <ArrowRight size={20} weight="bold" />
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/owner/src/app/\(main\)/verification/status/page.tsx
git commit -m "feat(owner): add verification status page with polling"
```

---

## Task 14: Admin Frontend — Reusable Components

**Files:**
- Create: `apps/admin/src/components/status-badge.tsx`
- Create: `apps/admin/src/components/dashboard-card.tsx`
- Create: `apps/admin/src/components/confirm-dialog.tsx`
- Create: `apps/admin/src/components/data-table.tsx`

- [ ] **Step 1: Create status-badge.tsx**

Maps status → color + label. Props: `status: string`, `size?: 'sm' | 'md'`.

Status mapping:
- PENDING → amber, "Chờ duyệt"
- APPROVED/ACTIVE → green, "Đã duyệt"/"Hoạt động"
- REJECTED → red, "Từ chối"
- REVISION_REQUESTED → blue, "Yêu cầu bổ sung"
- LOCKED → grey, "Đã khóa"

- [ ] **Step 2: Create dashboard-card.tsx**

Props: `icon: React.ElementType`, `count: number`, `label: string`, `onClick: () => void`.

Card style: `bg-white rounded-2xl p-6 shadow-md border border-grey-100 cursor-pointer hover:shadow-lg transition-shadow`. Count is H4 Bold, label is Regular 14px grey-500.

- [ ] **Step 3: Create confirm-dialog.tsx**

Modal with backdrop overlay. Props: `open: boolean`, `onClose: () => void`, `onConfirm: () => void`, `title: string`, `description: string`, `confirmLabel: string`, `destructive?: boolean`, `loading?: boolean`.

Animation: scale-95→100, opacity-0→100. Destructive variant uses red confirm button.

- [ ] **Step 4: Create data-table.tsx**

Reusable table component. Props: `columns: Column[]`, `data: any[]`, `loading: boolean`, `page: number`, `totalPages: number`, `onPageChange: (page: number) => void`, `searchValue: string`, `onSearch: (value: string) => void`.

Column type: `{ key: string; label: string; width?: string; render?: (row: any) => React.ReactNode }`.

Features: search bar above table, pagination below (prev/next + page number), loading skeleton, empty state.

- [ ] **Step 5: Commit**

```bash
git add apps/admin/src/components/status-badge.tsx apps/admin/src/components/dashboard-card.tsx apps/admin/src/components/confirm-dialog.tsx apps/admin/src/components/data-table.tsx
git commit -m "feat(admin): add reusable components (StatusBadge, DashboardCard, ConfirmDialog, DataTable)"
```

---

## Task 15: Admin Frontend — Sidebar + Layout

**Files:**
- Create: `apps/admin/src/stores/sidebar-store.ts`
- Create: `apps/admin/src/components/admin-sidebar.tsx`
- Create: `apps/admin/src/app/(main)/layout.tsx`

- [ ] **Step 1: Create sidebar-store.ts**

```ts
import { create } from 'zustand';

interface SidebarStore {
  collapsed: boolean;
  mobileOpen: boolean;
  toggle: () => void;
  setMobileOpen: (open: boolean) => void;
}

export const useSidebarStore = create<SidebarStore>((set) => ({
  collapsed: false,
  mobileOpen: false,
  toggle: () => set((s) => ({ collapsed: !s.collapsed })),
  setMobileOpen: (open) => set({ mobileOpen: open }),
}));
```

- [ ] **Step 2: Create admin-sidebar.tsx**

Glassmorphism sidebar with navigation items. Uses Phosphor icons. Items:
- Dashboard (`SquaresFour`)
- Duyệt hồ sơ (`ClipboardCheck`) → sub: Owner verification
- Quản lý người dùng (`Users`) → sub: Customers, Owners

Desktop: 260px fixed sidebar. Mobile: full-screen overlay triggered by hamburger.

Active item: `bg-primary/10 text-primary` with left 3px accent bar.

- [ ] **Step 3: Create (main)/layout.tsx**

```tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { useSidebarStore } from '@/stores/sidebar-store';
import { AdminSidebar } from '@/components/admin-sidebar';
import { List } from '@phosphor-icons/react';

export default function MainLayout({ children }: { children: React.ReactNode }) {
  const { isLoading, isAuthenticated, initialize } = useAuthStore();
  const { setMobileOpen } = useSidebarStore();
  const router = useRouter();

  useEffect(() => {
    initialize();
  }, [initialize]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    router.replace('/login');
    return null;
  }

  return (
    <div className="min-h-screen bg-grey-25 flex">
      <AdminSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-40 bg-white/70 backdrop-blur-xl border-b border-white/20 h-16 flex items-center px-6">
          <button
            onClick={() => setMobileOpen(true)}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-grey-500 hover:bg-grey-50 transition-colors"
          >
            <List size={24} />
          </button>
          <span className="ml-4 text-lg font-bold text-primary-dark">Courtly Admin</span>
        </header>
        <main className="flex-1 p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/admin/src/stores/sidebar-store.ts apps/admin/src/components/admin-sidebar.tsx apps/admin/src/app/\(main\)/layout.tsx
git commit -m "feat(admin): add glassmorphism sidebar layout"
```

---

## Task 16: Admin Frontend — Dashboard Page

**Files:**
- Create: `apps/admin/src/app/(main)/dashboard/page.tsx`

- [ ] **Step 1: Create dashboard/page.tsx**

Fetches `GET /api/v1/admin/dashboard` on mount + polls every 30s. Displays 3 DashboardCard components in a grid. Click navigates to respective approval list.

Cards:
- `ClipboardCheck` icon → pending_approvals.owners → "Hồ sơ chờ duyệt" → `/approvals/owners`
- `Buildings` icon → pending_approvals.branches → "Chi nhánh chờ duyệt" → `/approvals/branches` (disabled for now)
- `Bank` icon → pending_approvals.bank_accounts → "TK ngân hàng chờ duyệt" → `/approvals/bank-accounts` (disabled for now)

- [ ] **Step 2: Commit**

```bash
git add apps/admin/src/app/\(main\)/dashboard/page.tsx
git commit -m "feat(admin): add dashboard page with pending approval counts"
```

---

## Task 17: Admin Frontend — Owner Verification List

**Files:**
- Create: `apps/admin/src/app/(main)/approvals/owners/page.tsx`

- [ ] **Step 1: Create approvals/owners/page.tsx**

Uses DataTable component. Fetches `GET /api/v1/admin/approvals/owners` with pagination, search, and status filter.

Columns: Avatar+Name+Email, SĐT, Ngày nộp (relative), Trạng thái (StatusBadge), Action ("Xem" link).

Filter dropdown: Tất cả, Chờ duyệt, Đã duyệt, Từ chối, Yêu cầu bổ sung.

- [ ] **Step 2: Commit**

```bash
git add apps/admin/src/app/\(main\)/approvals/owners/page.tsx
git commit -m "feat(admin): add owner verification list page"
```

---

## Task 18: Admin Frontend — Owner Verification Detail + Review

**Files:**
- Create: `apps/admin/src/app/(main)/approvals/owners/[id]/page.tsx`

- [ ] **Step 1: Create approvals/owners/[id]/page.tsx**

Fetches `GET /api/v1/admin/approvals/owners/:id`. 2-column layout on desktop:
- Left: 4 info sections (owner info, ID card with images, court photos 2×2 grid, branch info)
- Right (sticky): StatusBadge, dates, note textarea, 3 action buttons

Action buttons call `POST /api/v1/admin/approvals/owners/:id/review`. Use ConfirmDialog for approve and reject actions. After action: toast + redirect to list.

Images clickable to view full-size (simple `window.open` to image URL is sufficient for Phase 1).

- [ ] **Step 2: Commit**

```bash
git add apps/admin/src/app/\(main\)/approvals/owners/\[id\]/page.tsx
git commit -m "feat(admin): add owner verification detail and review page"
```

---

## Task 19: Admin Frontend — Customer Management

**Files:**
- Create: `apps/admin/src/app/(main)/users/customers/page.tsx`
- Create: `apps/admin/src/app/(main)/users/customers/[id]/page.tsx`

- [ ] **Step 1: Create customers/page.tsx**

DataTable with columns: Name, Email, SĐT, Status (StatusBadge), Ngày tạo, Action (Xem link). Search + status filter (Tất cả / Hoạt động / Đã khóa).

- [ ] **Step 2: Create customers/[id]/page.tsx**

Profile info card. Lock/unlock button with ConfirmDialog. Calls `PATCH /api/v1/admin/users/customers/:id/status`.

- [ ] **Step 3: Commit**

```bash
git add apps/admin/src/app/\(main\)/users/customers/
git commit -m "feat(admin): add customer list and detail pages"
```

---

## Task 20: Admin Frontend — Owner Management

**Files:**
- Create: `apps/admin/src/app/(main)/users/owners/page.tsx`
- Create: `apps/admin/src/app/(main)/users/owners/[id]/page.tsx`

- [ ] **Step 1: Create owners/page.tsx**

Same DataTable pattern as customers, but for owners. Additional column: verification status.

- [ ] **Step 2: Create owners/[id]/page.tsx**

Owner profile card + verification info section (status, dates).

- [ ] **Step 3: Commit**

```bash
git add apps/admin/src/app/\(main\)/users/owners/
git commit -m "feat(admin): add owner list and detail pages"
```

---

## Dependencies / Notes

- **Upload endpoint**: The `PhotoUploader` component calls `POST /api/v1/upload/image`. This endpoint must exist (check if it was created in a previous dev phase). If not, create a generic image upload endpoint before Task 10.
- **Admin seed**: Admin accounts must be seeded via `pnpm --filter api seed:admin` before testing admin login.
- **ImageViewer**: Deferred to Phase 2. For now, clicking images opens them in a new tab via `window.open()`.

---

## Task 21: Integration Verification

- [ ] **Step 1: Start all services**

Run: `pnpm dev`

Verify: API starts on :3001, Owner app on :3002, Admin app on :3003

- [ ] **Step 2: Test owner verification flow**

1. Register owner account on Owner app
2. Verify email
3. Navigate to `/verification`
4. Complete 4-step wizard
5. Check status page shows PENDING

- [ ] **Step 3: Test admin approval flow**

1. Login as admin on Admin app
2. Dashboard shows pending count = 1
3. Navigate to approvals → owners
4. Click verification → detail page
5. Approve → owner status becomes ACTIVE
6. Check email received

- [ ] **Step 4: Test user management**

1. Admin → Users → Customers → lock a customer
2. Customer cannot login
3. Unlock → customer can login again

- [ ] **Step 5: Final commit (if any remaining changes)**

Stage only the specific files that changed. Do not use `git add -A`.
