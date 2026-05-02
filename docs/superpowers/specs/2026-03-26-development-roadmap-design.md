# Development Roadmap — Courtly

## Tổng quan

Chia phát triển Courtly thành 5 phase (P0–P4), 3 dev làm song song theo chiến lược **Vertical Slice** — mỗi phase kết thúc có feature chạy end-to-end, demo được.

**Team:** 3 developers
**Chiến lược:** Vertical Slice — chia theo luồng người dùng, không chia theo layer

---

## Dependency Graph

```
Auth ──→ User
  │
  ├──→ Branch/Court ──→ Booking ──→ Payment
  │         │              │           │
  │         │              ├──→ Review  │
  │         │              │           │
  │         │              └──→ Loyalty/Tier
  │         │
  │         └──→ Owner Dashboard
  │
  └──→ Admin (Approval) ──→ Admin (Analytics)

Notification ←── cross-cutting (mọi module đều emit)
Voucher ←── depends on Booking + Payment (basic CRUD ở P2, advanced ở P4)
```

---

## Phase 0 — Foundation (~1 tuần)

**Mục tiêu:** Monorepo chạy được, database có schema, dev workflow hoàn chỉnh.

### Dev 1 — Infrastructure & Database

| Task | Chi tiết |
|------|----------|
| Docker Compose | PostgreSQL 16 + Redis 7, healthcheck, persistent volumes |
| Prisma schema | Toàn bộ tables từ `database-schema.md` |
| Seed data | Admin account, system_configs (loyalty rules, tier thresholds, fee config), 1 pre-approved ACTIVE owner (để Dev 2 test branch không bị block) |
| Migration | `prisma migrate dev` tạo initial migration |

### Dev 2 — Backend Boilerplate

| Task | Chi tiết |
|------|----------|
| Express.js setup | ESM, pino logger, graceful shutdown |
| Middleware stack | helmet, cors, rate-limit, authenticate, authorize, validate, error-handler |
| Shared package | `@courtly/shared` — Zod schemas, constants, enums, error codes, response helpers |
| API conventions | Response format `{ data, meta }` / `{ error: { code, message, details } }` |
| Health check | `GET /api/health` → db + redis status |
| Socket.io setup | Server init + Redis adapter (chưa có handler) |
| BullMQ setup | Queue definitions + worker boilerplate (chưa có job logic) |
| Upload service | Generic Cloudinary upload endpoints (`/api/v1/upload/image`, `/api/v1/upload/id-card`, `/api/v1/upload/court-photos`) — dùng chung cho verification + branch |

### Dev 3 — Frontend Shell

| Task | Chi tiết |
|------|----------|
| 3 Next.js apps | `web` (:3000), `owner` (:3002), `admin` (:3003) |
| Design system | Tailwind config (colors, spacing, shadows, radius từ CLAUDE.md design system) |
| Font setup | Google Sans variable font từ `packages/font/` |
| UI package | `@courtly/ui` — Button, Input, Toggle, Radio/Checkbox components |
| Layout shells | Nav (desktop + mobile), Footer (V2 Light), responsive container |
| Auth pages shell | Login, Register page layout (chưa có logic) |
| API client | Axios instance với interceptor (auth header, error transform, refresh token) |

### Exit Criteria

- [ ] `pnpm dev` bật cả 4 apps thành công
- [ ] Database có đủ tables, seed data (bao gồm 1 ACTIVE owner)
- [ ] `GET /api/health` trả `{ status: "ok", db: "ok", redis: "ok" }`
- [ ] 3 frontend apps hiển thị layout shell với Nav + Footer
- [ ] Ít nhất 1 Zod schema từ `@courtly/shared` validate đúng ở cả API (Node.js) và Web (Next.js)
- [ ] Constants enum values (USER_ROLES, BOOKING_STATUS...) import được từ cả API và frontend
- [ ] Design tokens (colors, spacing, shadows) match CLAUDE.md spec
- [ ] Upload endpoint `/api/v1/upload/image` trả URL Cloudinary

---

## Phase 1 — Auth + Branch + Admin Approval (~2-3 tuần)

**Mục tiêu:** Customer đăng ký → Owner tạo cơ sở → Admin duyệt. Luồng onboarding hoàn chỉnh.

### Dev 1 — Auth + User Module

**Backend (API):**
- Auth endpoints: register (Customer + Owner), login, logout, refresh token, forgot/reset password, Google OAuth
- User endpoints: get profile, update profile, change password, upload avatar
- JWT access (15 phút) + refresh token (7 ngày, rotation)
- Redis: login attempts, lockout, OTP, refresh tokens
- Middleware: authenticate (verify JWT), authorize (check role)

**Frontend (Web + Owner):**
- Login page (email/password + Google OAuth button)
- Register page — Customer (Web), Owner (Owner app)
- Forgot password flow (email → OTP → new password)
- Profile page (view + edit + avatar upload)
- Auth state management (Zustand store + persist)
- Protected route wrapper

### Dev 2 — Branch + Court Module

**Backend (API):**
- Branch CRUD: create (4-step wizard data), read (list + detail), update, soft delete
- Branch search: filter (city, district, amenities, price range), sort (rating, distance, price), pagination
- Court CRUD: create, read, update, lock/unlock
- Schedule API: get available slots for a court on a date
- Maintenance slots: owner create/delete
- Image upload (Cloudinary) for branch + court photos

> **Lưu ý:** Schedule API trong Phase 1 chỉ trả trạng thái `available` và `maintenance`. Trạng thái `booked`, `pending`, `event` sẽ hoạt động sau khi Phase 2 (Booking) hoàn thành.

**Frontend (Owner app):**
- Branch creation wizard (4 bước: thông tin cơ bản → địa chỉ & bản đồ → sân & giá → xác nhận)
- Branch list (owner's branches) với status badges
- Branch detail + edit
- Court management (add/edit/lock courts)
- Schedule calendar view (xem slot trống/bảo trì)
- Maintenance slot management

**Frontend (Web — Customer):**
- Branch search page (list view ưu tiên, map view với Leaflet/OSM là stretch goal)
- Search filters (city, district, amenities, price, rating)
- Branch detail page (info, courts, reviews placeholder, map)

> **Stretch goal:** Map view với Leaflet/OSM. Nếu không kịp Phase 1, chuyển sang đầu Phase 2 — list view đủ dùng.

### Dev 3 — Admin Shell + Approval Workflow + Owner Verification

**Backend (API):**
- Owner verification submission: `POST /api/v1/owner/verification` (4-step wizard data, upload ID card + court photos)
- Owner verification admin review: approve/reject/request revision
- Branch approval: admin review queue, approve/reject/request revision
- Bank account verification: admin review
- Admin user management: list users, lock/unlock, view details
- 3-level approval workflow (verification → branch → bank account)
- Admin dashboard summary: `GET /api/v1/admin/dashboard` (pending_approvals counts — revenue/booking fields populate ở phases sau)

**Frontend (Owner app):**
- Owner verification wizard (4 bước: thông tin cá nhân → giấy tờ tùy thân → thông tin cơ sở → xác nhận)
- Verification status page (pending/approved/rejected/revision requested)

**Frontend (Admin app):**
- Dashboard shell (sidebar nav + content area) với overview cards (pending counts)
- Approval queue: pending verifications, pending branches, pending bank accounts
- Review detail page (view submitted data, approve/reject with notes)
- User management: list, search, view detail, lock/unlock
- Status badges + filters (pending, approved, rejected)

### Exit Criteria

- [ ] Customer đăng ký, đăng nhập, chỉnh profile trên Web app
- [ ] Owner đăng ký, đăng nhập, submit verification trên Owner app
- [ ] Owner tạo branch (4-step wizard), thêm courts
- [ ] Admin duyệt verification → branch → bank account (3-level flow)
- [ ] Customer search branches (list view hoạt động)
- [ ] Customer xem branch detail + schedule (available + maintenance slots)
- [ ] Google OAuth hoạt động cho cả Customer + Owner
- [ ] Brute force protection hoạt động (lock sau 5 lần sai)
- [ ] Admin dashboard hiển thị pending approval counts

---

## Phase 2 — Booking + Payment + Notification (~4-5 tuần)

**Mục tiêu:** Customer đặt sân → thanh toán → nhận thông báo real-time. Core business flow.

> **Lưu ý timeline:** Phase này dày nhất (3 booking types + PayOS integration + notification system). Nếu cần cắt scope: defer LONG_TERM booking sang Phase 3, giữ HOURLY + EVENT trước.

### Dev 1 — Booking Module

**Backend (API):**
- Create booking (HOURLY, EVENT, LONG_TERM)
- Redis lock 10 phút cho khung giờ đang chờ thanh toán
- Booking status flow: PENDING → CONFIRMED (sau payment) → COMPLETED (sau giờ chơi) → hoặc CANCELLED
- Event booking: thêm event_name, num_participants, num_courts
- Long-term booking: generate booking_sessions, validate weekdays availability, apply discount
- Cancel booking (trước giờ chơi)
- Booking history (customer + owner view)
- BullMQ job: `booking:check-expiry` (30s interval) — PENDING quá 10 phút → CANCELLED
- BullMQ job: `booking:check-completion` (5 phút interval) — CONFIRMED + date+end_time < NOW() → COMPLETED (trigger escrow:disburse + loyalty points)
- Schedule conflict detection (Redis lock + DB check)

**Frontend (Web — Customer):**
- Booking flow 3 bước: chọn sân + giờ → xác nhận thông tin → thanh toán
- Schedule grid: interactive time slot picker
- Booking type selector (Theo giờ / Sự kiện / Dài hạn)
- Long-term: chọn ngày trong tuần + số tháng, preview lịch
- Event: form thêm thông tin sự kiện
- Booking history page (upcoming + past)
- Booking detail + cancel

### Dev 2 — Payment Module + Voucher/Points Infrastructure

**Backend (API):**
- Create payment link (PayOS API)
- PayOS webhook handler (verify signature, update booking + payment status)
- Return URL handler (redirect sau thanh toán)
- **Voucher basic CRUD**: create, read, validate, apply (check eligibility, uses_per_user, min_order, target_tiers, date range)
- **Voucher usage tracking**: voucher_usages table insert on payment
- Loyalty points deduction (check active_points, create negative log entry in loyalty_points_log)
- Price calculation: base price + service fee - voucher discount - points discount = final_amount
- Escrow tracking (payment COMPLETED but chưa giải ngân)
- BullMQ job: `escrow:disburse` (trigger sau booking COMPLETED — tính net amount sau phí nền tảng + phí cổng)

**Frontend (Web — Customer):**
- Payment page: tổng kết booking + chọn phương thức thanh toán
- Voucher input + auto-apply eligible vouchers
- Loyalty points toggle (dùng bao nhiêu điểm)
- Price breakdown display (gốc, phí dịch vụ, giảm giá, thực trả)
- Payment status page (đang xử lý → thành công/thất bại)
- Redirect flow từ PayOS về app

> **Phase 4 sẽ bổ sung:** Voucher management UI cho Owner + Admin, voucher analytics, advanced promo features.

### Dev 3 — Notification Module + Owner Booking View

**Backend (API):**
- Notification CRUD: create, list (paginated), mark read, mark all read, count unread
- Socket.io handlers: join room (userId), emit notification
- Email service (Resend): booking confirmation, payment receipt, password reset, OTP
- Email templates (HTML): reusable layout + per-type content
- Notification triggers (called from other modules):
  - Booking: new (gửi cho Owner qua Socket.io `booking:new`), confirmed, cancelled, completed
  - Payment: success, failed
  - Approval: result (approved/rejected/revision)
  - Loyalty: points earned, points expiring, tier change
- BullMQ: notification queue (decouple sending from business logic)

**Frontend (tất cả 3 apps):**
- Notification bell icon (header) với unread count badge
- Notification dropdown/panel: list notifications, mark as read
- Notification detail (click → navigate to relevant page)
- Socket.io client: connect on auth, listen for new notifications
- Toast/snackbar cho real-time notification popup

**Frontend (Owner app) — bổ sung để cân workload:**
- Incoming bookings list (new, confirmed, completed, cancelled)
- Booking detail view
- Calendar view: tất cả bookings trên các sân

### Exit Criteria

- [ ] Customer đặt sân HOURLY và EVENT thành công
- [ ] Long-term booking generate đúng sessions (hoặc defer sang Phase 3 nếu cần)
- [ ] Redis lock ngăn double booking
- [ ] Booking expire sau 10 phút không thanh toán
- [ ] Booking tự chuyển COMPLETED sau giờ chơi kết thúc (`booking:check-completion` job)
- [ ] Thanh toán qua PayOS (VietQR + ví điện tử)
- [ ] Webhook PayOS cập nhật trạng thái booking + payment
- [ ] Voucher tạo được và áp dụng khi thanh toán
- [ ] Loyalty points dùng được khi thanh toán (deduct từ active_points)
- [ ] Escrow disburse job tính đúng net amount (trừ phí nền tảng + phí cổng)
- [ ] Notification real-time qua Socket.io (cả 3 apps)
- [ ] Email gửi được (booking confirmation, payment receipt)
- [ ] Owner nhận thông báo real-time khi có booking mới
- [ ] Owner xem danh sách booking + calendar view

---

## Phase 3 — Review + Loyalty + Owner Dashboard (~2-3 tuần)

**Mục tiêu:** Hệ sinh thái hoàn chỉnh — đánh giá, tích điểm, quản lý tài chính.

### Dev 1 — Review + Report Module

**Backend (API):**
- Create review (1-5 sao + comment, chỉ sau booking COMPLETED)
- List reviews by branch (paginated, sort by date/rating)
- Update branch avg_rating + total_reviews (trigger sau mỗi review)
- Report branch (reason + description)
- Admin: list reports, resolve/dismiss
- Admin: hide review (vi phạm)

**Frontend (Web — Customer):**
- Review form (star rating + comment) trên booking detail
- Branch detail: reviews section (list + average rating + breakdown)
- Report branch button + form

**Frontend (Admin):**
- Reports queue (pending reports)
- Report detail + resolve/dismiss
- Hidden reviews management

### Dev 2 — Loyalty + Tier Module

**Backend (API):**
- Points earning: booking completed → earn points (based on amount + tier multiplier)
- Points earning: first booking bonus, review bonus, birthday bonus
- Points expiry: 12-month window
- Customer tier calculation: total_points → Bronze/Silver/Gold/Platinum (auto-upgrade)
- Owner tier eligibility verification: verify owner meets minimum criteria for their subscription plan (min_bookings, min_rating). Nếu tụt dưới ngưỡng → grace month → hạ hạng
- Tier benefits lookup (from system_configs)
- Reputation score calculation (on_time_rate, cancellation_rate, badges)
- BullMQ jobs:
  - `loyalty:check-expiry` (00:00 daily) — expire points > 12 months
  - `loyalty:expiry-warning` (09:00 daily) — warn points expiring in 30 days
  - `loyalty:birthday` (08:00 daily) — birthday bonus
  - `tier:customer-recalculate` (02:00 daily) — customer tier based on total_points
  - `tier:owner-recalculate` (01:00 ngày 1 hàng tháng) — verify owner meets subscription plan criteria, grace month logic
  - `reputation:recalculate` (trigger sau booking COMPLETED/CANCELLED)

> **Lưu ý:** Owner tier driven by `subscription_plan` (owner trả phí). Job `tier:owner-recalculate` kiểm tra owner có đạt minimum criteria cho plan hiện tại không — nếu không đạt thì hạ hạng (có grace month).

**Frontend (Web — Customer):**
- Loyalty dashboard: current tier + progress bar to next tier
- Points history (earned, used, expired)
- Tier benefits display
- Active points balance (header hoặc profile)

**Frontend (Admin):**
- Loyalty config (edit system_configs: point rules, tier thresholds)
- Manual point adjustment (admin_adjust)

### Dev 3 — Owner Dashboard + Finance + Subscription

**Backend (API):**
- Owner dashboard stats: total bookings, revenue, avg rating, fill rate (this month + trend)
- Revenue breakdown: by branch, by court, by time period
- Escrow balance: pending disbursement
- Bank account CRUD: add, list, set primary
- Fee schedule display (based on owner tier/subscription)
- Subscription upgrade: `POST /api/v1/owner/finance/fees/upgrade` (create PayOS payment for plan upgrade, webhook handler, auto-renewal logic)
- Branch branding (Elite tier only): update display_name, tagline, colors, logo, banner
- Export report (Excel): booking list, revenue summary
- BullMQ job: `report:export`

**Frontend (Owner app):**
- Dashboard home: KPI cards (bookings, revenue, rating, fill rate) + charts
- Revenue page: breakdown by branch/court/period, charts
- Finance page: escrow balance, disbursement history, bank accounts
- Subscription management: current plan, upgrade flow (redirect PayOS), benefits comparison
- Bank account management (add/edit/delete, verification status)
- Branch branding page (Elite only)
- Export buttons (download Excel)

### Exit Criteria

- [ ] Customer đánh giá sau booking, hiển thị trên branch detail
- [ ] Report branch hoạt động, admin xử lý được
- [ ] Loyalty points tích lũy đúng sau booking completed
- [ ] Customer tier auto-calculates dựa trên total_points thresholds (Bronze → Platinum)
- [ ] Owner tier eligibility verification hoạt động (grace month + hạ hạng nếu không đạt criteria)
- [ ] Birthday bonus tự động cộng điểm
- [ ] Points hết hạn sau 12 tháng, warning gửi trước 30 ngày
- [ ] Reputation score cập nhật sau booking completed/cancelled
- [ ] Owner xem dashboard với stats real-time
- [ ] Owner xem revenue breakdown + export Excel
- [ ] Owner upgrade subscription plan qua PayOS
- [ ] Bank account verification flow (owner submit → admin verify)

---

## Phase 4 — Voucher Management + Admin Analytics + Polish (~2 tuần)

**Mục tiêu:** Feature complete. Hệ thống sẵn sàng UAT.

### Dev 1 — Voucher Management (Owner + Admin)

> Voucher basic CRUD + validation đã build ở Phase 2. Phase 4 bổ sung management UI + advanced features.

**Backend (API):**
- Owner voucher management: CRUD scoped to their branches
- Admin voucher management: system-wide vouchers
- Voucher analytics: usage rate, total discount, top vouchers
- Voucher status management: pause, resume, expire

**Frontend (Owner app):**
- Promo code management: create, edit, pause, view usage stats

**Frontend (Admin app):**
- System voucher management: create, edit, pause, view stats
- Voucher analytics dashboard: usage rate, total discount given

**Frontend (Web — bổ sung):**
- Available vouchers page (list all eligible vouchers cho user)

### Dev 2 — Admin Analytics + System Config

**Backend (API):**
- System revenue dashboard: total revenue, platform fees, trends
- Revenue by period (daily, weekly, monthly)
- User statistics: registrations, active users, by role
- Booking statistics: by type, by status, by branch/city
- Top branches by revenue/bookings/rating
- System config management: edit loyalty rules, tier thresholds, fee config

**Frontend (Admin):**
- Analytics dashboard: revenue charts, user growth, booking trends
- Revenue detail page: filters, breakdown, export
- System config pages: loyalty rules editor, tier thresholds editor, fee editor
- Overview cards: total users, total branches, total bookings, total revenue

### Dev 3 — Polish + Edge Cases + Testing

**Web app (12+ pages):**
- Homepage, search, branch detail, booking flow, payment, history, profile, loyalty, notifications, login, register, forgot password
- Responsive audit: test mọi page trên 375px + 1440px, fix layout

**Owner app (10+ pages):**
- Dashboard, branches, courts, bookings, calendar, finance, bank accounts, branding, verification, profile
- Responsive audit

**Admin app (8+ pages):**
- Dashboard, approvals, users, reports, reviews, analytics, config, notifications
- Responsive audit

**Cross-app polish:**

| Area | Tasks cụ thể |
|------|--------------|
| Error handling | Consistent error messages (tiếng Việt), toast notifications, form validation UX |
| Loading states | Skeleton loaders cho cards/lists, button loading spinners |
| Empty states | Illustration + message cho list trống (no bookings, no reviews, etc.) |
| Edge cases | Double-click prevention, network error retry, stale data refresh |
| SEO | Meta tags, Open Graph cho Web app (branch detail, homepage) |
| Performance | Image lazy loading, route prefetch, bundle analysis |
| Security audit | Input sanitization, CORS verify, rate limit testing |
| Integration tests | Critical path tests: register → verify → create branch → book → pay → review |

### Exit Criteria

- [ ] Owner tạo/quản lý promo codes cho branches
- [ ] Admin tạo/quản lý system-wide vouchers
- [ ] Admin dashboard có đầy đủ analytics (revenue, users, bookings)
- [ ] System config editable từ admin (loyalty rules, tier thresholds, fees)
- [ ] Responsive hoạt động trên mobile (375px) cho tất cả 30+ pages
- [ ] Error messages hiển thị tiếng Việt xuyên suốt
- [ ] Loading states cho tất cả async operations
- [ ] Empty states cho tất cả lists
- [ ] Integration tests pass cho critical flow
- [ ] No console errors, no unhandled rejections

---

## Tổng kết Timeline

```
Tuần 1        : ████ P0 — Foundation (3 dev cùng làm)
Tuần 2-4      : ████████████ P1 — Auth + Branch + Admin Approval
Tuần 5-9      : ████████████████████ P2 — Booking + Payment + Notification
Tuần 10-12    : ████████████ P3 — Review + Loyalty + Owner Dashboard
Tuần 13-14    : ████████ P4 — Voucher Mgmt + Analytics + Polish
                ─────────────────────────────────────────────
                ~14 tuần (3.5 tháng) → Feature Complete → UAT
```

## Nguyên tắc xuyên suốt

1. **Mỗi phase phải có exit criteria rõ ràng** — không bắt đầu phase mới khi phase cũ chưa pass
2. **Git workflow:** `main` ← `develop` ← `feature/*`. PR review trước khi merge vào develop
3. **Mỗi module viết test kèm** — không để riêng phase test
4. **Shared package update trước** khi module mới cần schema/constant mới
5. **API contract first** — Dev frontend và backend cùng phase thống nhất request/response trước khi code
6. **Seed data mở rộng mỗi phase** — thêm test data cho module mới (bao gồm ACTIVE owner cho P1)
7. **Scope flexibility:** Nếu phase chậm tiến độ, defer tính năng phức tạp nhất sang phase sau (VD: LONG_TERM booking từ P2 → P3)
8. **Workload rebalance:** Dev xong sớm nhận thêm task từ dev cùng phase (VD: P2 Dev 3 xong Notification sớm → hỗ trợ Owner booking view)
