# Backend Gaps Fix — Design Spec

## Problem

Audit of 11 backend modules against specs in `docs/modules/` revealed gaps:
- 5 missing endpoints (owner)
- 2 missing endpoints (admin)
- 1 missing feature (reports in review)
- 1 missing feature (reputation in loyalty)
- 10 admin route path mismatches
- 7 background job workers not implemented
- ~10 notification types not triggered

## Work Packages

Five packages in dependency order. WP1–3 are independent. WP4 depends on WP3. WP5 depends on WP4.

---

## WP1: Admin Path Alignment

### Route Renames (admin.routes.js)

| Current Path | Target Path |
|---|---|
| `GET /admin/users/customers` | `GET /admin/customers` |
| `GET /admin/users/customers/:id` | `GET /admin/customers/:id` |
| `PATCH /admin/users/customers/:id/status` | `PATCH /admin/customers/:id/lock` |
| `GET /admin/users/owners` | `GET /admin/owners` |
| `GET /admin/users/owners/:id` | `GET /admin/owners/:id` |
| `POST /admin/approvals/owners/:id/review` | `POST /admin/approvals/owners/:id` |
| `POST /admin/approvals/branches/:id/review` | `POST /admin/approvals/branches/:id` |
| `GET /admin/approvals/banks` | `GET /admin/approvals/bank-accounts` |
| `GET /admin/approvals/banks/:id` | `GET /admin/approvals/bank-accounts/:id` |
| `POST /admin/approvals/banks/:id/review` | `POST /admin/approvals/bank-accounts/:id` |

### Schema Change: Customer Lock

Replace `customerStatusSchema` (`{status, reason}`) with `customerLockSchema`:
```
{ action: "lock" | "unlock", reason: string (required when lock) }
```

Update `admin.service.js` `updateCustomerStatus` to accept `{action, reason}` instead of `{status, reason}`.

### New Endpoints

**`GET /admin/revenue/export`** (admin-config.routes.js)
- Auth: ADMIN
- Queue BullMQ export job → return 202 `{ data: { message: "Đang xử lý, sẽ gửi thông báo khi hoàn tất" } }`
- Worker generates data → creates notification with download info

**`POST /admin/config/fees/calculate`** (admin-config.routes.js)
- Auth: ADMIN
- Body: `{ estimated_revenue: int, plan: enum }`
- Reuse `calculateFees()` from `owner-finance.service.js`

### Tests to Update

Update `tests/admin.test.js` and `tests/admin-features.test.js` to use new paths.

---

## WP2: Owner Missing Endpoints

### 2.1 Verification Phone OTP

**`POST /api/v1/owner/verification/verify-phone`** (owner.routes.js)
- Auth: OWNER
- Body: `{ phone: "0901234567" }`
- Logic: Reuse `generateOtp()` and `sendOtpEmail()` from auth.service.js (extract to shared `lib/otp.js`)
- Store: `otp:phone:{phone}` in Redis, TTL 300s
- Response: `{ data: { message: "Mã OTP đã được gửi" } }`

### 2.2 Verification Status

**`GET /api/v1/owner/verification/status`** (owner.routes.js)
- Auth: OWNER
- Response: `{ data: { status, admin_note, created_at, reviewed_at } }`
- Simplified view of existing `getVerification()` — just return 4 fields

### 2.3 Fee Upgrade

**`POST /api/v1/owner/finance/fees/upgrade`** (owner-finance.routes.js)
- Auth: OWNER
- Body: `{ plan: "PREMIUM" }`
- Logic:
  1. Check plan != current plan
  2. Check plan is higher tier
  3. Create PayOS payment link for monthly_fee
  4. Return `{ data: { payment_url, plan, monthly_fee } }`
- If PayOS not configured: throw `PAYMENT_FAILED`

### 2.4 Fee History

**`GET /api/v1/owner/finance/fees/history`** (owner-finance.routes.js)
- Auth: OWNER
- Query: page, limit
- Read from payments table where type = subscription (or create a new `subscription_payments` tracking)
- For now: return empty array with message (no subscription payment records exist yet)

### 2.5 Tier History

**`GET /api/v1/owner/tier/history`** (owner-tier.routes.js)
- Auth: OWNER
- Returns last 6 months of tier snapshots
- For now: return current tier as single entry (snapshots need monthly job to populate)

### 2.6 Upload Endpoints

New file: `apps/api/src/modules/upload/upload.routes.js`

**`POST /api/v1/upload/id-card`**
- Auth: OWNER
- multer: single file, 5MB max, JPG/PNG
- Cloudinary folder: `courtly/verifications/{userId}/id-card`
- Response: `{ data: { url: "https://..." } }`

**`POST /api/v1/upload/court-photos`**
- Auth: OWNER
- multer: array up to 4 files, 5MB each, JPG/PNG
- Cloudinary folder: `courtly/verifications/{userId}/court-photos`
- Response: `{ data: { urls: ["https://...", ...] } }`

Register in app.js: `app.use('/api/v1/upload', uploadRoutes)`

---

## WP3: Reports + Reputation + Badges

### 3.1 Reports

New files: `apps/api/src/modules/report/report.routes.js`, `report.controller.js`, `report.service.js`, `report.validation.js`

**`POST /api/v1/reports`**
- Auth: CUSTOMER
- Body: `{ branch_id: UUID, reason: enum(WRONG_INFO|LOW_QUALITY|INAPPROPRIATE|OTHER), description?: string }`
- Validation:
  - Branch must exist and be ACTIVE
  - Max 3 reports/day per customer (count from DB where customerId + createdAt >= today)
  - If exceeded: 429 `REPORT_LIMIT`
- Logic: Create report with status PENDING, notify admin
- Response: 201 `{ data: { id, status: "PENDING" } }`

Register in app.js: `app.use('/api/v1/reports', reportRoutes)`

### 3.2 Reputation Endpoint

**`GET /api/v1/loyalty/me/reputation`** (loyalty.routes.js)
- Auth: CUSTOMER
- Read from customerTierRecord: reputationScore, onTimeRate, cancellationRate, totalCompleted, totalReviews, badges
- Response:
```json
{
  "data": {
    "reputation_score": 92,
    "on_time_rate": 98.5,
    "cancellation_rate": 1.5,
    "total_completed": 42,
    "total_reviews": 15,
    "badges": ["trusted", "frequent"]
  }
}
```

### 3.3 Badge Calculation

Function `calculateBadges(tierRecord)` in loyalty.service.js:
- `trusted`: reputationScore >= 90
- `frequent`: totalCompleted >= 50
- `vip`: tier === 'PLATINUM'

Update badges on customerTierRecord whenever reputation is recalculated.

---

## WP4: Background Job Workers

All workers in `apps/api/src/jobs/workers/`. Register in `apps/api/src/jobs/index.js`.

### 4.1 booking-expiry.worker.js
- Queue: `booking`, job name: `check-expiry`
- Schedule: every 30 seconds (already configured in index.js)
- Logic:
  1. `SELECT * FROM bookings WHERE status = 'PENDING' AND expiresAt < NOW()`
  2. For each: update status=CANCELLED, delete Redis lock `booking_lock:{courtId}:{date}:{startTime}`
  3. Log count

### 4.2 loyalty-expiry.worker.js
- Queue: `loyalty`, job name: `check-expiry`
- Schedule: daily 00:00 (already configured)
- Logic:
  1. Find positive points logs where expiresAt < now AND no offsetting negative entry
  2. Create negative log entries (source=EXPIRED)
  3. Recalculate activePoints on customerTierRecord
  4. Send POINTS_EXPIRED notification

### 4.3 loyalty-warning.worker.js
- Queue: `loyalty`, job name: `expiry-warning`
- Schedule: daily 09:00 (already configured)
- Logic:
  1. Find points expiring within 30 days
  2. Send POINTS_EXPIRING notification with points amount and expiry date

### 4.4 birthday.worker.js
- Queue: `loyalty`, job name: `birthday`
- Schedule: daily 08:00 (already configured)
- Logic:
  1. Find users where dateOfBirth month+day = today
  2. Award base 100 points (Gold ×2, Platinum ×3)
  3. Create log entry source=BIRTHDAY
  4. Send BIRTHDAY notification

### 4.5 customer-tier.worker.js
- Queue: `tier`, job name: `customer-recalculate`
- Schedule: daily 02:00 (already configured)
- Logic:
  1. For each customerTierRecord:
     - Calculate tier from totalPoints thresholds (Bronze<1000, Silver<2500, Gold<5000, Platinum>=5000)
     - If tier changed: update, send TIER_CHANGE notification

### 4.6 owner-tier.worker.js
- Queue: `tier`, job name: `owner-recalculate`
- Schedule: monthly 1st 01:00 (already configured)
- Logic:
  1. For each ownerTierRecord:
     - Check monthlyBookings + avgRating against thresholds
     - Apply grace month if downgrading
     - Update tier if changed

### 4.7 reputation.worker.js
- Queue: `booking` (on-demand, queued from cancel)
- Logic:
  1. Recalculate for userId:
     - onTimeRate = completed / (completed + no_show) × 100
     - cancellationRate = cancelled / total × 100
     - reputationScore = 100 - (cancellationRate × 5) (capped 0-100)
  2. Calculate badges
  3. Update customerTierRecord

---

## WP5: Notification Type Coverage

Add `notify()` calls (from `notification.service.js`) to these locations:

| Type | Trigger Location | Recipient |
|---|---|---|
| `BOOKING_NEW` | payment.service.js webhook on CONFIRMED | Owner |
| `BOOKING_CANCELLED` | booking.service.js cancelBooking | Owner |
| `PAYMENT_CONFIRMED` | payment.service.js webhook | Customer |
| `POINTS_EARNED` | payment.service.js after loyalty credit | Customer |
| `POINTS_EXPIRING` | loyalty-warning.worker.js | Customer |
| `POINTS_EXPIRED` | loyalty-expiry.worker.js | Customer |
| `TIER_CHANGE` | customer-tier.worker.js / owner-tier.worker.js | User |
| `BIRTHDAY` | birthday.worker.js | Customer |
| `APPROVAL_RESULT` | admin.service.js reviewOwnerVerification/reviewBranch/reviewBankAccount | Owner |
| `ACCOUNT_LOCKED` | admin.service.js updateCustomerStatus (lock) | Customer |

Check each location — if notify() already exists, skip. If missing, add.

---

## Files Changed Summary

### New Files
- `apps/api/src/modules/report/report.routes.js`
- `apps/api/src/modules/report/report.controller.js`
- `apps/api/src/modules/report/report.service.js`
- `apps/api/src/modules/report/report.validation.js`
- `apps/api/src/modules/upload/upload.routes.js`
- `apps/api/src/modules/upload/upload.controller.js`
- `apps/api/src/jobs/workers/booking-expiry.worker.js`
- `apps/api/src/jobs/workers/loyalty-expiry.worker.js`
- `apps/api/src/jobs/workers/loyalty-warning.worker.js`
- `apps/api/src/jobs/workers/birthday.worker.js`
- `apps/api/src/jobs/workers/customer-tier.worker.js`
- `apps/api/src/jobs/workers/owner-tier.worker.js`
- `apps/api/src/jobs/workers/reputation.worker.js`
- `apps/api/src/lib/otp.js` (extracted from auth)
- `apps/api/tests/report.test.js`

### Modified Files
- `apps/api/src/modules/admin/admin.routes.js` (path renames)
- `apps/api/src/modules/admin/admin.service.js` (lock schema change)
- `apps/api/src/modules/admin/admin-config.routes.js` (+2 endpoints)
- `apps/api/src/modules/admin/admin-config.service.js` (+2 functions)
- `apps/api/src/modules/owner/owner.routes.js` (+2 endpoints)
- `apps/api/src/modules/owner/owner.service.js` (+verification status)
- `apps/api/src/modules/owner/owner-finance.routes.js` (+2 endpoints)
- `apps/api/src/modules/owner/owner-finance.service.js` (+upgrade, history)
- `apps/api/src/modules/owner/owner-tier.routes.js` (+1 endpoint)
- `apps/api/src/modules/owner/owner-tier.service.js` (+tier history)
- `apps/api/src/modules/loyalty/loyalty.routes.js` (+1 endpoint)
- `apps/api/src/modules/loyalty/loyalty.service.js` (+reputation, badges)
- `apps/api/src/modules/booking/booking.service.js` (+notify calls, +queue reputation)
- `apps/api/src/modules/payment/payment.service.js` (+notify calls)
- `apps/api/src/jobs/index.js` (import and start workers)
- `apps/api/src/app.js` (+report routes, +upload routes)
- `apps/api/tests/admin.test.js` (path updates)
- `apps/api/tests/admin-features.test.js` (path updates)
- `apps/api/tests/owner-features.test.js` (+new endpoint tests)

## Testing Strategy

- Update existing admin tests for new paths
- Write new tests for: reports, reputation, upload, fee calculate
- Background jobs: test worker logic with mocked DB/Redis (unit tests)
- Run full suite after each WP to ensure no regressions
