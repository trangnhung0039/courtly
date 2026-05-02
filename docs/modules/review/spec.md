# Module: Review & Report

## Tổng quan

Khách hàng đánh giá cơ sở sau booking hoàn thành (1-5 sao + nhận xét) và báo cáo cơ sở vi phạm.

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| CB_09 | Đánh giá cơ sở | Customer |
| CB_10 | Báo cáo cơ sở | Customer |

## Database Tables

- `reviews`
- `reports`

## API Endpoints

### POST /api/v1/bookings/:id/review

Đánh giá cơ sở sau booking COMPLETED.

**Auth:** Required (CUSTOMER, owner của booking)

**Request:**
```json
{
  "rating": 5,
  "comment": "Sân rất tốt, ánh sáng đầy đủ"
}
```

**Validation:**
- `rating`: number 1-5, required
- `comment`: string 0-500 ký tự, optional

**Logic:**
1. Kiểm tra booking thuộc customer
2. Kiểm tra booking status = COMPLETED
3. Kiểm tra chưa có review cho booking này → 400 nếu đã đánh giá
4. Tạo review record
5. Cập nhật branch:
   - `total_reviews += 1`
   - `avg_rating` = tính lại trung bình (chỉ reviews WHERE NOT is_hidden)
6. Cộng 5 điểm loyalty:
   - Tạo loyalty_points_log (source=REVIEW, points=5, expires_at = +12 months)
   - Cập nhật customer_tiers.active_points, total_points
7. Gửi notification đến owner: "Khách hàng {name} đã đánh giá {rating}★"
8. Invalidate branch cache

**Response 201:**
```json
{
  "data": {
    "id": "uuid",
    "rating": 5,
    "comment": "Sân rất tốt, ánh sáng đầy đủ",
    "points_earned": 5,
    "created_at": "2026-03-26T15:00:00Z"
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `ALREADY_REVIEWED` | Bạn đã đánh giá booking này rồi |
| 400 | `NOT_COMPLETED` | Chỉ có thể đánh giá sau khi booking hoàn thành |

---

### GET /api/v1/branches/:id/reviews

Danh sách đánh giá của cơ sở.

**Auth:** Public (không cần đăng nhập)

**Query params:**
| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| `sort` | string | `-created_at` | Sort: `-created_at`, `rating`, `-rating` |
| `page` | number | 1 | |
| `limit` | number | 20 | |

**Logic:** Chỉ trả reviews WHERE NOT is_hidden.

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "customer_name": "Nguyễn Văn A",
      "customer_avatar": "https://...",
      "rating": 5,
      "comment": "Sân rất tốt",
      "created_at": "2026-03-20T10:00:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 42 }
}
```

---

### POST /api/v1/reports

Báo cáo cơ sở vi phạm.

**Auth:** Required (CUSTOMER)

**Request:**
```json
{
  "branch_id": "uuid",
  "reason": "LOW_QUALITY",
  "description": "Sân bị hư hỏng, lưới rách không được sửa"
}
```

**Validation:**
- `branch_id`: UUID, required
- `reason`: enum `WRONG_INFO | LOW_QUALITY | INAPPROPRIATE | OTHER`, required
- `description`: string, optional

**Logic:**
1. Kiểm tra branch tồn tại và ACTIVE
2. Kiểm tra giới hạn: tối đa 3 báo cáo/ngày/tài khoản
   - Count reports WHERE customer_id = user AND created_at::date = today
   - Nếu ≥ 3 → 429
3. Tạo report PENDING
4. Gửi notification + badge đến Admin

**Response 201:**
```json
{
  "data": {
    "id": "uuid",
    "message": "Báo cáo đã được gửi đến quản trị viên để xem xét"
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 429 | `REPORT_LIMIT` | Bạn đã gửi tối đa 3 báo cáo trong ngày |

---

## Admin Actions (xem thêm admin/spec.md)

- `PATCH /api/v1/admin/reviews/:id/hide` — Ẩn đánh giá vi phạm → tính lại avg_rating
- `GET /api/v1/admin/reports` — Danh sách báo cáo PENDING
- `PATCH /api/v1/admin/reports/:id` — Resolve/dismiss báo cáo
