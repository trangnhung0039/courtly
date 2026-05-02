# Database Schema

## Tổng quan

PostgreSQL database với các nhóm bảng chính:

- **Auth & User** — users, password_history
- **Branch & Court** — branches, courts
- **Booking** — bookings, event_bookings, long_term_bookings
- **Payment** — payments
- **Review & Report** — reviews, reports
- **Loyalty & Tier** — loyalty_points_log, customer_tiers, owner_tiers
- **Voucher** — vouchers, voucher_usages
- **Verification & Approval** — owner_verifications, bank_accounts
- **Notification** — notifications
- **System Config** — system_configs

## Entity Relationship Diagram

```
users 1──N branches (owner_id)
users 1──N bookings (customer_id)
users 1──N password_history
users 1──1 customer_tiers
users 1──1 owner_tiers
users 1──N loyalty_points_log
users 1──0..1 owner_verifications
users 1──N bank_accounts
users 1──N notifications

branches 1──N courts
branches 1──N reviews
branches 1──0..1 branch_branding

courts 1──N bookings
courts 1──N maintenance_slots
courts 1──N booking_sessions

bookings 1──1 payments
bookings 1──0..1 reviews
bookings 1──0..1 event_bookings
bookings 1──0..1 long_term_bookings
bookings 1──N booking_sessions (LONG_TERM only)

vouchers 1──N voucher_usages
```

---

## Chi tiết bảng

### users

Lưu tất cả user (customer, owner, admin) trong 1 bảng, phân biệt bằng `role`.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK, default gen_random_uuid() | |
| email | VARCHAR(255) | UNIQUE, NOT NULL | Dùng làm tên tài khoản |
| password_hash | VARCHAR(255) | NULLABLE | NULL nếu đăng ký qua OAuth |
| full_name | VARCHAR(100) | NOT NULL | |
| phone | VARCHAR(11) | NULLABLE | Định dạng SĐT VN |
| avatar_url | TEXT | NULLABLE | URL Cloudinary |
| role | ENUM | NOT NULL | `CUSTOMER`, `OWNER`, `ADMIN` |
| status | ENUM | NOT NULL, default `ACTIVE` | `ACTIVE`, `LOCKED`, `PENDING_VERIFICATION` |
| oauth_provider | VARCHAR(20) | NULLABLE | `google` |
| oauth_id | VARCHAR(255) | NULLABLE | ID từ Google |
| date_of_birth | DATE | NULLABLE | Cho tính năng sinh nhật loyalty |
| lock_reason | TEXT | NULLABLE | Lý do bị admin khóa |
| lock_until | TIMESTAMPTZ | NULLABLE | Khóa tạm thời (brute force) |
| created_at | TIMESTAMPTZ | NOT NULL, default now() | |
| updated_at | TIMESTAMPTZ | NOT NULL, default now() | |

**Indexes:**
- `idx_users_email` — UNIQUE on email
- `idx_users_role_status` — (role, status) cho admin query
- `idx_users_oauth` — (oauth_provider, oauth_id) cho OAuth lookup

---

### password_history

Lưu lịch sử 3 mật khẩu gần nhất để ngăn tái sử dụng.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| user_id | UUID | FK → users, NOT NULL | |
| password_hash | VARCHAR(255) | NOT NULL | bcrypt hash |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_password_history_user` — (user_id, created_at DESC)

Giữ tối đa 3 records/user. Khi thêm mới, xóa record cũ nhất nếu > 3.

---

### branches

Cơ sở sân cầu lông. Mỗi owner có thể có nhiều cơ sở.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| owner_id | UUID | FK → users, NOT NULL | |
| name | VARCHAR(150) | NOT NULL | Tên chi nhánh |
| brand_name | VARCHAR(150) | NULLABLE | Tên thương hiệu (tùy chọn) |
| address | VARCHAR(255) | NOT NULL | |
| city | VARCHAR(50) | NOT NULL | |
| district | VARCHAR(50) | NOT NULL | |
| lat | DECIMAL(10,7) | NULLABLE | Vĩ độ |
| lng | DECIMAL(10,7) | NULLABLE | Kinh độ |
| description | TEXT | NULLABLE | |
| amenities | JSONB | DEFAULT '[]' | `["parking","changing_room","shower","lighting"]` |
| images | TEXT[] | DEFAULT '{}' | URLs Cloudinary |
| opening_hour | TIME | NOT NULL | VD: 06:00 |
| closing_hour | TIME | NOT NULL | VD: 22:00 |
| has_break | BOOLEAN | DEFAULT false | Nghỉ giữa ngày |
| break_start | TIME | NULLABLE | Giờ bắt đầu nghỉ (VD: 12:00). Bắt buộc nếu has_break=true |
| break_end | TIME | NULLABLE | Giờ kết thúc nghỉ (VD: 13:00). Bắt buộc nếu has_break=true |
| operating_days | INT[] | NOT NULL | `[1,2,3,4,5,6,7]` (1=T2, 7=CN) |
| default_price | INT | NOT NULL | VNĐ/giờ |
| peak_price | INT | NULLABLE | Giá giờ cao điểm |
| off_peak_price | INT | NULLABLE | Giá giờ thấp điểm |
| avg_rating | DECIMAL(2,1) | DEFAULT 0.0 | Tính từ reviews |
| total_reviews | INT | DEFAULT 0 | |
| total_bookings | INT | DEFAULT 0 | |
| total_courts | INT | DEFAULT 0 | Denormalized, cập nhật khi thêm/xóa sân |
| status | ENUM | NOT NULL, default `PENDING` | `PENDING`, `ACTIVE`, `REJECTED`, `REVISION_REQUESTED`, `DRAFT`, `DELETED` |
| admin_note | TEXT | NULLABLE | Ghi chú khi reject/revision |
| reviewed_by | UUID | FK → users, NULLABLE | Admin duyệt |
| reviewed_at | TIMESTAMPTZ | NULLABLE | |
| contact_name | VARCHAR(100) | NOT NULL | |
| contact_phone | VARCHAR(11) | NOT NULL | |
| contact_email | VARCHAR(255) | NOT NULL | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_branches_owner` — (owner_id)
- `idx_branches_status` — (status) cho admin approval queue
- `idx_branches_city_district` — (city, district) cho search filter
- `idx_branches_location` — (lat, lng) cho map search (có thể dùng PostGIS sau)
- `idx_branches_rating` — (avg_rating DESC) cho sort mặc định

---

### branch_branding

Cấu hình thương hiệu riêng cho cơ sở (chỉ hạng Elite). 1-1 với branches.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| branch_id | UUID | PK, FK → branches | 1-1 |
| display_name | VARCHAR(100) | NOT NULL | Tên hiển thị thương hiệu |
| tagline | VARCHAR(80) | NULLABLE | Tối đa 80 ký tự |
| brand_color | VARCHAR(7) | NULLABLE | Mã HEX: `#RRGGBB` |
| logo_url | TEXT | NULLABLE | URL Cloudinary |
| banner_url | TEXT | NULLABLE | 1200×400px, max 2MB |
| announcement | TEXT | NULLABLE | Thông báo nổi bật (banner KM) |
| show_rating | BOOLEAN | DEFAULT true | Hiển thị rating trên trang |
| show_booking_count | BOOLEAN | DEFAULT true | Hiển thị số booking/tháng |
| website | VARCHAR(255) | NULLABLE | |
| facebook | VARCHAR(100) | NULLABLE | Username |
| instagram | VARCHAR(100) | NULLABLE | @username |
| phone | VARCHAR(11) | NULLABLE | SĐT liên hệ |
| updated_at | TIMESTAMPTZ | NOT NULL | |

---

### courts

Sân cụ thể thuộc cơ sở.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| branch_id | UUID | FK → branches, NOT NULL | |
| name | VARCHAR(50) | NOT NULL | VD: "Sân 1" |
| court_type | VARCHAR(30) | NOT NULL | VD: "Đơn", "Đôi", "Đa năng" |
| surface_type | VARCHAR(30) | NOT NULL | VD: "PVC", "Gỗ", "Bê tông" |
| has_lighting | BOOLEAN | DEFAULT false | |
| status | ENUM | NOT NULL, default `ACTIVE` | `ACTIVE`, `LOCKED` |
| lock_reason | TEXT | NULLABLE | Lý do admin khóa |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_courts_branch` — (branch_id)
- `idx_courts_branch_status` — (branch_id, status)

---

### maintenance_slots

Lưu khung giờ bảo trì do owner đánh dấu.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| court_id | UUID | FK → courts, NOT NULL | |
| date | DATE | NOT NULL | |
| start_time | TIME | NOT NULL | |
| end_time | TIME | NOT NULL | |
| created_by | UUID | FK → users, NOT NULL | Owner đánh dấu |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_maintenance_court_date` — (court_id, date) cho schedule query
- UNIQUE constraint: (court_id, date, start_time)

---

### bookings

Đặt sân. Chứa thông tin chung cho cả 3 loại hình.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| customer_id | UUID | FK → users, NOT NULL | |
| court_id | UUID | FK → courts, NOT NULL | |
| branch_id | UUID | FK → branches, NOT NULL | Denormalize để query nhanh |
| booking_type | ENUM | NOT NULL | `HOURLY`, `EVENT`, `LONG_TERM` |
| date | DATE | NULLABLE | Ngày đặt (HOURLY/EVENT). NULL cho LONG_TERM (dùng booking_sessions) |
| start_time | TIME | NOT NULL | |
| end_time | TIME | NOT NULL | |
| total_amount | INT | NOT NULL | Giá gốc (VNĐ) |
| service_fee | INT | DEFAULT 0 | Phí dịch vụ |
| discount_amount | INT | DEFAULT 0 | Tổng giảm giá (voucher + điểm) |
| final_amount | INT | NOT NULL | Số tiền thực trả |
| voucher_id | UUID | FK → vouchers, NULLABLE | |
| points_used | INT | DEFAULT 0 | Loyalty points đã dùng |
| status | ENUM | NOT NULL, default `PENDING` | `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED` |
| expires_at | TIMESTAMPTZ | NULLABLE | PENDING + 10 phút |
| cancelled_at | TIMESTAMPTZ | NULLABLE | |
| completed_at | TIMESTAMPTZ | NULLABLE | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_bookings_customer` — (customer_id)
- `idx_bookings_court_date` — (court_id, date) cho schedule grid
- `idx_bookings_branch` — (branch_id) cho owner query
- `idx_bookings_status` — (status)
- `idx_bookings_expires` — (expires_at) WHERE status = 'PENDING' cho expire job

---

### event_bookings

Mở rộng cho booking type EVENT.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| booking_id | UUID | FK → bookings, UNIQUE | 1-1 |
| event_name | VARCHAR(200) | NOT NULL | |
| num_participants | INT | NOT NULL | |
| num_courts | INT | NOT NULL | Số sân cần |
| description | TEXT | NULLABLE | |

---

### long_term_bookings

Mở rộng cho booking type LONG_TERM.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| booking_id | UUID | FK → bookings, UNIQUE | 1-1 |
| weekdays | INT[] | NOT NULL | Ngày trong tuần |
| duration_months | INT | NOT NULL | 1, 3, 6, 12 |
| discount_percent | INT | NOT NULL | 10%, 15%, 20% |
| start_date | DATE | NOT NULL | |
| end_date | DATE | NOT NULL | |

---

### booking_sessions

Cho LONG_TERM bookings: mỗi record = 1 buổi chơi cụ thể. Sinh tự động khi tạo long-term booking.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| booking_id | UUID | FK → bookings, NOT NULL | |
| court_id | UUID | FK → courts, NOT NULL | |
| date | DATE | NOT NULL | Ngày cụ thể |
| start_time | TIME | NOT NULL | |
| end_time | TIME | NOT NULL | |
| status | ENUM | DEFAULT `CONFIRMED` | `CONFIRMED`, `COMPLETED`, `CANCELLED` |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_sessions_booking` — (booking_id)
- `idx_sessions_court_date` — (court_id, date) cho schedule grid và lock check
- UNIQUE constraint: (court_id, date, start_time)

Khi tạo LONG_TERM booking, hệ thống sinh toàn bộ sessions dựa trên weekdays + duration. Redis lock check cho schedule cũng query bảng này.

---

### payments

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| booking_id | UUID | FK → bookings, UNIQUE | 1-1 |
| method | ENUM | NOT NULL | `BANK_TRANSFER`, `MOMO`, `ZALOPAY`, `VNPAY`, `SHOPEE_PAY` |
| amount | INT | NOT NULL | VNĐ |
| transaction_code | VARCHAR(50) | NULLABLE | Mã giao dịch từ SePay (IPN) |
| checkout_invoice_number | VARCHAR(80) | NULLABLE, UNIQUE | Mã hóa đơn gửi SePay, tra cứu IPN |
| sepay_order_id | VARCHAR(80) | NULLABLE | id đơn SePay (debug) |
| status | ENUM | NOT NULL, default `PENDING` | `PENDING`, `COMPLETED`, `FAILED` |
| paid_at | TIMESTAMPTZ | NULLABLE | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_payments_booking` — UNIQUE on booking_id
- `idx_payments_transaction` — (transaction_code) cho webhook lookup
- `idx_payments_checkout_invoice` — (checkout_invoice_number) cho IPN lookup

---

### reviews

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| booking_id | UUID | FK → bookings, UNIQUE | 1 review/booking |
| customer_id | UUID | FK → users, NOT NULL | |
| branch_id | UUID | FK → branches, NOT NULL | |
| rating | SMALLINT | NOT NULL, CHECK 1-5 | |
| comment | VARCHAR(500) | NULLABLE | |
| is_hidden | BOOLEAN | DEFAULT false | Admin ẩn vi phạm |
| hidden_by | UUID | FK → users, NULLABLE | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_reviews_branch` — (branch_id) WHERE NOT is_hidden
- `idx_reviews_customer` — (customer_id)

---

### reports

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| branch_id | UUID | FK → branches, NOT NULL | |
| customer_id | UUID | FK → users, NOT NULL | |
| reason | ENUM | NOT NULL | `WRONG_INFO`, `LOW_QUALITY`, `INAPPROPRIATE`, `OTHER` |
| description | TEXT | NULLABLE | |
| status | ENUM | DEFAULT `PENDING` | `PENDING`, `RESOLVED`, `DISMISSED` |
| resolved_by | UUID | FK → users, NULLABLE | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_reports_branch` — (branch_id)
- `idx_reports_status` — (status) cho admin queue

---

### loyalty_points_log

Lịch sử cộng/trừ điểm.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| user_id | UUID | FK → users, NOT NULL | |
| points | INT | NOT NULL | Dương = cộng, âm = trừ |
| source | ENUM | NOT NULL | `BOOKING`, `REVIEW`, `BIRTHDAY`, `FIRST_BOOKING`, `REDEEM`, `EXPIRED`, `ADMIN_ADJUST` |
| booking_id | UUID | FK → bookings, NULLABLE | |
| note | TEXT | NULLABLE | Ghi chú khi admin điều chỉnh |
| expires_at | TIMESTAMPTZ | NULLABLE | Điểm cộng hết hạn sau 12 tháng |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_loyalty_user` — (user_id)
- `idx_loyalty_expires` — (expires_at) WHERE points > 0 cho expire job

---

### customer_tiers

Hạng và điểm tổng hợp của khách hàng. 1-1 với users (role=CUSTOMER).

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| user_id | UUID | PK, FK → users | |
| tier | ENUM | NOT NULL, default `BRONZE` | `BRONZE`, `SILVER`, `GOLD`, `PLATINUM` |
| total_points | INT | DEFAULT 0 | Tổng điểm đã tích lũy (lifetime) |
| active_points | INT | DEFAULT 0 | Điểm hiện dùng được |
| reputation_score | INT | DEFAULT 100 | 0-100 |
| on_time_rate | DECIMAL(5,2) | DEFAULT 100.00 | % |
| cancellation_rate | DECIMAL(5,2) | DEFAULT 0.00 | % |
| total_completed | INT | DEFAULT 0 | Tổng booking hoàn thành |
| total_reviews | INT | DEFAULT 0 | |
| badges | TEXT[] | DEFAULT '{}' | `["trusted","frequent","vip"]` |
| updated_at | TIMESTAMPTZ | NOT NULL | |

---

### owner_tiers

Hạng và chỉ số hiệu suất của chủ sân. 1-1 với users (role=OWNER).

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| user_id | UUID | PK, FK → users | |
| tier | ENUM | NOT NULL, default `STARTER` | `STARTER`, `PARTNER`, `PREMIUM`, `ELITE` |
| monthly_bookings | INT | DEFAULT 0 | |
| avg_rating | DECIMAL(2,1) | DEFAULT 0.0 | |
| fill_rate | DECIMAL(5,2) | DEFAULT 0.00 | % |
| cancellation_rate | DECIMAL(5,2) | DEFAULT 0.00 | % |
| response_rate | DECIMAL(5,2) | DEFAULT 0.00 | % |
| is_grace_month | BOOLEAN | DEFAULT false | Đang trong tháng ân hạn |
| fee_percent | DECIMAL(4,2) | DEFAULT 10.00 | % phí nền tảng theo gói |
| subscription_plan | ENUM | DEFAULT `STARTER` | `STARTER`, `PARTNER`, `PREMIUM`, `ELITE` |
| subscription_fee | INT | DEFAULT 0 | VNĐ/tháng |
| updated_at | TIMESTAMPTZ | NOT NULL | |

---

### vouchers

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| code | VARCHAR(20) | UNIQUE, NOT NULL | Case-insensitive |
| name | VARCHAR(100) | NOT NULL | Tên hiển thị |
| description | TEXT | NULLABLE | |
| type | ENUM | NOT NULL | `PERCENT`, `FIXED` |
| value | INT | NOT NULL | % hoặc VNĐ |
| min_order_amount | INT | DEFAULT 0 | |
| max_uses | INT | NULLABLE | NULL = không giới hạn |
| uses_per_user | INT | DEFAULT 1 | |
| current_uses | INT | DEFAULT 0 | |
| target_tiers | TEXT[] | DEFAULT '{}' | Rỗng = tất cả hạng |
| branch_id | UUID | FK → branches, NULLABLE | NULL = system-wide |
| created_by | UUID | FK → users, NOT NULL | Admin hoặc owner |
| max_discount | INT | NULLABLE | Cap giảm giá tối đa (VNĐ) cho voucher PERCENT. NULL = không giới hạn |
| auto_apply | BOOLEAN | DEFAULT false | |
| combinable | BOOLEAN | DEFAULT false | Reserved. Hiện luôn false, bị ignore. Sẽ dùng khi support multi-voucher |
| start_date | DATE | NOT NULL | |
| end_date | DATE | NOT NULL | |
| status | ENUM | DEFAULT `ACTIVE` | `ACTIVE`, `PAUSED`, `EXPIRED` |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_vouchers_code` — UNIQUE on LOWER(code)
- `idx_vouchers_branch` — (branch_id) WHERE branch_id IS NOT NULL
- `idx_vouchers_status_dates` — (status, start_date, end_date)

---

### voucher_usages

Track lượt sử dụng voucher.

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| voucher_id | UUID | FK → vouchers, NOT NULL | |
| user_id | UUID | FK → users, NOT NULL | |
| booking_id | UUID | FK → bookings, NOT NULL | |
| discount_amount | INT | NOT NULL | Số tiền đã giảm |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_usage_voucher_user` — (voucher_id, user_id) cho check uses_per_user

---

### owner_verifications

Hồ sơ xác minh chủ sân (Lớp 1).

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| owner_id | UUID | FK → users, UNIQUE | 1-1 |
| owner_name | VARCHAR(100) | NOT NULL | |
| phone | VARCHAR(11) | NOT NULL | Đã xác thực OTP |
| email | VARCHAR(255) | NOT NULL | |
| branch_name | VARCHAR(150) | NOT NULL | |
| address | VARCHAR(255) | NOT NULL | |
| district | VARCHAR(50) | NOT NULL | |
| city | VARCHAR(50) | NOT NULL | |
| google_maps_link | VARCHAR(500) | NOT NULL | |
| id_type | ENUM | NOT NULL | `CCCD`, `BUSINESS_LICENSE` |
| id_card_number | VARCHAR(12) | NOT NULL | |
| id_card_issued_date | DATE | NOT NULL | |
| id_card_issued_place | VARCHAR(100) | NOT NULL | |
| id_card_front_url | TEXT | NOT NULL | Cloudinary URL |
| id_card_back_url | TEXT | NOT NULL | |
| court_photo_overview | TEXT | NOT NULL | Ảnh toàn cảnh |
| court_photo_signage | TEXT | NOT NULL | Ảnh biển hiệu |
| court_photo_playing | TEXT | NOT NULL | Ảnh khu vực thi đấu |
| court_photo_exterior | TEXT | NOT NULL | Ảnh vị trí thực tế |
| agreed_terms | BOOLEAN | NOT NULL | |
| agreed_accuracy | BOOLEAN | NOT NULL | |
| status | ENUM | NOT NULL, default `PENDING` | `PENDING`, `APPROVED`, `REJECTED`, `REVISION_REQUESTED` |
| admin_note | TEXT | NULLABLE | |
| reviewed_by | UUID | FK → users, NULLABLE | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| reviewed_at | TIMESTAMPTZ | NULLABLE | |

---

### bank_accounts

Tài khoản ngân hàng chủ sân (Lớp 3).

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| owner_id | UUID | FK → users, NOT NULL | |
| bank_name | VARCHAR(100) | NOT NULL | |
| account_number | VARCHAR(19) | NOT NULL | |
| account_holder | VARCHAR(100) | NOT NULL | Khớp CCCD, không dấu, viết hoa |
| status | ENUM | NOT NULL, default `PENDING` | `PENDING`, `VERIFIED`, `REJECTED` |
| admin_note | TEXT | NULLABLE | |
| reviewed_by | UUID | FK → users, NULLABLE | |
| created_at | TIMESTAMPTZ | NOT NULL | |
| verified_at | TIMESTAMPTZ | NULLABLE | |

**Indexes:**
- `idx_bank_owner_status` — (owner_id, status)

---

### notifications

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| id | UUID | PK | |
| user_id | UUID | FK → users, NOT NULL | |
| type | VARCHAR(50) | NOT NULL | `BOOKING_NEW`, `BOOKING_CANCELLED`, `APPROVAL_RESULT`, `POINTS_EARNED`, `POINTS_EXPIRING`, `TIER_CHANGE`, `SYSTEM` |
| title | VARCHAR(200) | NOT NULL | |
| message | TEXT | NOT NULL | |
| data | JSONB | NULLABLE | Metadata tùy loại |
| is_read | BOOLEAN | DEFAULT false | |
| created_at | TIMESTAMPTZ | NOT NULL | |

**Indexes:**
- `idx_notifications_user` — (user_id, created_at DESC)
- `idx_notifications_unread` — (user_id) WHERE NOT is_read

---

### system_configs

Key-value store cho cấu hình hệ thống (loyalty rules, tier thresholds, phí).

| Column | Type | Constraints | Ghi chú |
|--------|------|-------------|---------|
| key | VARCHAR(100) | PK | |
| value | JSONB | NOT NULL | |
| updated_by | UUID | FK → users, NULLABLE | |
| updated_at | TIMESTAMPTZ | NOT NULL | |

Ví dụ keys:
- `loyalty_rules` — quy tắc tích điểm
- `customer_tier_thresholds` — ngưỡng lên hạng KH
- `owner_tier_thresholds` — ngưỡng lên hạng CS
- `fee_config` — cấu hình phí nền tảng
- `birthday_config` — cấu hình ưu đãi sinh nhật
- `point_multiplier` — sự kiện nhân điểm

---

## Migration Strategy

Dùng **Prisma Migrate** để quản lý schema migrations:

```
prisma/
├── schema.prisma              ← Source of truth cho database schema
└── migrations/
    ├── 20240101000000_init/
    │   └── migration.sql      ← Auto-generated SQL từ schema changes
    ├── 20240102000000_add_vouchers/
    │   └── migration.sql
    └── migration_lock.toml
```

- `prisma migrate dev` — Tạo và apply migration trong development
- `prisma migrate deploy` — Apply pending migrations trong production
- `prisma db push` — Sync schema nhanh (prototyping, không tạo migration file)
- `prisma generate` — Generate Prisma Client sau khi thay đổi schema
