# Module: Admin

## Tổng quan

Tất cả chức năng Admin: phê duyệt 3 lớp, quản lý người dùng (khóa/mở), quản lý cơ sở/sân, quản lý báo cáo vi phạm, doanh thu hệ thống, cấu hình Loyalty/Tier/phí, tạo mã khuyến mãi, xem điểm & hạng, thống kê thu nhập.

## Admin Account Provisioning

Admin accounts không đăng ký qua UI. Tạo bằng:
1. **Seed script**: `pnpm --filter api seed:admin` — tạo admin đầu tiên khi deploy
2. **Existing admin** tạo admin mới qua API (future, nếu cần multi-admin)

Admin đăng nhập qua `POST /api/v1/auth/login` (giống customer/owner). Hệ thống nhận diện role=ADMIN từ DB và trả JWT với role ADMIN. Không hỗ trợ OAuth cho admin (chỉ email/password).

## Use Cases (BRD)

| ID | Tên |
|----|-----|
| AB_01-1 | Xem danh sách và booking của khách hàng |
| AB_01-2 | Khóa/Mở tài khoản khách hàng |
| AB_01-3 | Xem danh sách chủ sân |
| AB_02 | Phê duyệt Chủ sân (Lớp 1) |
| AB_03 | Quản lý cơ sở – Phê duyệt (Lớp 2) |
| AB_04 | Phê duyệt tài khoản thanh toán (Lớp 3) |
| AB_05-1 | Xem thông tin và đánh giá của các cơ sở |
| AB_05-2 | Khóa/Mở sân |
| AB_06 | Quản lý doanh thu hệ thống |
| AB_07-1 | Cấu hình quy tắc tích điểm |
| AB_07-2 | Tạo mã khuyến mãi |
| AB_07-3 | Xem điểm và hạng của khách hàng và chủ sân |
| AB_08-1 | Cấu hình dịch vụ của chủ sân |
| AB_08-2 | Xem thống kê thu nhập |

Tất cả endpoints prefix: `/api/v1/admin`
**Auth:** Required (ADMIN)

---

## 1. Quản lý người dùng

### GET /api/v1/admin/customers

Danh sách khách hàng.

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `search` | string | Tìm theo tên/email |
| `status` | string | `ACTIVE`, `LOCKED` |
| `page` | number | |
| `limit` | number | |

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "full_name": "Nguyễn Văn A",
      "email": "a@gmail.com",
      "phone": "0901234567",
      "status": "ACTIVE",
      "tier": "GOLD",
      "total_bookings": 42,
      "active_points": 2850,
      "reputation_score": 92,
      "created_at": "2026-01-15T00:00:00Z"
    }
  ],
  "meta": { ... }
}
```

---

### GET /api/v1/admin/customers/:id

Chi tiết khách hàng + booking history.

**Response 200:**
```json
{
  "data": {
    "user": { "id": "uuid", "full_name": "...", "email": "...", "status": "...", ... },
    "tier_info": { "tier": "GOLD", "active_points": 2850, "total_points": 3200, "reputation_score": 92 },
    "recent_bookings": [ { "id": "uuid", "branch_name": "...", "date": "...", "status": "..." } ]
  }
}
```

---

### PATCH /api/v1/admin/customers/:id/lock

Khóa tài khoản khách hàng.

**Request:**
```json
{
  "action": "lock",
  "reason": "Vi phạm điều khoản sử dụng"
}
```

**Validation:**
- `action`: enum `lock | unlock`
- `reason`: required khi lock, string

**Logic:**
1. Lock: user.status → LOCKED, lock_reason = reason
2. Unlock: user.status → ACTIVE, lock_reason = null
3. Gửi email thông báo
4. Không xóa dữ liệu

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `MISSING_REASON` | Vui lòng nhập lý do khóa tài khoản |

---

### GET /api/v1/admin/owners

Danh sách chủ sân.

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `search` | string | Tìm theo tên/email |
| `status` | string | `ACTIVE`, `PENDING_VERIFICATION`, `LOCKED` |
| `tier` | string | `STARTER`, `PARTNER`, `PREMIUM`, `ELITE` |

---

## 2. Phê duyệt 3 lớp

### Lớp 1: Phê duyệt Chủ sân (AB_02)

#### GET /api/v1/admin/approvals/owners

Danh sách hồ sơ chờ duyệt.

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `status` | string | `PENDING`, `APPROVED`, `REJECTED`, `REVISION_REQUESTED` |

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "owner_id": "uuid",
      "owner_name": "Nguyễn Văn A",
      "branch_name": "Sân Bình Thạnh",
      "city": "Hồ Chí Minh",
      "status": "PENDING",
      "created_at": "2026-03-25T10:00:00Z"
    }
  ]
}
```

#### GET /api/v1/admin/approvals/owners/:id

Chi tiết hồ sơ xác minh.

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "owner_name": "Nguyễn Văn A",
    "phone": "0901234567",
    "email": "owner@gmail.com",
    "branch_name": "Sân Bình Thạnh",
    "address": "123 Điện Biên Phủ, Bình Thạnh, HCM",
    "google_maps_link": "https://maps.google.com/...",
    "id_type": "CCCD",
    "id_card_number": "079123456789",
    "id_card_issued_date": "2020-01-15",
    "id_card_issued_place": "Cục CS QLHC",
    "id_card_front_url": "https://...",
    "id_card_back_url": "https://...",
    "court_photos": {
      "overview": "https://...",
      "signage": "https://...",
      "playing": "https://...",
      "exterior": "https://..."
    },
    "status": "PENDING",
    "created_at": "2026-03-25T10:00:00Z"
  }
}
```

#### POST /api/v1/admin/approvals/owners/:id

Phê duyệt/từ chối/yêu cầu chỉnh sửa.

**Request:**
```json
{
  "action": "approve",
  "note": ""
}
```

**Actions:**
- `approve`: user.status → ACTIVE, verification.status → APPROVED
- `reject`: verification.status → REJECTED, note required
- `request_revision`: verification.status → REVISION_REQUESTED, note required

**Logic:**
1. Cập nhật trạng thái
2. Gửi email kết quả cho owner
3. Gửi notification
4. Nếu approve: owner có thể đăng nhập dashboard và thêm cơ sở

---

### Lớp 2: Phê duyệt Cơ sở (AB_03)

#### GET /api/v1/admin/approvals/branches

Danh sách cơ sở chờ duyệt.

#### GET /api/v1/admin/approvals/branches/:id

Chi tiết cơ sở + ảnh + thông tin chủ sân + vị trí Google Maps.

#### POST /api/v1/admin/approvals/branches/:id

**Request:**
```json
{
  "action": "approve",
  "note": ""
}
```

**Logic:**
- Approve: branch.status → ACTIVE → cơ sở hiển thị cho customer
- Reject/Revision: chủ sân chỉnh sửa và gửi lại

---

### Lớp 3: Phê duyệt TK ngân hàng (AB_04)

#### GET /api/v1/admin/approvals/bank-accounts

Danh sách TK chờ xác minh.

#### GET /api/v1/admin/approvals/bank-accounts/:id

Chi tiết: bank info + đối chiếu CCCD từ verification Lớp 1.

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "owner_name": "Nguyễn Văn A",
    "bank_name": "Vietcombank",
    "account_number": "1234567890",
    "account_holder": "NGUYEN VAN A",
    "cccd_name": "NGUYEN VAN A",
    "names_match": true,
    "status": "PENDING"
  }
}
```

#### POST /api/v1/admin/approvals/bank-accounts/:id

**Logic:**
- Verify: bank.status → VERIFIED → cho phép giải ngân escrow
- Reject: note kèm lý do (tên không khớp CCCD)

---

## 3. Quản lý cơ sở & sân

### GET /api/v1/admin/branches

Tất cả cơ sở (bất kỳ status).

### GET /api/v1/admin/branches/:id

Chi tiết + sân + đánh giá.

### PATCH /api/v1/admin/reviews/:id/hide

Ẩn đánh giá vi phạm.

**Request:**
```json
{
  "action": "hide"
}
```

**Logic:**
1. review.is_hidden = true, hidden_by = admin_id
2. Tính lại branch.avg_rating (exclude hidden)
3. Gửi notification cho customer

### PATCH /api/v1/admin/courts/:id/lock

Khóa/mở sân.

**Request:**
```json
{
  "action": "lock",
  "reason": "Vi phạm tiêu chuẩn an toàn"
}
```

**Logic:**
1. Lock: court.status → LOCKED, lock_reason = reason. Sân không hiển thị cho customer.
2. Unlock: court.status → ACTIVE
3. Gửi notification cho owner

---

## 3b. Quản lý báo cáo vi phạm

### GET /api/v1/admin/reports

Danh sách báo cáo cơ sở từ customer.

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `status` | string | `PENDING`, `RESOLVED`, `DISMISSED` |
| `branch_id` | UUID | Lọc theo cơ sở |
| `page` | number | |
| `limit` | number | |

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "branch_id": "uuid",
      "branch_name": "Sân Bình Thạnh",
      "customer_name": "Nguyễn Văn A",
      "reason": "LOW_QUALITY",
      "description": "Sân bị hư hỏng, lưới rách",
      "status": "PENDING",
      "created_at": "2026-03-25T10:00:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 5 }
}
```

### PATCH /api/v1/admin/reports/:id

Xử lý báo cáo.

**Request:**
```json
{
  "action": "resolve",
  "note": "Đã liên hệ chủ sân yêu cầu sửa chữa"
}
```

**Actions:**
- `resolve`: status → RESOLVED. Có thể kèm hành động (khóa sân, cảnh cáo owner)
- `dismiss`: status → DISMISSED. Báo cáo không hợp lệ.

**Logic:**
1. Cập nhật report status
2. Ghi resolved_by = admin_id
3. Gửi notification cho customer về kết quả xử lý

---

## 4. Doanh thu hệ thống (AB_06)

### GET /api/v1/admin/revenue

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `from` | date | Từ ngày |
| `to` | date | Đến ngày |
| `owner_id` | UUID | Lọc theo chủ sân |
| `branch_id` | UUID | Lọc theo cơ sở |

**Response 200:**
```json
{
  "data": {
    "total_revenue": 500000000,
    "total_platform_fee": 35000000,
    "total_payment_fee": 7500000,
    "total_bookings": 3500,
    "by_owner": [
      {
        "owner_id": "uuid",
        "owner_name": "...",
        "revenue": 15000000,
        "bookings": 120,
        "platform_fee": 1050000
      }
    ]
  }
}
```

### GET /api/v1/admin/revenue/export

Xuất Excel (async).

---

## 5. Cấu hình quy tắc tích điểm (AB_07-1)

### GET /api/v1/admin/config/loyalty

Xem cấu hình hiện tại.

**Response 200:**
```json
{
  "data": {
    "points_rules": {
      "points_per_10k": 1,
      "review_points": 5,
      "first_booking_points": 20
    },
    "special_event": {
      "multiplier": 2,
      "active": false
    },
    "expiry": {
      "enabled": true,
      "months": 12,
      "warning_days": 30
    },
    "renewal_condition": "booking_in_3_months",
    "birthday": {
      "enabled": true,
      "base_points": 100,
      "gold_multiplier": 2,
      "platinum_multiplier": 3
    },
    "customer_tier_thresholds": {
      "SILVER": 1000,
      "GOLD": 2500,
      "PLATINUM": 5000
    },
    "owner_tier_thresholds": {
      "PARTNER": { "min_bookings": 100, "min_rating": 4.0 },
      "PREMIUM": { "min_bookings": 300, "min_rating": 4.3 },
      "ELITE": { "min_bookings": 600, "min_rating": 4.6 }
    },
    "owner_tier_grace_months": 1,
    "owner_tier_criteria_weights": {
      "bookings": 0.5,
      "rating": 0.3,
      "response_rate": 0.1,
      "cancellation_rate": 0.1
    }
  }
}
```

### PATCH /api/v1/admin/config/loyalty

Cập nhật cấu hình.

**Logic:**
1. Validate config structure
2. Lưu vào system_configs
3. Invalidate Redis cache `system_config:loyalty_rules` etc.
4. Thay đổi có hiệu lực ngay
5. Thay đổi ngưỡng → cập nhật hạng trong 24 giờ (via scheduled job)

---

## 6. Tạo mã khuyến mãi hệ thống (AB_07-2)

### GET /api/v1/admin/vouchers

Danh sách mã ưu đãi hệ thống.

**Query params:** `status`, `search`, `page`, `limit`

### POST /api/v1/admin/vouchers

Tạo mã mới.

**Request:**
```json
{
  "code": "TET2026",
  "name": "Ưu đãi Tết 2026",
  "description": "Giảm 20% dịp Tết",
  "type": "PERCENT",
  "value": 20,
  "target_tiers": ["GOLD", "PLATINUM"],
  "min_order_amount": 50000,
  "max_uses": null,
  "uses_per_user": 2,
  "start_date": "2026-01-25",
  "end_date": "2026-02-10",
  "auto_apply": true,
  "combinable": false
}
```

**Logic:**
1. Check code không trùng (cả voucher hệ thống lẫn chủ sân)
2. Tạo voucher: branch_id = NULL (system-wide), created_by = admin_id
3. Status = ACTIVE

---

## 7. Xem điểm & hạng (AB_07-3)

### GET /api/v1/admin/rankings/customers

Bảng điểm khách hàng.

**Query params:** `tier`, `search`, `sort`, `page`, `limit`

**Response 200:**
```json
{
  "data": {
    "stats": {
      "BRONZE": 500,
      "SILVER": 200,
      "GOLD": 80,
      "PLATINUM": 20
    },
    "items": [
      {
        "user_id": "uuid",
        "full_name": "...",
        "active_points": 2850,
        "total_points": 3200,
        "tier": "GOLD",
        "points_expiring": { "points": 150, "date": "2026-04-25" },
        "last_booking": "2026-03-25"
      }
    ]
  }
}
```

### PATCH /api/v1/admin/rankings/customers/:userId/adjust

Điều chỉnh điểm thủ công.

**Request:**
```json
{
  "points": 100,
  "note": "Bồi thường sự cố booking #ABC123"
}
```

**Logic:**
1. Tạo loyalty_points_log: source = ADMIN_ADJUST, note
2. Cập nhật active_points, total_points
3. Recalculate tier nếu cần

### GET /api/v1/admin/rankings/owners

Bảng hạng chủ sân.

**Response 200:**
```json
{
  "data": {
    "stats": { "STARTER": 100, "PARTNER": 50, "PREMIUM": 20, "ELITE": 5 },
    "items": [
      {
        "user_id": "uuid",
        "branch_name": "...",
        "tier": "PREMIUM",
        "monthly_bookings": 280,
        "avg_rating": 4.5,
        "fill_rate": 72.3,
        "cancellation_rate": 2.1,
        "benefits": { "fee_discount": "-2%", "boost": "×2", "featured": 3 }
      }
    ]
  }
}
```

---

## 8. Cấu hình phí dịch vụ (AB_08-1)

Phí nền tảng gồm 2 lớp:
- **Lớp 1 — Base fee theo subscription plan:** Starter 10%, Partner 7%, Premium 4%, Elite 1.5%
- **Lớp 2 — Volume discount:** Giảm thêm dựa trên số booking/tháng (admin cấu hình ở đây)

Phí thực tế = base_fee × (1 - volume_discount). Ví dụ: Partner (7%) với 200 booking/tháng (tier Growth giảm 1%) → phí thực tế 6%.

### GET /api/v1/admin/config/fees

Xem cấu hình phí.

**Response 200:**
```json
{
  "data": {
    "base_fees_by_plan": {
      "STARTER": 10,
      "PARTNER": 7,
      "PREMIUM": 4,
      "ELITE": 1.5
    },
    "volume_discount_tiers": [
      { "name": "Tier 1", "min_bookings": 0, "max_bookings": 50, "discount_percent": 0 },
      { "name": "Tier 2", "min_bookings": 51, "max_bookings": 150, "discount_percent": 0.5 },
      { "name": "Tier 3", "min_bookings": 151, "max_bookings": 300, "discount_percent": 1.0 },
      { "name": "Tier 4", "min_bookings": 301, "max_bookings": null, "discount_percent": 1.5 }
    ],
    "payment_gateway_fee_percent": 1.5,
    "min_fee_per_booking": 15000,
    "max_fee_per_month": 10000000,
    "activity_level_discount": {
      "enabled": true,
      "min_level": 85,
      "discount_percent": 0.5
    }
  }
}
```

### PATCH /api/v1/admin/config/fees

Cập nhật cấu hình phí.

**Validation:**
- base_fees: 0-100 per plan
- volume discount_percent: 0-100
- min_fee_per_booking: ≥ 0
- max_fee_per_month: > 0

### POST /api/v1/admin/config/fees/calculate

Công cụ tính phí (giống owner nhưng cho admin test).

---

## 9. Thống kê thu nhập (AB_08-2)

### GET /api/v1/admin/income-stats

**Response 200:**
```json
{
  "data": {
    "total_court_fee": 35000000,
    "total_court_transactions": 3500,
    "top_owners": [
      {
        "owner_name": "...",
        "branch_name": "...",
        "bookings": 320,
        "fee_collected": 2400000
      }
    ],
    "recent_transactions": [
      {
        "id": "uuid",
        "type": "COURT",
        "partner_name": "Sân Bình Thạnh",
        "date": "2026-03-26",
        "transaction_value": 150000,
        "platform_fee": 6000,
        "fee_percent": 4,
        "status": "COMPLETED"
      }
    ]
  }
}
```

---

## Admin Dashboard Summary

### GET /api/v1/admin/dashboard

Overview cho trang chủ admin.

**Response 200:**
```json
{
  "data": {
    "pending_approvals": {
      "owners": 3,
      "branches": 5,
      "bank_accounts": 2
    },
    "pending_reports": 1,
    "total_customers": 800,
    "total_owners": 175,
    "total_branches": 250,
    "total_bookings_today": 45,
    "revenue_today": 6750000,
    "revenue_this_month": 150000000
  }
}
```
