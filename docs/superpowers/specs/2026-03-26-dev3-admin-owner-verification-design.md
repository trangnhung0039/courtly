# Dev 3 — Admin Shell + Owner Verification

## Overview

Owner verification submission flow + admin approval workflow + admin dashboard shell. Phase 1 scope: chỉ owner verification approval, chưa có branch/bank account approval.

## Scope

### Included (Phase 1)

- Owner verification submission (4-step wizard)
- Owner verification status page
- Admin dashboard shell (glassmorphism sidebar)
- Admin approval queue (owner verifications)
- Admin review detail page (approve/reject/request revision)
- Admin user management (list, search, lock/unlock)
- Dashboard summary (pending counts)
- Email notifications via Resend (approve/reject/revision)

### Excluded (Phase 2+)

- Branch approval (depends on branch module — Dev 2)
- Bank account approval
- Phone OTP verification
- Real-time Socket.io notifications (Phase 1 dùng polling)
- Revenue/booking dashboard data

## Shared Package (`packages/shared`)

### Constants

File `src/constants/verification-status.js`:

```js
export const VERIFICATION_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  REVISION_REQUESTED: 'REVISION_REQUESTED',
}
```

File `src/constants/id-type.js`:

```js
export const ID_TYPE = {
  CCCD: 'CCCD',
  BUSINESS_LICENSE: 'BUSINESS_LICENSE',
}
```

File `src/constants/bank-account-status.js`:

```js
export const BANK_ACCOUNT_STATUS = {
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
}
```

File `src/constants/branch-status.js`:

```js
export const BRANCH_STATUS = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  REJECTED: 'REJECTED',
  REVISION_REQUESTED: 'REVISION_REQUESTED',
  DRAFT: 'DRAFT',
  DELETED: 'DELETED',
}
```

File `src/constants/admin-action.js`:

```js
export const ADMIN_ACTION = {
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
  REQUEST_REVISION: 'REQUEST_REVISION',
}
```

Update `src/constants/index.js` to re-export all new constants.

### Validation Schemas

File `src/validation/owner.js`:

```js
import { z } from 'zod'
import { ID_TYPE } from '@courtly/shared/constants'

const VN_PHONE = /^0[3-9]\d{8,9}$/

export const verificationSubmissionSchema = z.object({
  owner_name: z.string().min(2).max(100),
  phone: z.string().regex(VN_PHONE, 'Số điện thoại không hợp lệ'),
  email: z.string().email(),

  id_type: z.nativeEnum(ID_TYPE),
  id_card_number: z.string().min(9).max(20),
  id_card_issued_date: z.string().date(),
  id_card_issued_place: z.string().min(2).max(100),
  id_card_front_url: z.string().url(),
  id_card_back_url: z.string().url(),

  court_photo_overview: z.string().url(),
  court_photo_signage: z.string().url(),
  court_photo_playing: z.string().url(),
  court_photo_exterior: z.string().url(),

  branch_name: z.string().min(2).max(150),
  address: z.string().min(5).max(255),
  district: z.string().min(1).max(50),
  city: z.string().min(1).max(50),
  google_maps_link: z.string().url()
    .regex(/google\.com\/maps|goo\.gl/, 'Link phải là Google Maps'),

  agreed_terms: z.literal(true, {
    errorMap: () => ({ message: 'Vui lòng đồng ý điều khoản sử dụng' }),
  }),
  agreed_accuracy: z.literal(true, {
    errorMap: () => ({
      message: 'Vui lòng xác nhận thông tin chính xác',
    }),
  }),
})
```

File `src/validation/admin.js`:

```js
import { z } from 'zod'
import { ADMIN_ACTION } from '@courtly/shared/constants'

export const approvalActionSchema = z.object({
  action: z.nativeEnum(ADMIN_ACTION),
  note: z.string().max(1000).optional(),
}).refine(
  (d) => d.action === 'APPROVE' || (d.note && d.note.trim().length > 0),
  { message: 'Ghi chú là bắt buộc', path: ['note'] }
)

export const customerStatusSchema = z.object({
  status: z.enum(['LOCKED', 'ACTIVE']),
  reason: z.string().max(500).optional(),
})
```

Update `src/validation/index.js` to re-export.

## Owner Backend (`apps/api/src/modules/owner/`)

### Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/v1/owner/verification` | Owner, status=PENDING_VERIFICATION | Submit verification lần đầu |
| `GET` | `/api/v1/owner/verification` | Owner | Xem verification status + data |
| `PUT` | `/api/v1/owner/verification` | Owner, status=REVISION_REQUESTED | Sửa và resubmit |

### File Structure

```
src/modules/owner/
├── owner.routes.js
├── owner.controller.js
├── owner.service.js
└── owner.validation.js   (import from @courtly/shared)
```

### POST /api/v1/owner/verification

**Guard:** `authenticate` → `authorize('OWNER')` → `validate(verificationSubmissionSchema)`

**Logic:**
1. Check user.emailVerified === true, else 403 "Vui lòng xác minh email trước"
2. Check user.status === 'PENDING_VERIFICATION', else 403 "Tài khoản không ở trạng thái cần xác minh"
3. Check no existing OwnerVerification for this user, else 409 "Bạn đã nộp hồ sơ xác minh rồi"
4. Create OwnerVerification record with status PENDING
5. Return 201 with verification data

**Response:** `{ data: { id, status, created_at } }`

### GET /api/v1/owner/verification

**Guard:** `authenticate` → `authorize('OWNER')`

**Logic:**
1. Find OwnerVerification by owner_id
2. If not found, return 404 "Chưa có hồ sơ xác minh"
3. Return full verification data including admin_note

**Response:** `{ data: { id, status, admin_note, ...all fields, created_at, reviewed_at } }`

### PUT /api/v1/owner/verification

**Guard:** `authenticate` → `authorize('OWNER')` → `validate(verificationSubmissionSchema)`

**Logic:**
1. Find existing OwnerVerification by owner_id
2. Check verification.status === 'REVISION_REQUESTED', else 403 "Chỉ có thể chỉnh sửa hồ sơ khi được yêu cầu bổ sung"
3. Update all fields, reset status to PENDING, clear admin_note. User status remains PENDING_VERIFICATION (no change needed)
4. Return 200 with updated data

**Response:** `{ data: { id, status, created_at } }`

## Admin Backend (`apps/api/src/modules/admin/`)

### Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/admin/dashboard` | Admin | Pending approval counts |
| `GET` | `/api/v1/admin/approvals/owners` | Admin | List verifications |
| `GET` | `/api/v1/admin/approvals/owners/:id` | Admin | Verification detail |
| `POST` | `/api/v1/admin/approvals/owners/:id/review` | Admin | Approve/reject/revision |
| `GET` | `/api/v1/admin/users/customers` | Admin | List customers |
| `GET` | `/api/v1/admin/users/customers/:id` | Admin | Customer detail |
| `PATCH` | `/api/v1/admin/users/customers/:id/status` | Admin | Lock/unlock |
| `GET` | `/api/v1/admin/users/owners` | Admin | List owners |
| `GET` | `/api/v1/admin/users/owners/:id` | Admin | Owner detail |

### File Structure

```
src/modules/admin/
├── admin.routes.js
├── admin.controller.js
├── admin.service.js
└── admin.validation.js   (import from @courtly/shared)
```

### GET /api/v1/admin/dashboard

**Guard:** `authenticate` → `authorize('ADMIN')`

**Logic:** Count records with pending status across 3 tables.

**Response (nested structure matches admin module spec for forward compatibility):**

```json
{
  "data": {
    "pending_approvals": {
      "owners": 5,
      "branches": 0,
      "bank_accounts": 0
    }
  }
}
```

### GET /api/v1/admin/approvals/owners

**Guard:** `authenticate` → `authorize('ADMIN')`

**Query params:** `page` (default 1), `limit` (default 20), `status` (optional filter), `search` (optional, matches owner_name or phone)

**Logic:**
1. Query OwnerVerification with filters, join User for avatar/email
2. Paginate with offset/limit
3. Return list + meta (total, page, limit, total_pages)

**Response:**

```json
{
  "data": [
    {
      "id": "uuid",
      "owner_name": "Nguyễn Văn A",
      "phone": "0901234567",
      "email": "a@example.com",
      "status": "PENDING",
      "created_at": "2026-03-26T10:00:00Z",
      "avatar_url": null
    }
  ],
  "meta": { "total": 50, "page": 1, "limit": 20, "total_pages": 3 }
}
```

### GET /api/v1/admin/approvals/owners/:id

**Guard:** `authenticate` → `authorize('ADMIN')`

**Logic:**
1. Find OwnerVerification by id, include User data
2. If not found, 404 "Hồ sơ xác minh không tồn tại"
3. Return all fields including photo URLs

**Response:** `{ data: { ...all verification fields, avatar_url, user_email, user_created_at } }`

### POST /api/v1/admin/approvals/owners/:id/review

**Guard:** `authenticate` → `authorize('ADMIN')` → `validate(approvalActionSchema)`

**Precondition:** Verification status must be PENDING, else 409 `ALREADY_REVIEWED` "Hồ sơ này đã được xử lý". Use optimistic locking: `UPDATE ... WHERE status = 'PENDING'` and check affected rows = 1 to prevent concurrent reviews.

**Logic by action:**

**APPROVE:**
1. Update verification: status → APPROVED, reviewed_by → admin.id, reviewed_at → now
2. Update user: status → ACTIVE
3. Send approval email via Resend

**REJECT:**
1. Update verification: status → REJECTED, admin_note → note, reviewed_by, reviewed_at
2. Send rejection email with reason

**REQUEST_REVISION:**
1. Update verification: status → REVISION_REQUESTED, admin_note → note, reviewed_by, reviewed_at
2. Update user: status → PENDING_VERIFICATION (allow resubmit)
3. Send revision request email with notes

Note: `note` is required for REJECT and REQUEST_REVISION — enforced at Zod schema level via `.refine()`.

**Response:** `{ data: { id, status, reviewed_at } }`

### GET /api/v1/admin/users/customers

**Guard:** `authenticate` → `authorize('ADMIN')`

**Query params:** `page`, `limit`, `search` (name/email/phone), `status` (ACTIVE/LOCKED)

**Logic:** Query User where role=CUSTOMER, paginate.

**Response:** `{ data: [...users], meta: { total, page, limit, total_pages } }`

### GET /api/v1/admin/users/customers/:id

**Guard:** `authenticate` → `authorize('ADMIN')`

**Response:** `{ data: { id, name, email, phone, avatar_url, status, created_at } }`

### PATCH /api/v1/admin/users/customers/:id/status

**Guard:** `authenticate` → `authorize('ADMIN')` → `validate(customerStatusSchema)`

**Body:** `{ status: "LOCKED" | "ACTIVE", reason?: string }`

**Logic:**
1. Find user, verify role=CUSTOMER. If not found or wrong role, 404 `USER_NOT_FOUND`
2. If locking: set status → LOCKED, delete all refresh tokens from Redis (`refresh:userId:*`)
3. If unlocking: set status → ACTIVE
4. Send email notification (include reason if provided)

**Response:** `{ data: { id, status } }`

### GET /api/v1/admin/users/owners + /:id

Same pattern as customers, but role=OWNER. Detail endpoint includes OwnerVerification data joined.

## Owner Frontend (`apps/owner/`)

### Route Structure

```
src/app/
├── (auth)/            ← existing
├── (main)/
│   ├── layout.tsx     ← simple header, no sidebar yet
│   └── verification/
│       ├── page.tsx          ← 4-step wizard
│       └── status/
│           └── page.tsx      ← status display
```

### Verification Wizard (`/verification`)

**Single page, 4 steps managed by local state:**

**Step 1 — Thông tin chủ sân:**
- owner_name (text input)
- phone (text input, VN format mask)
- email (text input, pre-filled from auth)
- agreed_terms (checkbox)
- agreed_accuracy (checkbox)

**Step 2 — Giấy tờ tùy thân:**
- id_type (radio: CCCD / Giấy phép kinh doanh)
- id_card_number (text)
- id_card_issued_date (date picker)
- id_card_issued_place (text)
- Upload id_card_front (drag-drop + preview)
- Upload id_card_back (drag-drop + preview)

**Step 3 — Ảnh cơ sở:**
- court_photo_overview (upload + preview)
- court_photo_signage (upload + preview)
- court_photo_playing (upload + preview)
- court_photo_exterior (upload + preview)
- Mỗi ảnh có label mô tả rõ cần chụp gì

**Step 4 — Thông tin cơ sở + Xác nhận:**
- branch_name (text)
- address (text)
- district (text)
- city (dropdown — danh sách tỉnh/thành VN)
- google_maps_link (text, optional)
- Review summary: hiển thị tất cả data đã nhập dạng read-only
- Submit button

**UX details:**
- Progress bar trên cùng: 4 step indicators (StepIndicator component)
- Nút "Tiếp tục" validate step hiện tại trước khi chuyển
- Nút "Quay lại" giữ nguyên data
- Form data lưu trong Zustand store (persist across steps, clear on submit success)
- Upload ảnh: dùng existing Cloudinary upload endpoint, nhận URL, lưu URL vào form state. Validate file: JPG/PNG, max 5MB, min 1MP (per owner module spec)
- Submit: POST `/api/v1/owner/verification` với tất cả data
- Sau submit thành công: redirect sang `/verification/status`

### Verification Status Page (`/verification/status`)

**Layout:**
- Status badge lớn ở giữa (icon + text + color theo status)
- PENDING: clock icon, amber, "Đang chờ xét duyệt"
- APPROVED: check-circle icon, green, "Đã được duyệt"
- REJECTED: x-circle icon, red, "Hồ sơ bị từ chối"
- REVISION_REQUESTED: pencil icon, blue, "Cần bổ sung thông tin"
- Admin note hiển thị khi có (card với background grey-25)
- Nút "Chỉnh sửa hồ sơ" khi REVISION_REQUESTED → navigate về `/verification` pre-filled
- Timeline: ngày submit, ngày review (nếu có)

**Data fetching:** GET `/api/v1/owner/verification` on mount + polling mỗi 30s

### Components

**`StepIndicator`** — Horizontal stepper, 4 circles connected by lines. Active=primary fill, completed=check icon, upcoming=grey outline.

**`PhotoUploader`** — Click/drag-drop zone, shows thumbnail preview after upload, loading spinner during upload, error state, remove button. Calls Cloudinary upload endpoint.

**`VerificationStatusBadge`** — Large centered badge with icon, label, color mapped from status enum.

### State Management

File `src/stores/verification-store.ts`:

```ts
interface VerificationFormData {
  // Step 1
  owner_name: string
  phone: string
  email: string
  agreed_terms: boolean
  agreed_accuracy: boolean
  // Step 2
  id_type: 'CCCD' | 'BUSINESS_LICENSE'
  id_card_number: string
  id_card_issued_date: string
  id_card_issued_place: string
  id_card_front_url: string
  id_card_back_url: string
  // Step 3
  court_photo_overview: string
  court_photo_signage: string
  court_photo_playing: string
  court_photo_exterior: string
  // Step 4
  branch_name: string
  address: string
  district: string
  city: string
  google_maps_link: string
}

interface VerificationStore {
  currentStep: number
  formData: Partial<VerificationFormData>
  setStep: (step: number) => void
  updateFormData: (data: Partial<VerificationFormData>) => void
  reset: () => void
}
```

## Admin Frontend (`apps/admin/`)

### Route Structure

```
src/app/
├── (auth)/                    ← existing (login)
├── (main)/
│   ├── layout.tsx             ← AdminLayout (sidebar + content)
│   ├── dashboard/
│   │   └── page.tsx
│   ├── approvals/
│   │   └── owners/
│   │       ├── page.tsx       ← list
│   │       └── [id]/
│   │           └── page.tsx   ← detail + review
│   └── users/
│       ├── customers/
│       │   ├── page.tsx       ← list
│       │   └── [id]/
│       │       └── page.tsx   ← detail
│       └── owners/
│           ├── page.tsx       ← list
│           └── [id]/
│               └── page.tsx   ← detail
```

### AdminLayout

**Sidebar (glassmorphism):**
- `bg-white/70 backdrop-blur-xl border-r border-white/20`
- Width: 260px desktop, full-screen overlay on mobile
- Logo + app name top
- Nav items with Phosphor icons:
  - Dashboard (`SquaresFour`)
  - Duyệt hồ sơ (`ClipboardCheck`) → sub: Owner verification
  - Quản lý người dùng (`Users`) → sub: Customers, Owners
- Active item: `bg-primary/10 text-primary` with left accent bar
- Collapse: hamburger toggle on mobile, sidebar slides in with backdrop overlay

**Main content area:**
- `flex-1 overflow-auto`
- Page header: breadcrumb + page title
- Content padding: 24px mobile, 32px desktop

### Dashboard Page

**3 overview cards in a row (grid cols-3 on desktop, cols-1 on mobile):**

| Card | Icon | Label | Data source |
|------|------|-------|-------------|
| Pending verifications | `ClipboardCheck` | Hồ sơ chờ duyệt | `pending_approvals.owners` |
| Pending branches | `Buildings` | Chi nhánh chờ duyệt | `pending_approvals.branches` |
| Pending bank accounts | `Bank` | Tài khoản ngân hàng chờ duyệt | `pending_approvals.bank_accounts` |

**Card style:** `bg-white rounded-2xl p-6 shadow-md border border-grey-100`. Count number large (H4 Bold), label below (Regular 14px grey-500). Click navigates to respective approval list.

**Polling:** Fetch `GET /api/v1/admin/dashboard` on mount + every 30 seconds.

### Approvals — Owner List (`/approvals/owners`)

**Page header:** "Duyệt hồ sơ Owner" + filter dropdown (Tất cả / Chờ duyệt / Đã duyệt / Từ chối / Yêu cầu bổ sung)

**DataTable columns:**
| Column | Width | Content |
|--------|-------|---------|
| Owner | flex | Avatar circle + name + email |
| SĐT | 140px | Phone number |
| Ngày nộp | 140px | Relative date (2 ngày trước) |
| Trạng thái | 160px | StatusBadge |
| Action | 80px | "Xem" link → detail page |

**Features:**
- Search bar: filter by name or phone
- Pagination: 20 items per page, prev/next buttons
- Empty state: "Không có hồ sơ nào" illustration

### Approvals — Owner Detail (`/approvals/owners/[id]`)

**Layout: 2-column on desktop, single column on mobile**

**Left column (content):**
- Section 1: Thông tin chủ sân (name, phone, email)
- Section 2: Giấy tờ tùy thân (id type, number, issued date/place, front/back images — clickable to zoom)
- Section 3: Ảnh cơ sở (4 photos in 2×2 grid, clickable to zoom)
- Section 4: Thông tin cơ sở (branch name, address, district, city, maps link)

**Right column (actions — sticky on desktop):**
- StatusBadge current
- Submitted date, reviewed date (if any)
- Textarea: "Ghi chú cho owner"
- 3 action buttons stacked:
  - "Duyệt hồ sơ" — green, confirm dialog before action
  - "Yêu cầu bổ sung" — amber, requires note
  - "Từ chối" — red, requires note, confirm dialog

**After action:** Toast notification + redirect to list

### Users — Customer List (`/users/customers`)

**DataTable columns:** Name, Email, SĐT, Trạng thái (ACTIVE/LOCKED), Ngày tạo, Action (Xem)

**Features:** Search, status filter, pagination

### Users — Customer Detail (`/users/customers/[id]`)

- Profile info card (avatar, name, email, phone, created_at)
- Status badge + Lock/Unlock toggle button
- Lock: confirm dialog "Bạn có chắc muốn khóa tài khoản này?"
- Unlock: same confirm dialog

### Users — Owner List/Detail

Same pattern as customers. Owner detail includes verification info section (status, submitted date, reviewed date).

### Reusable Components

**`DataTable`** — Props: columns config, data, loading, pagination (page, totalPages, onPageChange), onSearch, filters.

**`StatusBadge`** — Maps status → color + label:
- PENDING → amber bg, "Chờ duyệt"
- APPROVED / ACTIVE → green bg, "Đã duyệt" / "Hoạt động"
- REJECTED → red bg, "Từ chối"
- REVISION_REQUESTED → blue bg, "Yêu cầu bổ sung"
- LOCKED → grey bg, "Đã khóa"

**`DashboardCard`** — Icon + count (H4) + label (body small) + onClick.

**`ConfirmDialog`** — Modal with title, description, cancel + confirm buttons. Destructive variant (red confirm button).

**`ImageViewer`** — Lightbox overlay for viewing uploaded photos full-size.

### API Client

File `src/lib/api.ts` — extend existing fetch wrapper with admin endpoints:

```ts
// Admin
getAdminDashboard()
getOwnerVerifications(params)
getOwnerVerification(id)
reviewOwnerVerification(id, body)
getCustomers(params)
getCustomer(id)
updateCustomerStatus(id, body)
getOwners(params)
getOwner(id)
```

## Email Templates

Extend `@courtly/email` package with 3 new templates:

### verification-approved

Subject: "Hồ sơ xác minh đã được duyệt — Courtly"
Body: Chào {owner_name}, hồ sơ xác minh của bạn đã được duyệt. Bạn có thể đăng nhập và bắt đầu quản lý sân.

### verification-rejected

Subject: "Hồ sơ xác minh không được chấp nhận — Courtly"
Body: Chào {owner_name}, hồ sơ xác minh bị từ chối. Lý do: {admin_note}. Vui lòng liên hệ hỗ trợ.

### verification-revision

Subject: "Hồ sơ xác minh cần bổ sung — Courtly"
Body: Chào {owner_name}, hồ sơ cần bổ sung thông tin. Nội dung: {admin_note}. Vui lòng đăng nhập và cập nhật hồ sơ.

## Error Messages (Vietnamese)

| Code | Message |
|------|---------|
| EMAIL_NOT_VERIFIED | Vui lòng xác minh email trước |
| ALREADY_SUBMITTED | Bạn đã nộp hồ sơ xác minh rồi |
| NOT_PENDING_VERIFICATION | Tài khoản không ở trạng thái cần xác minh |
| REVISION_ONLY | Chỉ có thể chỉnh sửa hồ sơ khi được yêu cầu bổ sung |
| VERIFICATION_NOT_FOUND | Hồ sơ xác minh không tồn tại |
| NOTE_REQUIRED_REJECT | Vui lòng nhập lý do từ chối |
| NOTE_REQUIRED_REVISION | Vui lòng nhập nội dung cần bổ sung |
| USER_NOT_FOUND | Người dùng không tồn tại |
| ALREADY_REVIEWED | Hồ sơ này đã được xử lý |
| AGREE_TERMS | Vui lòng đồng ý điều khoản sử dụng |
| AGREE_ACCURACY | Vui lòng xác nhận thông tin chính xác |

## Prisma Schema Changes

Before implementation, apply these changes to `apps/api/prisma/schema.prisma`:

1. `id_card_number`: Change `@db.VarChar(12)` → `@db.VarChar(20)` (business license numbers can exceed 12 chars)
2. Add `updatedAt` field to OwnerVerification: `updatedAt DateTime @default(now()) @updatedAt @map("updated_at") @db.Timestamptz()`

Then run `pnpm db:push`.

## Implementation Order

1. **Shared package** — constants + validation schemas
2. **Owner backend** — routes, controller, service (3 endpoints)
3. **Admin backend** — routes, controller, service (9 endpoints)
4. **Email templates** — 3 verification email templates
5. **Owner frontend** — verification wizard + status page
6. **Admin frontend** — layout + dashboard + approval pages + user management
