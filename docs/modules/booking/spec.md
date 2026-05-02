# Module: Booking

## Tổng quan

Xử lý đặt sân 3 loại hình (theo giờ, sự kiện/nhóm, dài hạn), lịch sử booking, hủy booking. Bao gồm cơ chế lock khung giờ 10 phút chờ thanh toán.

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| CB_06 | Đặt sân | Customer |
| CB_07 | Xem lịch sử đặt sân | Customer |
| CB_08 | Hủy đặt sân | Customer |

## Database Tables

- `bookings`
- `event_bookings`
- `long_term_bookings`
- `booking_sessions` — Cho LONG_TERM: mỗi buổi chơi cụ thể = 1 record
- `maintenance_slots` — Kiểm tra khi validate khung giờ

Xem [database-schema.md](../../architecture/database-schema.md).

## Booking Status Flow

```
                    ┌──────────┐
                    │ PENDING  │ ←── Tạo booking, lock 10 phút
                    └────┬─────┘
                         │
              ┌──────────┼──────────┐
              │          │          │
         Thanh toán   Hết 10p    Hủy thủ công
         thành công   (auto)     (hiếm)
              │          │          │
              ↓          ↓          ↓
        ┌───────────┐ ┌───────────┐
        │ CONFIRMED │ │ CANCELLED │
        └─────┬─────┘ └───────────┘
              │
        Giờ kết thúc
          đã qua
              │
              ↓
        ┌───────────┐
        │ COMPLETED │
        └───────────┘
```

## API Endpoints

### POST /api/v1/bookings

Tạo booking mới.

**Auth:** Required (CUSTOMER)

**Request — Loại 1: Đặt theo giờ (HOURLY):**
```json
{
  "booking_type": "HOURLY",
  "court_id": "uuid",
  "branch_id": "uuid",
  "date": "2026-03-27",
  "start_time": "08:00",
  "end_time": "09:00"
}
```

**Request — Loại 2: Sự kiện (EVENT):**
```json
{
  "booking_type": "EVENT",
  "court_id": "uuid",
  "branch_id": "uuid",
  "date": "2026-04-01",
  "start_time": "14:00",
  "end_time": "17:00",
  "event": {
    "event_name": "Giải đấu giao lưu Q1",
    "num_participants": 20,
    "num_courts": 3,
    "description": "Giải đấu giao lưu quý 1 công ty ABC"
  }
}
```

**Request — Loại 3: Dài hạn (LONG_TERM):**
```json
{
  "booking_type": "LONG_TERM",
  "court_id": "uuid",
  "branch_id": "uuid",
  "start_time": "18:00",
  "end_time": "19:00",
  "long_term": {
    "weekdays": [2, 4, 6],
    "duration_months": 3,
    "start_date": "2026-04-01"
  }
}
```

**Validation:**
- `booking_type`: enum `HOURLY | EVENT | LONG_TERM`
- `court_id`: UUID, sân phải ACTIVE
- `branch_id`: UUID, cơ sở phải ACTIVE
- `date`: YYYY-MM-DD, ≥ today (HOURLY, EVENT)
- `start_time`, `end_time`: HH:mm, trong giờ hoạt động cơ sở
- `start_time` < `end_time`
- EVENT: `event_name` required, `num_participants` > 0, `num_courts` ≥ 1
- LONG_TERM: `weekdays` 1-7, `duration_months` ∈ [1,3,6,12]

**Logic:**
1. Kiểm tra court + branch ACTIVE
2. Kiểm tra khung giờ available:
   - Check Redis lock: `booking_lock:{courtId}:{date}:{startTime}`
   - Check DB: không có booking PENDING/CONFIRMED cùng court + date + overlap time
   - Check DB: không có `booking_sessions` CONFIRMED cùng court + date + overlap time (cho LONG_TERM đã đặt trước)
   - Check DB: không có `maintenance_slots` cùng court + date + overlap time → 400 `SLOT_MAINTENANCE` nếu trùng bảo trì
3. Nếu bị chiếm → 400 `SLOT_TAKEN`
4. Tính giá:
   - HOURLY: `price * hours` (peak/off_peak/default tùy giờ)
   - EVENT: `price * hours * num_courts`
   - LONG_TERM: `price * hours * sessions_per_month * months * (1 - discount)`
     - Discount: 3 tháng → 10%, 6 tháng → 15%, 12 tháng → 20%
5. Tính phí dịch vụ theo tier owner (Starter = miễn phí hiển thị)
6. Tạo booking PENDING
7. Tạo event_bookings / long_term_bookings nếu cần
8. **Nếu LONG_TERM:** Sinh toàn bộ `booking_sessions` records dựa trên weekdays + duration_months + start_date. Mỗi session = 1 record với date cụ thể, court_id, start_time, end_time, status=CONFIRMED. Đồng thời set Redis lock cho mỗi session.
9. Set Redis lock TTL 10 phút: `booking_lock:{courtId}:{date}:{startTime}` → bookingId (cho HOURLY/EVENT)
9. Set `expires_at` = now + 10 phút
10. Emit socket `court:schedule_update`
11. Trả về booking + tổng tiền

**Response 201:**
```json
{
  "data": {
    "id": "uuid",
    "booking_type": "HOURLY",
    "court_name": "Sân 1",
    "branch_name": "Sân Bình Thạnh",
    "date": "2026-03-27",
    "start_time": "08:00",
    "end_time": "09:00",
    "total_amount": 150000,
    "service_fee": 0,
    "final_amount": 150000,
    "status": "PENDING",
    "expires_at": "2026-03-26T10:10:00Z"
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `SLOT_TAKEN` | Khung giờ này vừa được đặt. Vui lòng chọn khung giờ khác |
| 400 | `BRANCH_INACTIVE` | Cơ sở này hiện không hoạt động |
| 400 | `COURT_LOCKED` | Sân này đang bị khóa |
| 400 | `SLOT_MAINTENANCE` | Khung giờ đang trong thời gian bảo trì |
| 400 | `OUTSIDE_HOURS` | Khung giờ ngoài giờ hoạt động của cơ sở |

---

### GET /api/v1/bookings/me

Lịch sử booking của customer.

**Auth:** Required (CUSTOMER)

**Query params:**
| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| `status` | string | — | Filter: `upcoming`, `completed`, `cancelled` |
| `page` | number | 1 | |
| `limit` | number | 20 | |

**Mapping:**
- `upcoming` → status IN (PENDING, CONFIRMED) AND date >= today
- `completed` → status = COMPLETED
- `cancelled` → status = CANCELLED

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "booking_type": "HOURLY",
      "branch_name": "Sân Bình Thạnh",
      "branch_image": "https://...",
      "court_name": "Sân 1",
      "date": "2026-03-27",
      "start_time": "08:00",
      "end_time": "09:00",
      "final_amount": 140000,
      "status": "CONFIRMED",
      "has_review": false,
      "created_at": "2026-03-26T08:00:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 15 }
}
```

---

### GET /api/v1/bookings/:id

Chi tiết booking.

**Auth:** Required (CUSTOMER — phải là owner của booking, hoặc OWNER — booking thuộc sân của mình)

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "booking_type": "HOURLY",
    "customer": { "id": "uuid", "full_name": "...", "phone": "..." },
    "branch": { "id": "uuid", "name": "...", "address": "..." },
    "court": { "id": "uuid", "name": "Sân 1" },
    "date": "2026-03-27",
    "start_time": "08:00",
    "end_time": "09:00",
    "total_amount": 150000,
    "service_fee": 0,
    "discount_amount": 10000,
    "final_amount": 140000,
    "voucher_code": "WELCOME10",
    "points_used": 0,
    "status": "CONFIRMED",
    "payment": {
      "method": "MOMO",
      "status": "COMPLETED",
      "paid_at": "2026-03-26T08:02:00Z"
    },
    "event": null,
    "long_term": null,
    "review": null,
    "created_at": "2026-03-26T08:00:00Z"
  }
}
```

---

### POST /api/v1/bookings/:id/cancel

Hủy booking.

**Auth:** Required (CUSTOMER, owner của booking)

**Logic:**
1. Kiểm tra booking thuộc customer
2. Kiểm tra status = CONFIRMED (hoặc PENDING)
3. Cập nhật status → CANCELLED, cancelled_at = now
4. Xóa Redis lock nếu PENDING
5. KHÔNG hoàn tiền (chính sách BRD)
6. Cập nhật reputation: tăng cancellation_rate
7. Queue `reputation:recalculate` job
8. Emit socket `court:schedule_update`
9. Gửi notification đến owner (nếu CONFIRMED)
10. Invalidate schedule cache

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "status": "CANCELLED",
    "message": "Booking đã được hủy. Theo chính sách, tiền không được hoàn lại."
  }
}
```

**Confirmation popup (frontend):**
> "Chính sách không hoàn tiền. Bạn có chắc chắn muốn hủy không?"

---

### GET /api/v1/bookings/owner

Danh sách booking cho owner (tất cả sân thuộc cơ sở của owner).

**Auth:** Required (OWNER)

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `branch_id` | UUID | Lọc theo cơ sở |
| `court_id` | UUID | Lọc theo sân |
| `date` | string | Lọc theo ngày |
| `status` | string | Lọc theo trạng thái |

---

## Booking Expiry (Background Job)

Job `booking:check-expiry` chạy mỗi 30 giây:

1. `SELECT * FROM bookings WHERE status = 'PENDING' AND expires_at < NOW()`
2. Cho mỗi booking:
   - UPDATE status = 'CANCELLED'
   - DEL Redis lock `booking_lock:{courtId}:{date}:{startTime}`
   - Emit socket `court:schedule_update`
3. Log số booking đã expire

## Pricing Logic

### Xác định giá theo khung giờ

```
Nếu branch có peak_price và off_peak_price:
  - Peak hours (17:00-21:00 mặc định): dùng peak_price
  - Off-peak hours (6:00-16:00): dùng off_peak_price
  - Còn lại: dùng default_price
Nếu không:
  - Luôn dùng default_price
```

Peak hours config có thể mở rộng sau trong system_configs.

### Giảm giá dài hạn

| Duration | Discount |
|----------|----------|
| 1 tháng | 0% |
| 3 tháng | 10% |
| 6 tháng | 15% |
| 12 tháng | 20% |

### Phí dịch vụ

Phí dịch vụ hiển thị "Miễn phí" với hạng Starter. Các hạng khác: phí = 0 (đã tính vào phí nền tảng trừ từ doanh thu owner).

## Socket Events

| Event | Direction | Payload |
|-------|-----------|---------|
| `court:schedule_update` | Server → Client | `{ courtId, date, slots: [...] }` |
| `booking:new` | Server → Owner | `{ bookingId, customerName, courtName, date, time, amount }` |
| `booking:cancelled` | Server → Owner | `{ bookingId, customerName, courtName, date, time }` |
| `payment:confirmed` | Server → Customer | `{ bookingId, amount }` (emitted từ payment webhook) |
