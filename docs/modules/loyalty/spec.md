# Module: Loyalty & Tier (Khách hàng)

## Tổng quan

Hệ thống Loyalty Points và hạng thành viên cho khách hàng. Bao gồm điểm tích lũy, Player Reputation Score, hạng (Đồng/Bạc/Vàng/Bạch Kim), huy hiệu.

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| CB_03-1 | Xem số điểm tích lũy và độ uy tín | Customer |

Cross-module: Điểm được cộng từ booking (payment module), review (review module), admin adjust (admin module).

## Database Tables

- `loyalty_points_log`
- `customer_tiers`

## Loyalty Points Rules

### Cách tích điểm

| Nguồn | Điểm | Ghi chú |
|--------|------|---------|
| Hoàn thành booking | `floor(final_amount / 10000)` | 1 điểm/10.000đ |
| Đánh giá cơ sở | 5 điểm | Mỗi review |
| ~~Giới thiệu bạn~~ | ~~50 điểm~~ | Out of scope — sẽ thêm sau nếu cần |
| Booking đầu tiên | 20 điểm | Một lần duy nhất |
| Sinh nhật | 100 điểm (base) | Nhân theo hạng: Vàng ×2, Bạch Kim ×3 |
| Sự kiện đặc biệt | ×2 tất cả điểm | Admin kích hoạt |

### Quy đổi

- 10 điểm = 1.000đ khi sử dụng
- Áp dụng khi thanh toán booking (sau voucher)

### Hết hạn

- Điểm hết hạn sau 12 tháng kể từ ngày tích
- Cảnh báo 30 ngày trước khi hết hạn (email + notification)
- Gia hạn nếu có booking trong 3 tháng (configurable)

### Hạng thành viên

| Hạng | Ngưỡng điểm | Quyền lợi |
|------|-------------|-----------|
| Đồng (Bronze) | 0 | Mặc định |
| Bạc (Silver) | 1.000 điểm | 5% giảm giá + 1h miễn phí/tháng |
| Vàng (Gold) | 2.500 điểm | 10% giảm giá + ưu tiên đặt sân |
| Bạch Kim (Platinum) | 5.000 điểm | 15% giảm giá + 5h miễn phí/tháng |

Hạng tính dựa trên `total_points` (lifetime), không phải active_points.

## Player Reputation Score

Điểm uy tín 0-100, ảnh hưởng bởi:
- **On-time rate** (50%): % booking COMPLETED / tổng booking
- **Cancellation rate** (30%): % booking CANCELLED → điểm giảm
- **Tổng booking** (10%): nhiều booking → uy tín cao hơn
- **Số review** (10%): đánh giá nhiều → uy tín cao hơn

### Huy hiệu

| Badge | Điều kiện |
|-------|-----------|
| `trusted` (Đáng Tin Cậy) | Reputation ≥ 80, ≥ 10 booking |
| `frequent` (Người Chơi Thường Xuyên) | ≥ 20 booking/3 tháng |
| `vip` (VIP) | Hạng Bạch Kim |

## API Endpoints

### GET /api/v1/loyalty/me/points

Xem điểm tích lũy + lịch sử.

**Auth:** Required (CUSTOMER)

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `page` | number | Pagination lịch sử |
| `limit` | number | Default 20 |

**Response 200:**
```json
{
  "data": {
    "tier": "GOLD",
    "active_points": 2850,
    "total_points": 3200,
    "next_tier": "PLATINUM",
    "points_to_next_tier": 1800,
    "points_expiring_soon": {
      "points": 150,
      "expires_at": "2026-04-25T00:00:00Z"
    },
    "history": [
      {
        "id": "uuid",
        "points": 15,
        "source": "BOOKING",
        "description": "Hoàn thành booking - Sân Bình Thạnh",
        "created_at": "2026-03-25T10:00:00Z",
        "expires_at": "2027-03-25T00:00:00Z"
      },
      {
        "id": "uuid",
        "points": 5,
        "source": "REVIEW",
        "description": "Đánh giá cơ sở - Sân Bình Thạnh",
        "created_at": "2026-03-25T15:00:00Z",
        "expires_at": "2027-03-25T00:00:00Z"
      },
      {
        "id": "uuid",
        "points": -50,
        "source": "REDEEM",
        "description": "Sử dụng điểm - Booking #ABC123",
        "created_at": "2026-03-20T08:00:00Z",
        "expires_at": null
      }
    ]
  },
  "meta": { "page": 1, "limit": 20, "total": 45, "totalPages": 3 }
}
```

---

### GET /api/v1/loyalty/me/reputation

Xem điểm uy tín + stats.

**Auth:** Required (CUSTOMER)

**Response 200:**
```json
{
  "data": {
    "reputation_score": 92,
    "on_time_rate": 95.5,
    "cancellation_rate": 4.5,
    "total_completed": 42,
    "total_reviews": 38,
    "badges": [
      {
        "key": "trusted",
        "name": "Đáng Tin Cậy",
        "description": "Điểm uy tín trên 80 với hơn 10 booking"
      },
      {
        "key": "frequent",
        "name": "Người Chơi Thường Xuyên",
        "description": "Hơn 20 booking trong 3 tháng gần nhất"
      }
    ]
  }
}
```

---

## Background Jobs

### `loyalty:check-expiry` (hàng ngày 00:00)

1. Query `loyalty_points_log WHERE expires_at < NOW() AND points > 0 AND NOT EXISTS expired_record`
2. Tạo record trừ điểm: `points = -expired_points, source = EXPIRED`
3. Cập nhật `customer_tiers.active_points -= expired_points`
4. Gửi notification

### `loyalty:expiry-warning` (hàng ngày 09:00)

1. Query điểm sẽ hết hạn trong 30 ngày tới
2. Group theo user
3. Gửi notification + email: "Bạn có X điểm sắp hết hạn vào ngày Y"

### `loyalty:birthday` (hàng ngày 08:00)

1. Query users WHERE `EXTRACT(MONTH FROM date_of_birth) = current_month AND EXTRACT(DAY FROM date_of_birth) = current_day`
2. Lấy config từ system_configs.birthday_config
3. Tính điểm: base × tier_multiplier (Vàng ×2, Bạch Kim ×3)
4. Tạo loyalty_points_log (source=BIRTHDAY)
5. Gửi notification chúc mừng

### `tier:customer-recalculate` (hàng ngày 02:00)

1. Query tất cả customer_tiers
2. So total_points với ngưỡng:
   - < 1000 → BRONZE
   - 1000-2499 → SILVER
   - 2500-4999 → GOLD
   - ≥ 5000 → PLATINUM
3. Cập nhật nếu thay đổi
4. Gửi notification nếu lên hạng

### `reputation:recalculate` (trigger sau mỗi booking COMPLETED/CANCELLED)

1. Lấy tất cả booking của customer
2. Tính:
   - `total_completed` = COUNT WHERE status = COMPLETED
   - `total_cancelled` = COUNT WHERE status = CANCELLED
   - `on_time_rate` = completed / (completed + cancelled) × 100
   - `cancellation_rate` = cancelled / total × 100
   - `reputation_score` = on_time × 0.5 + (100 - cancellation) × 0.3 + min(total_completed, 100) × 0.1 + min(total_reviews, 50) × 0.2 × 2
3. Cập nhật badges
4. Lưu vào customer_tiers

## Notifications

| Type | Trigger | Message |
|------|---------|---------|
| `POINTS_EARNED` | Booking completed | "+X điểm từ booking tại {branch}" |
| `POINTS_EARNED` | Review submitted | "+5 điểm từ đánh giá" |
| `POINTS_EXPIRING` | 30 ngày trước hết hạn | "X điểm sắp hết hạn vào {date}" |
| `POINTS_EXPIRED` | Điểm hết hạn | "X điểm đã hết hạn" |
| `TIER_CHANGE` | Lên hạng | "Chúc mừng! Bạn đã lên hạng {tier}" |
| `BIRTHDAY` | Ngày sinh nhật | "Chúc mừng sinh nhật! Bạn nhận được {X} điểm" |
