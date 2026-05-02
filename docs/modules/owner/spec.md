# Module: Owner

## Tổng quan

Tất cả chức năng dành riêng cho chủ sân: xác minh danh tính (wizard 4 bước), nhận thông báo booking, quản lý tài chính (ngân hàng, báo cáo, phí), hệ thống hạng & quyền lợi, xây dựng thương hiệu (Elite), tạo mã giảm giá (Premium+).

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| OB_03 | Xác minh chủ sân (wizard 4 bước) | Owner |
| OB_05 | Nhận thông báo đặt sân | Owner |
| OB_06-1 | Cài đặt tài khoản ngân hàng | Owner |
| OB_06-2 | Xem báo cáo | Owner |
| OB_06-3 | Quản lý nộp Phí và dịch vụ nền tảng | Owner |
| OB_07-1 | Xem thông tin và quyền lợi của hạng | Owner |
| OB_07-2 | Xây dựng thương hiệu (Elite) | Owner |
| OB_07-3 | Tạo mã giảm giá (Premium+) | Owner |

## Database Tables

- `owner_verifications`
- `bank_accounts`
- `owner_tiers`
- `vouchers` (branch_id NOT NULL = voucher chủ sân)

---

## 1. Xác minh chủ sân (OB_03)

### POST /api/v1/owner/verification

Gửi hồ sơ xác minh wizard 4 bước.

**Auth:** Required (OWNER, status PENDING_VERIFICATION)

**Request:**
```json
{
  "owner_name": "Nguyễn Văn A",
  "phone": "0901234567",
  "email": "owner@gmail.com",
  "branch_name": "Sân Cầu lông Bình Thạnh",
  "address": "123 Điện Biên Phủ",
  "district": "Bình Thạnh",
  "city": "Hồ Chí Minh",
  "google_maps_link": "https://maps.google.com/...",
  "id_type": "CCCD",
  "id_card_number": "079123456789",
  "id_card_issued_date": "2020-01-15",
  "id_card_issued_place": "Cục CS QLHC về TTXH",
  "id_card_front_url": "https://res.cloudinary.com/...",
  "id_card_back_url": "https://res.cloudinary.com/...",
  "court_photo_overview": "https://res.cloudinary.com/...",
  "court_photo_signage": "https://res.cloudinary.com/...",
  "court_photo_playing": "https://res.cloudinary.com/...",
  "court_photo_exterior": "https://res.cloudinary.com/...",
  "agreed_terms": true,
  "agreed_accuracy": true
}
```

**Validation:**
- `owner_name`: 2-100, required
- `phone`: 10-11 số VN, required (cần xác thực OTP trước)
- `email`: email format, required
- `branch_name`: 3-150, required
- `address`: 5-255, required
- `city`, `district`: required
- `google_maps_link`: URL format, chứa "google.com/maps" hoặc "goo.gl", required
- `id_type`: enum CCCD | BUSINESS_LICENSE, required
- `id_card_number`: 9-12 số, required
- `id_card_front_url`, `id_card_back_url`: URL, required
- 4 ảnh sân: URL, required (upload trước qua `/upload`)
- `agreed_terms`, `agreed_accuracy`: cả 2 phải true

**Logic:**
1. Validate
2. Kiểm tra chưa có verification (hoặc status = REJECTED/REVISION_REQUESTED → cho gửi lại)
3. Tạo/update owner_verifications PENDING
4. Gửi notification + badge đến Admin
5. Trả về trạng thái

**Response 201:**
```json
{
  "data": {
    "status": "PENDING",
    "message": "Hồ sơ đang được xem xét trong 1–3 ngày làm việc"
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `MISSING_PHOTOS` | Vui lòng upload đủ 4 loại ảnh xác minh sân |
| 400 | `MISSING_AGREEMENT` | Vui lòng đánh dấu vào tất cả cam kết |
| 400 | `INVALID_FILE` | File tối đa 5MB, định dạng JPG/PNG |

---

### POST /api/v1/owner/verification/verify-phone

Xác thực SĐT bằng OTP (bước 1 wizard).

**Request:**
```json
{ "phone": "0901234567" }
```

**Logic:** Sinh OTP → Redis → gửi SMS/email.

---

### GET /api/v1/owner/verification/status

Xem trạng thái hồ sơ.

**Response 200:**
```json
{
  "data": {
    "status": "PENDING",
    "admin_note": null,
    "created_at": "2026-03-25T10:00:00Z",
    "reviewed_at": null
  }
}
```

---

### PATCH /api/v1/owner/verification

Cập nhật hồ sơ khi bị yêu cầu chỉnh sửa (REVISION_REQUESTED).

---

## 2. Tài khoản ngân hàng (OB_06-1)

### GET /api/v1/owner/finance/bank-account

**Auth:** Required (OWNER)

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "bank_name": "Vietcombank",
    "account_number": "1234567890",
    "account_holder": "NGUYEN VAN A",
    "status": "VERIFIED",
    "verified_at": "2026-03-20T10:00:00Z"
  }
}
```

### POST /api/v1/owner/finance/bank-account

Thêm/cập nhật TK ngân hàng → gửi duyệt Lớp 3.

**Request:**
```json
{
  "bank_name": "Vietcombank",
  "account_number": "1234567890",
  "account_holder": "NGUYEN VAN A"
}
```

**Validation:**
- `bank_name`: chọn từ danh sách ngân hàng VN, required
- `account_number`: 9-19 số, required
- `account_holder`: 2-100 ký tự, không dấu, viết hoa, required. Phải khớp CCCD.

**Logic:**
1. Kiểm tra chỉ 1 TK ACTIVE/PENDING mỗi thời điểm
2. Tạo bank_account PENDING
3. Gửi notification + badge đến Admin (Lớp 3)
4. Tiền booking giữ escrow cho đến khi VERIFIED

---

## 3. Báo cáo doanh thu (OB_06-2)

### GET /api/v1/owner/finance/report

**Auth:** Required (OWNER)

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `branch_id` | UUID | Lọc theo cơ sở (optional, default all) |
| `from` | date | Từ ngày |
| `to` | date | Đến ngày |

**Response 200:**
```json
{
  "data": {
    "summary": {
      "total_revenue": 15000000,
      "total_bookings": 120,
      "platform_fee": 1050000,
      "payment_fee": 225000,
      "net_revenue": 13725000
    },
    "by_branch": [
      {
        "branch_id": "uuid",
        "branch_name": "Sân Bình Thạnh",
        "revenue": 10000000,
        "bookings": 80
      }
    ],
    "trend": [
      { "date": "2026-03-01", "revenue": 500000, "bookings": 4 },
      { "date": "2026-03-02", "revenue": 750000, "bookings": 6 }
    ]
  }
}
```

### GET /api/v1/owner/finance/report/export

Xuất Excel (async qua BullMQ).

**Logic:**
1. Queue export job
2. Trả 202 Accepted
3. Job generate Excel → upload Cloudinary → gửi notification với download link

---

## 4. Phí & Dịch vụ nền tảng (OB_06-3)

### GET /api/v1/owner/finance/fees

Xem 4 gói dịch vụ + công cụ tính phí.

**Mô hình phí 2 lớp:**
- **Lớp 1 — Phí gói subscription (cố định/tháng):** Trả trước hàng tháng qua PayOS. Mở khóa quyền lợi theo tier.
- **Lớp 2 — Phí nền tảng trên mỗi booking (%):** Tính trên giá trị booking, trừ tự động từ doanh thu (escrow). % phí phụ thuộc vào gói subscription + volume discount (cấu hình bởi admin tại AB_08-1).

Phí nền tảng cơ bản theo gói (default, admin có thể thay đổi):
- Starter: 10%, Partner: 7%, Premium: 4%, Elite: 1.5%

Volume discount (AB_08-1) giảm thêm phí nền tảng dựa trên số booking/tháng. Ví dụ: owner gói Partner (7% base) với 200 booking/tháng có thể được giảm thêm theo volume tier.

**Response 200:**
```json
{
  "data": {
    "current_plan": "PARTNER",
    "plans": [
      {
        "tier": "STARTER",
        "monthly_fee": 0,
        "base_platform_fee_percent": 10,
        "payment_fee_percent": 1.5,
        "benefits": ["Quản lý lịch cơ bản", "Hỗ trợ email"]
      },
      {
        "tier": "PARTNER",
        "monthly_fee": 499000,
        "base_platform_fee_percent": 7,
        "payment_fee_percent": 1.5,
        "benefits": ["Đồng bộ lịch tự động", "Hỗ trợ chat", "Báo cáo doanh thu"]
      },
      {
        "tier": "PREMIUM",
        "monthly_fee": 999000,
        "base_platform_fee_percent": 4,
        "payment_fee_percent": 1.5,
        "benefits": ["Tạo khuyến mãi riêng", "Ưu tiên tìm kiếm", "Quản lý KH thân thiết"]
      },
      {
        "tier": "ELITE",
        "monthly_fee": 1999000,
        "base_platform_fee_percent": 1.5,
        "payment_fee_percent": 1.5,
        "benefits": ["Tùy chỉnh thương hiệu", "Hỗ trợ 24/7", "Phân tích chuyên sâu", "Hỗ trợ Marketing"]
      }
    ]
  }
}
```

### POST /api/v1/owner/finance/fees/calculate

Công cụ tính phí.

**Request:**
```json
{
  "estimated_revenue": 20000000,
  "plan": "PREMIUM"
}
```

**Response 200:**
```json
{
  "data": {
    "gross_revenue": 20000000,
    "monthly_fee": 999000,
    "platform_fee": 800000,
    "payment_fee": 300000,
    "net_revenue": 17901000,
    "profit_margin": 89.5,
    "recommended_plan": "PREMIUM"
  }
}
```

### POST /api/v1/owner/finance/fees/upgrade

Nâng cấp gói subscription.

**Auth:** Required (OWNER)

**Request:**
```json
{ "plan": "PREMIUM" }
```

**Logic:**
1. Kiểm tra plan ≠ current plan
2. Tạo payment qua PayOS cho monthly_fee của plan mới
3. Trả về payment link
4. Sau PayOS webhook confirm:
   - Cập nhật owner_tiers: subscription_plan, subscription_fee, fee_percent
   - Gửi notification + email xác nhận
5. Subscription tự động gia hạn hàng tháng. Nếu thanh toán thất bại → gửi nhắc nhở, giữ plan hiện tại thêm 7 ngày grace period, sau đó hạ về Starter.

**Response 200:**
```json
{
  "data": {
    "payment_url": "https://pay.payos.vn/...",
    "plan": "PREMIUM",
    "monthly_fee": 999000,
    "message": "Vui lòng thanh toán để kích hoạt gói Premium"
  }
}
```

### GET /api/v1/owner/finance/fees/history

Lịch sử thanh toán phí nền tảng.

---

## 5. Hạng & Quyền lợi (OB_07-1)

### GET /api/v1/owner/tier

**Auth:** Required (OWNER)

**Response 200:**
```json
{
  "data": {
    "current_tier": "PREMIUM",
    "subscription_plan": "PREMIUM",
    "monthly_fee": 999000,
    "fee_percent": 4,
    "stats": {
      "monthly_bookings": 280,
      "avg_rating": 4.5,
      "fill_rate": 72.3,
      "cancellation_rate": 2.1,
      "response_rate": 95.0
    },
    "next_tier": "ELITE",
    "requirements_for_next": {
      "bookings_needed": 320,
      "min_rating": 4.6
    },
    "is_grace_month": false,
    "benefits": {
      "fee_discount": "-2%",
      "search_boost": "×2",
      "featured_slots": 3,
      "promotions_tool": true,
      "branding": false
    },
    "tier_roadmap": [
      { "tier": "STARTER", "min_bookings": 0, "min_rating": 0, "base_fee": "10%", "monthly_fee": 0 },
      { "tier": "PARTNER", "min_bookings": 100, "min_rating": 4.0, "base_fee": "7%", "monthly_fee": 499000 },
      { "tier": "PREMIUM", "min_bookings": 300, "min_rating": 4.3, "base_fee": "4%", "monthly_fee": 999000 },
      { "tier": "ELITE", "min_bookings": 600, "min_rating": 4.6, "base_fee": "1.5%", "monthly_fee": 1999000 }
    ]
  }
}
```

### GET /api/v1/owner/tier/history

Lịch sử hạng 6 tháng.

**Response 200:**
```json
{
  "data": [
    { "month": "2026-03", "bookings": 280, "rating": 4.5, "tier": "PREMIUM", "change": null },
    { "month": "2026-02", "bookings": 310, "rating": 4.4, "tier": "PREMIUM", "change": "UP" },
    { "month": "2026-01", "bookings": 150, "rating": 4.3, "tier": "PARTNER", "change": null }
  ]
}
```

---

## 6. Xây dựng thương hiệu (OB_07-2) — Elite Only

### GET /api/v1/owner/branding

**Auth:** Required (OWNER, tier ELITE)

**Response 200:**
```json
{
  "data": {
    "display_name": "Sân Thể Thao Bình Thạnh",
    "tagline": "Sân cầu lông chất lượng cao — Đặt dễ, chơi ngon",
    "brand_color": "#2563EB",
    "logo_url": "https://...",
    "banner_url": "https://...",
    "announcement": "Mở cửa Tết — Đặt sân không cần đặt cọc!",
    "show_rating": true,
    "show_booking_count": true,
    "website": "https://courtly.vn",
    "facebook": "courtlysports",
    "instagram": "@courtly",
    "phone": "0901234567"
  }
}
```

### PATCH /api/v1/owner/branding

Cập nhật thương hiệu.

**Request:**
```json
{
  "display_name": "Sân Thể Thao Bình Thạnh",
  "tagline": "Sân cầu lông chất lượng cao",
  "brand_color": "#2563EB",
  "logo_url": "https://...",
  "banner_url": "https://...",
  "announcement": "Khai trương!",
  "show_rating": true,
  "show_booking_count": false,
  "website": "https://courtly.vn",
  "facebook": "courtlysports",
  "instagram": "@courtly"
}
```

**Validation:**
- `tagline`: max 80 ký tự
- `brand_color`: hex format `#RRGGBB`
- `banner_url`: ảnh 1200×400px, max 2MB
- Chỉ ELITE mới gọi được → 403 `TIER_REQUIRED`

**Logic:**
1. Kiểm tra owner tier = ELITE
2. Validate
3. Cập nhật branding fields trên branch
4. Invalidate branch cache
5. Cập nhật tức thì trên trang công khai

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 403 | `TIER_REQUIRED` | Đặc quyền Elite — Nâng hạng để mở khóa tính năng này |

---

## 7. Tạo mã giảm giá (OB_07-3) — Premium+

### GET /api/v1/owner/promotions

Danh sách mã giảm giá của owner.

**Auth:** Required (OWNER, tier PREMIUM hoặc ELITE)

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `status` | string | `all`, `active`, `paused`, `expired` |

**Response 200:**
```json
{
  "data": {
    "stats": {
      "active": 3,
      "total_uses": 45,
      "auto_apply": 1
    },
    "promotions": [
      {
        "id": "uuid",
        "code": "GOLD15",
        "name": "Ưu đãi thành viên Vàng",
        "type": "PERCENT",
        "value": 15,
        "target_tiers": ["GOLD", "PLATINUM"],
        "current_uses": 12,
        "max_uses": 100,
        "start_date": "2026-03-01",
        "end_date": "2026-03-31",
        "auto_apply": false,
        "status": "ACTIVE"
      }
    ]
  }
}
```

### POST /api/v1/owner/promotions

Tạo mã giảm giá mới.

**Request:**
```json
{
  "code": "GOLD15",
  "name": "Ưu đãi thành viên Vàng",
  "description": "Giảm 15% cho thành viên Vàng trở lên",
  "type": "PERCENT",
  "value": 15,
  "target_tiers": ["GOLD", "PLATINUM"],
  "min_order_amount": 100000,
  "max_uses": 100,
  "uses_per_user": 1,
  "start_date": "2026-04-01",
  "end_date": "2026-04-30",
  "auto_apply": false,
  "combinable": false
}
```

**Validation:**
- `code`: 4-20 ký tự, chưa tồn tại (case-insensitive), required. Hoặc `"AUTO"` → sinh tự động.
- `value`: nếu PERCENT → max 50
- `start_date` ≥ today
- `end_date` > start_date
- Owner tier phải PREMIUM hoặc ELITE

**Logic:**
1. Check tier ≥ PREMIUM
2. Nếu code = "AUTO" → sinh random 8 ký tự
3. Check code không trùng vouchers hệ thống (admin)
4. Tạo voucher với `branch_id` = owner's branch, `created_by` = owner_id
5. Status = ACTIVE

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 403 | `TIER_REQUIRED` | Tính năng này yêu cầu hạng Premium trở lên |
| 409 | `DUPLICATE` | Mã này đã được sử dụng. Vui lòng chọn mã khác hoặc nhấn Tạo tự động |

### PATCH /api/v1/owner/promotions/:id

Sửa/tạm dừng mã.

**Request:**
```json
{
  "status": "PAUSED"
}
```

---

## Upload Endpoints (cho verification)

### POST /api/v1/upload/id-card

Upload ảnh CCCD (mặt trước/sau).

**Validation:** JPG/PNG, max 5MB, ≥1MP
**Cloudinary folder:** `courtly/verifications/{ownerId}/id-card`

### POST /api/v1/upload/court-photos

Upload 4 ảnh xác minh sân.

**Validation:** JPG/PNG, max 5MB, ≥1MP, chụp thực tế
**Cloudinary folder:** `courtly/verifications/{ownerId}/court-photos`
