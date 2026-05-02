# Module: Branch & Court

## Tổng quan

Quản lý cơ sở (branch) và sân (court). Bao gồm: tìm kiếm trên bản đồ/danh sách, xem chi tiết, thêm/sửa/xóa cơ sở (wizard 4 bước), quản lý sân, lịch đặt sân.

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| CB_04-01 | Tìm kiếm cơ sở trên bản đồ | Customer |
| CB_04-02 | Tìm kiếm theo danh sách các cơ sở | Customer |
| CB_05 | Xem danh sách các cơ sở | Customer |
| OB_04 | Xem/Sửa/Xóa cơ sở | Owner |
| OB_04-1 | Thêm cơ sở (wizard 4 bước) | Owner |
| OB_08 | Xem lịch book của từng sân | Owner |

## Database Tables

- `branches` — Cơ sở
- `branch_branding` — Cấu hình thương hiệu (1-1 với branches, Elite only)
- `courts` — Sân thuộc cơ sở
- `maintenance_slots` — Khung giờ bảo trì sân

Xem chi tiết tại [database-schema.md](../../architecture/database-schema.md).

## API Endpoints

### GET /api/v1/branches

Danh sách cơ sở (public, cho customer search).

**Auth:** Public (không cần đăng nhập). Nếu đã đăng nhập, có thể cá nhân hóa kết quả.

**Query params:**
| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| `city` | string | — | Lọc theo tỉnh/thành |
| `district` | string | — | Lọc theo quận/huyện |
| `min_price` | number | — | Giá tối thiểu |
| `max_price` | number | — | Giá tối đa |
| `min_rating` | number | — | Điểm đánh giá tối thiểu |
| `search` | string | — | Tìm theo tên cơ sở |
| `sort` | string | `-avg_rating` | Sort field. Options: `avg_rating`, `-avg_rating`, `default_price`, `-default_price` |
| `page` | number | 1 | |
| `limit` | number | 20 | Max 100 |

**Logic:**
1. Chỉ trả branches WHERE status = 'ACTIVE'
2. Cache Redis `branches:list:{queryHash}` TTL 2 phút
3. Sort mặc định: `avg_rating DESC`

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Sân Cầu lông Bình Thạnh",
      "address": "123 Điện Biên Phủ",
      "city": "Hồ Chí Minh",
      "district": "Bình Thạnh",
      "images": ["https://..."],
      "default_price": 150000,
      "avg_rating": 4.5,
      "total_reviews": 42,
      "total_courts": 6,
      "amenities": ["parking", "changing_room", "shower", "lighting"]
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 85, "totalPages": 5 }
}
```

---

### GET /api/v1/branches/map

Lấy cơ sở cho hiển thị bản đồ (Leaflet/OSM).

**Auth:** Public (không cần đăng nhập)

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `lat` | number | Vĩ độ trung tâm |
| `lng` | number | Kinh độ trung tâm |
| `radius` | number | Bán kính (km), default 10, max 50 |

**Giới hạn:** Trả tối đa 200 markers. Nếu vùng quá đông, frontend nên dùng clustering (leaflet.markercluster).

**Logic:**
1. Chỉ branches ACTIVE
2. Tính khoảng cách bằng Haversine formula (hoặc PostGIS sau)
3. Trả về fields tối thiểu cho marker: id, name, lat, lng, avg_rating, default_price

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Sân Bình Thạnh",
      "lat": 10.8012,
      "lng": 106.7109,
      "avg_rating": 4.5,
      "default_price": 150000,
      "address": "123 Điện Biên Phủ"
    }
  ]
}
```

**Fallback:** Nếu map API lỗi, frontend tự chuyển sang danh sách. Hiển thị "Bản đồ tạm thời không khả dụng".

---

### GET /api/v1/branches/:id

Chi tiết cơ sở + danh sách sân + đánh giá.

**Auth:** Public (không cần đăng nhập)

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "name": "Sân Cầu lông Bình Thạnh",
    "brand_name": "Courtly Sports",
    "address": "123 Điện Biên Phủ",
    "city": "Hồ Chí Minh",
    "district": "Bình Thạnh",
    "lat": 10.8012,
    "lng": 106.7109,
    "description": "Sân cầu lông chất lượng cao...",
    "amenities": ["parking", "changing_room", "shower", "lighting"],
    "images": ["https://..."],
    "opening_hour": "06:00",
    "closing_hour": "22:00",
    "operating_days": [1, 2, 3, 4, 5, 6, 7],
    "default_price": 150000,
    "peak_price": 200000,
    "off_peak_price": 100000,
    "avg_rating": 4.5,
    "total_reviews": 42,
    "contact_phone": "0901234567",
    "courts": [
      {
        "id": "uuid",
        "name": "Sân 1",
        "court_type": "Đôi",
        "surface_type": "PVC",
        "has_lighting": true,
        "status": "ACTIVE"
      }
    ],
    "recent_reviews": [
      {
        "id": "uuid",
        "customer_name": "Nguyễn Văn B",
        "rating": 5,
        "comment": "Sân rất tốt",
        "created_at": "2026-03-20T10:00:00Z"
      }
    ],
    "branding": {
      "tagline": "Sân cầu lông chất lượng cao — Đặt dễ, chơi ngon",
      "color": "#2563EB",
      "logo_url": "https://...",
      "banner_url": "https://...",
      "announcement": "Mở cửa Tết — Đặt sân không cần đặt cọc!",
      "show_rating": true,
      "show_booking_count": true,
      "website": "https://...",
      "facebook": "courtlysports",
      "instagram": "@courtly"
    }
  }
}
```

Cache Redis `branch:{id}` TTL 5 phút. Branding chỉ có nếu owner hạng Elite.

---

### GET /api/v1/branches/me

Danh sách cơ sở của owner đang đăng nhập.

**Auth:** Required (OWNER)

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Sân Bình Thạnh",
      "address": "...",
      "status": "ACTIVE",
      "total_courts": 6,
      "total_bookings": 234,
      "avg_rating": 4.5,
      "created_at": "..."
    }
  ]
}
```

---

### POST /api/v1/branches

Thêm cơ sở mới (wizard 4 bước).

**Auth:** Required (OWNER, status ACTIVE)

**Request:**
```json
{
  "name": "Courtly Bình Thạnh",
  "brand_name": "Courtly Sports Center",
  "address": "123 Điện Biên Phủ",
  "city": "Hồ Chí Minh",
  "district": "Bình Thạnh",
  "lat": 10.8012,
  "lng": 106.7109,
  "description": "Sân cầu lông chất lượng cao...",
  "amenities": ["parking", "changing_room"],
  "images": ["cloudinary-url-1", "cloudinary-url-2"],
  "courts": [
    {
      "name": "Sân 1",
      "court_type": "Đôi",
      "surface_type": "PVC",
      "has_lighting": true
    },
    {
      "name": "Sân 2",
      "court_type": "Đơn",
      "surface_type": "Gỗ",
      "has_lighting": false
    }
  ],
  "default_price": 150000,
  "peak_price": 200000,
  "off_peak_price": 100000,
  "opening_hour": "06:00",
  "closing_hour": "22:00",
  "has_break": false,
  "operating_days": [1, 2, 3, 4, 5, 6, 7],
  "contact_name": "Nguyễn Văn A",
  "contact_phone": "0901234567",
  "contact_email": "contact@courtly.vn"
}
```

**Validation:**
- `name`: 2-150 ký tự, required
- `address`: 5-255 ký tự, required
- `city`, `district`: required
- `courts`: array, ít nhất 1 sân
- `default_price`: số dương, required
- `opening_hour` < `closing_hour`
- `operating_days`: array 1-7, ít nhất 1 ngày
- `contact_name`: 2-100, required
- `contact_phone`: 10-11 số, required
- `contact_email`: email format, required
- Images: tối đa 5MB, PNG/JPG/JPEG

**Logic:**
1. Validate input
2. Tạo branch status = PENDING
3. Tạo courts thuộc branch
4. Gửi notification đến Admin (badge)
5. Trả 201

**Response 201:**
```json
{
  "data": {
    "id": "uuid",
    "status": "PENDING",
    "message": "Cơ sở đang chờ Admin phê duyệt"
  }
}
```

**Draft support:** Nếu `status: "DRAFT"` trong request → lưu nháp, không gửi phê duyệt.

---

### PATCH /api/v1/branches/:id

Sửa thông tin cơ sở.

**Auth:** Required (OWNER, phải là owner của branch)

**Logic:**
1. Kiểm tra ownership
2. Cập nhật fields cho phép
3. Invalidate cache `branch:{id}`

---

### DELETE /api/v1/branches/:id

Xóa cơ sở.

**Auth:** Required (OWNER)

**Logic:**
1. Kiểm tra ownership
2. Kiểm tra KHÔNG có booking tương lai (status PENDING hoặc CONFIRMED, date ≥ today)
3. Có booking → 400 "Cơ sở này có X booking chưa hoàn thành. Không thể xóa"
4. Soft delete: set status = DELETED (hoặc hard delete nếu không cần giữ lịch sử)

---

### GET /api/v1/branches/:branchId/courts

Danh sách sân của cơ sở.

**Response 200:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Sân 1",
      "court_type": "Đôi",
      "surface_type": "PVC",
      "has_lighting": true,
      "status": "ACTIVE"
    }
  ]
}
```

---

### POST /api/v1/branches/:branchId/courts

Thêm sân mới vào cơ sở.

**Auth:** Required (OWNER, owner của branch)

---

### PATCH /api/v1/branches/:branchId/courts/:id

Sửa thông tin sân.

**Auth:** Required (OWNER)

---

### GET /api/v1/branches/:branchId/courts/:id/schedule

Lịch đặt sân theo ngày (grid timeline).

**Auth:** Required (CUSTOMER hoặc OWNER)

**Query params:**
| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| `date` | string (YYYY-MM-DD) | today | Ngày cần xem |

**Response 200:**
```json
{
  "data": {
    "court_id": "uuid",
    "court_name": "Sân 1",
    "date": "2026-03-26",
    "opening_hour": "06:00",
    "closing_hour": "22:00",
    "slots": [
      { "start": "06:00", "end": "07:00", "status": "available" },
      { "start": "07:00", "end": "08:00", "status": "booked", "customer_name": "Nguyễn Văn A (chỉ hiển thị cho OWNER, customer thấy 'Đã đặt')" },
      { "start": "08:00", "end": "09:00", "status": "pending", "expires_at": "2026-03-26T08:05:00Z" },
      { "start": "09:00", "end": "10:00", "status": "maintenance" }
    ]
  }
}
```

Slot status:
- `available` — trống, có thể đặt
- `booked` — đã đặt (CONFIRMED)
- `pending` — đang chờ thanh toán (lock 10 phút)
- `maintenance` — bảo trì (owner đánh dấu)
- `event` — sự kiện

Cache Redis `schedule:{courtId}:{date}` TTL 30 giây. Invalidate khi có booking mới/hủy.

---

### PATCH /api/v1/branches/:branchId/courts/:id/maintenance

Đánh dấu/bỏ đánh dấu bảo trì.

**Auth:** Required (OWNER)

**Request:**
```json
{
  "date": "2026-03-27",
  "start_time": "09:00",
  "end_time": "12:00",
  "action": "add"
}
```

`action`: `add` hoặc `remove`.

**Logic:**
1. Kiểm tra không có booking CONFIRMED trong khung giờ đó
2. Tạo/xóa maintenance record
3. Invalidate schedule cache
4. Emit socket `court:schedule_update`

---

## Upload ảnh cơ sở

### POST /api/v1/upload/branch-images

**Auth:** Required (OWNER)

**Request:** `multipart/form-data`, multiple files

**Logic:**
1. Validate: tối đa 10 ảnh, mỗi ảnh ≤5MB, PNG/JPG/JPEG
2. Upload lên Cloudinary folder `courtly/branches/{branchId}`
3. Trả về array URLs

**Response 200:**
```json
{
  "data": {
    "urls": ["https://res.cloudinary.com/..."]
  }
}
```

## Socket Events

| Event | Trigger | Payload |
|-------|---------|---------|
| `court:schedule_update` | Booking tạo/hủy/expire, maintenance | `{ courtId, date, slots }` |

Client join room `court:{courtId}` khi đang xem schedule.
