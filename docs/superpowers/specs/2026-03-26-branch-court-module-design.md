# Branch & Court Module — Design Spec

## Tổng quan

Module quản lý cơ sở (branch) và sân (court) cho Courtly. Phạm vi Phase 1:
- **Backend**: Branch CRUD + search + draft wizard, Court CRUD + lock/unlock, Schedule API (available + maintenance), Image upload, Maintenance slots
- **Owner frontend**: Branch wizard 4 bước (draft per step), branch list/detail/edit, court management, schedule calendar, maintenance management
- **Customer frontend**: Branch search (list view only), branch detail page

## Quyết định kiến trúc

| Quyết định | Chọn | Lý do |
|-----------|------|-------|
| Schedule slots | Compute on-the-fly | Không lưu DB, generate từ opening/closing + slot_duration, overlay maintenance. Cache Redis 30s |
| Draft wizard | Branch table status=DRAFT | Mỗi step PATCH branch record. Không cần drafts table riêng |
| Branch search | Prisma + Redis cache | Filter bằng WHERE clauses, ILIKE cho search name, cache queryHash TTL 2 phút |
| City/District | OSM Nominatim geocoding | Owner: address autocomplete → auto-fill city/district/lat/lng. Customer filter: DISTINCT từ existing branches |
| Map view | Backend only Phase 1 | GET /branches/map endpoint sẵn, frontend Leaflet skip sang Phase 2 |
| Amenities | Predefined list | Hardcode trong @courtly/shared/constants |
| Court/Surface types | Predefined list | Hardcode trong @courtly/shared/constants |
| Peak hours | Per branch | Owner define khung giờ peak, lưu JSON array |
| Slot duration | Per branch | Owner chọn 30/60/90/120 phút |

---

## Schema Changes

### Branch — thêm 2 fields

```prisma
slotDuration  Int   @default(60) @map("slot_duration")          // phút: 30, 60, 90, 120
peakHours     Json  @default("[]") @map("peak_hours") @db.JsonB  // [{"start":"17:00","end":"21:00"}]
```

### Branch — relaxed nullability cho DRAFT

Thay đổi các required fields thành nullable để hỗ trợ draft flow:

```prisma
// Từ String → String? (nullable)
address       String?      @db.VarChar(255)
city          String?      @db.VarChar(50)
district      String?      @db.VarChar(50)
contactName   String?      @map("contact_name") @db.VarChar(100)
contactPhone  String?      @map("contact_phone") @db.VarChar(11)
contactEmail  String?      @map("contact_email") @db.VarChar(255)

// Từ DateTime → DateTime? (nullable)
openingHour   DateTime?    @map("opening_hour") @db.Time()
closingHour   DateTime?    @map("closing_hour") @db.Time()

// Từ Int → Int? (nullable)
defaultPrice  Int?         @map("default_price")
```

`operating_days` giữ `Int[]` default `[]` (Prisma hỗ trợ empty array).

### Branch — thêm wizard step tracking

```prisma
wizardStep    Int          @default(1) @map("wizard_step")  // 1-4, track current step for draft resume
```

### Migration Steps

1. Thêm `slotDuration`, `peakHours`, `wizardStep` fields vào Branch model
2. Chuyển `address`, `city`, `district`, `contactName`, `contactPhone`, `contactEmail`, `openingHour`, `closingHour`, `defaultPrice` sang nullable
3. Run `pnpm db:push` (dev) hoặc `pnpm db:migrate` (tạo migration)
4. Update `packages/shared/src/validation/` — amenities schema mở rộng từ 4 → 10 values

### Validation cho fields mới

- `slot_duration`: chỉ chấp nhận `[30, 60, 90, 120]`
- `peak_hours`: array of `{ start: HH:mm, end: HH:mm }`, start < end, không overlap, nằm trong opening-closing hours
- DRAFT → PENDING transition: validate tất cả nullable fields NOT NULL + `default_price > 0` + `opening_hour < closing_hour` + `operating_days.length >= 1` + `courts.length >= 1`

---

## Predefined Constants (`@courtly/shared/constants`)

```javascript
export const AMENITIES = [
  'parking',           // Bãi đỗ xe
  'changing_room',     // Phòng thay đồ
  'shower',            // Nhà tắm
  'lighting',          // Hệ thống đèn
  'air_conditioning',  // Điều hòa
  'wifi',              // WiFi
  'pro_shop',          // Cửa hàng dụng cụ
  'canteen',           // Căn-tin
  'locker',            // Tủ khóa
  'water_dispenser',   // Máy nước
];

export const AMENITY_LABELS = {
  parking: 'Bãi đỗ xe',
  changing_room: 'Phòng thay đồ',
  shower: 'Nhà tắm',
  lighting: 'Hệ thống đèn',
  air_conditioning: 'Điều hòa',
  wifi: 'WiFi',
  pro_shop: 'Cửa hàng dụng cụ',
  canteen: 'Căn-tin',
  locker: 'Tủ khóa',
  water_dispenser: 'Máy nước',
};

export const COURT_TYPES = ['single', 'double', 'multi'];

export const COURT_TYPE_LABELS = {
  single: 'Đơn',
  double: 'Đôi',
  multi: 'Đa năng',
};

export const SURFACE_TYPES = ['pvc', 'wood', 'concrete', 'synthetic'];

export const SURFACE_TYPE_LABELS = {
  pvc: 'PVC',
  wood: 'Gỗ',
  concrete: 'Bê tông',
  synthetic: 'Nhựa tổng hợp',
};

export const SLOT_DURATIONS = [30, 60, 90, 120]; // phút
```

---

## API Endpoints

### Branch endpoints

Endpoints từ spec gốc `docs/modules/branch/spec.md` + bổ sung mới:

#### GET /api/v1/branches (public search)

Theo spec gốc, bổ sung `amenities` filter:

**Query params bổ sung:**
| Param | Type | Mô tả |
|-------|------|-------|
| `amenities` | string | Comma-separated. VD: `parking,wifi`. Filter: JSONB contains |

Logic filter amenities: `WHERE amenities @> '["parking","wifi"]'::jsonb`

#### GET /api/v1/branches/me

Danh sách branches của owner đang đăng nhập (theo spec gốc).

**Auth:** Required (OWNER)

Trả tất cả statuses: DRAFT, PENDING, ACTIVE, REJECTED, REVISION_REQUESTED. Không trả DELETED.

#### GET /api/v1/branches/:id (public detail)

Theo spec gốc, không thay đổi.

#### GET /api/v1/branches/map (backend only Phase 1)

Theo spec gốc. Backend implement đầy đủ, frontend consume ở Phase 2.

#### DELETE /api/v1/branches/:id (soft delete)

Theo spec gốc. Set status = DELETED. Check không có booking tương lai trước khi xóa.

#### POST /api/v1/branches (tạo draft — step 1)

Thay đổi so với spec gốc: tạo record DRAFT thay vì chờ submit cuối.

**Request (step 1 — thông tin cơ bản):**
```json
{
  "name": "Courtly Bình Thạnh",
  "brand_name": "Courtly Sports Center",
  "description": "Sân cầu lông chất lượng cao...",
  "amenities": ["parking", "changing_room"],
  "status": "DRAFT"
}
```

**Logic:**
1. Validate step 1 fields (name required, amenities from predefined list)
2. Tạo Branch record status=DRAFT, wizard_step=1
3. Nullable fields (address, city, district, contact*, opening/closing, default_price) giữ NULL
4. Return branch ID

**Response 201:**
```json
{
  "data": {
    "id": "uuid",
    "status": "DRAFT",
    "wizard_step": 1
  }
}
```

#### PATCH /api/v1/branches/:id (update draft — steps 2-4)

**Step 2 — Địa chỉ & Bản đồ:**
```json
{
  "address": "123 Điện Biên Phủ",
  "city": "Hồ Chí Minh",
  "district": "Bình Thạnh",
  "lat": 10.8012,
  "lng": 106.7109,
  "contact_name": "Nguyễn Văn A",
  "contact_phone": "0901234567",
  "contact_email": "contact@courtly.vn"
}
```

**Step 3 — Sân & Giá:**
```json
{
  "courts": [
    {
      "name": "Sân 1",
      "court_type": "double",
      "surface_type": "pvc",
      "has_lighting": true
    }
  ],
  "default_price": 150000,
  "peak_price": 200000,
  "off_peak_price": 100000,
  "peak_hours": [{ "start": "17:00", "end": "21:00" }],
  "slot_duration": 60,
  "opening_hour": "06:00",
  "closing_hour": "22:00",
  "has_break": false,
  "operating_days": [1, 2, 3, 4, 5, 6, 7]
}
```

Khi PATCH có `courts` array:
- Nếu branch chưa có courts → create
- Nếu đã có courts → so sánh: thêm mới, update existing (by id), xóa bỏ (by absence)

**Step 4 — Xác nhận & Submit:**
```json
{
  "status": "PENDING"
}
```

**Logic step 4:**
1. Validate toàn bộ required fields đã có (name, address, city, district, ≥1 court, default_price, opening < closing, ≥1 operating day, contact info)
2. Set status = PENDING
3. Gửi notification đến Admin
4. Return branch data

**Validation:** Khi chuyển DRAFT → PENDING, phải validate toàn bộ. Khi PATCH draft, chỉ validate fields có trong request.

#### GET /api/v1/branches/:id/draft

Lấy draft branch để resume wizard.

**Auth:** Required (OWNER, phải là owner của branch)

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "status": "DRAFT",
    "wizard_step": 2,
    "name": "Courtly Bình Thạnh",
    "address": "123 Điện Biên Phủ",
    "courts": [],
    "...": "..."
  }
}
```

`wizard_step` lưu trong DB, update mỗi khi PATCH thành công. Frontend dùng field này để nhảy đến step đúng khi resume.

#### GET /api/v1/branches/locations

Danh sách city/district có branches ACTIVE (cho customer search filter).

**Auth:** Public

**Response 200:**
```json
{
  "data": [
    {
      "city": "Hồ Chí Minh",
      "districts": ["Bình Thạnh", "Quận 1", "Quận 7"]
    },
    {
      "city": "Hà Nội",
      "districts": ["Cầu Giấy", "Đống Đa"]
    }
  ]
}
```

Cache Redis `branches:locations` TTL 10 phút. Invalidate khi branch status thay đổi.

#### GET /api/v1/geocode/search

Proxy Nominatim geocoding cho frontend (tránh CORS, rate limit control).

**Auth:** Required (OWNER)

**Query params:**
| Param | Type | Mô tả |
|-------|------|-------|
| `q` | string | Địa chỉ cần tìm |

**Logic:**
1. Rate limit: `geocodeLimiter` — 1 req/giây per user (keyed by `req.user.id`), thêm vào `middleware/rate-limit.js`
2. Forward request đến `https://nominatim.openstreetmap.org/search`
3. Filter kết quả chỉ Việt Nam (`countrycodes=vn`)
4. Parse trả về: address, city (state), district (county/suburb), lat, lng

**Response 200:**
```json
{
  "data": [
    {
      "display_name": "123 Điện Biên Phủ, Phường 15, Bình Thạnh, Hồ Chí Minh",
      "address": "123 Điện Biên Phủ",
      "city": "Hồ Chí Minh",
      "district": "Bình Thạnh",
      "lat": 10.8012,
      "lng": 106.7109
    }
  ]
}
```

### Court endpoints

Theo spec gốc:
- `GET /api/v1/branches/:branchId/courts` — list courts
- `POST /api/v1/branches/:branchId/courts` — add court (standalone, ngoài wizard)
- `PATCH /api/v1/branches/:branchId/courts/:id` — edit court info

Bổ sung:

#### PATCH /api/v1/branches/:branchId/courts/:id/status

Lock/unlock sân.

**Auth:** Required (OWNER, owner của branch)

**Request:**
```json
{
  "status": "LOCKED",
  "lock_reason": "Bảo trì sàn"
}
```

**Logic:**
1. Check ownership
2. Nếu lock: kiểm tra có booking CONFIRMED tương lai → cảnh báo (không block, nhưng owner phải confirm)
3. Update status + lock_reason
4. Invalidate schedule cache

### Schedule endpoint

#### GET /api/v1/branches/:branchId/courts/:courtId/schedule

**Auth:** Public (Phase 1 — view only, không có booking). Phase 2 sẽ thêm auth khi cần hiển thị customer_name cho OWNER.

Bổ sung slot generation logic so với spec gốc:

**Slot generation algorithm:**
1. Lấy branch: `opening_hour`, `closing_hour`, `slot_duration`, `has_break`, `break_start`, `break_end`, `peak_hours`
2. Generate time slots từ opening → closing, mỗi slot = slot_duration phút
3. Loại bỏ slots overlap với break time
4. Với mỗi slot, check:
   - `maintenance_slots` table → status = `maintenance`
   - (Phase 2) `bookings` table → status = `booked`/`pending`
   - Nếu không match → status = `available`
5. Gắn price cho mỗi slot:
   - Nếu slot nằm trong `peak_hours` → `peak_price` (hoặc `default_price` nếu peak_price null)
   - Ngược lại → `off_peak_price` (hoặc `default_price` nếu off_peak_price null)

**Response 200:**
```json
{
  "data": {
    "court_id": "uuid",
    "court_name": "Sân 1",
    "date": "2026-03-26",
    "opening_hour": "06:00",
    "closing_hour": "22:00",
    "slot_duration": 60,
    "slots": [
      { "start": "06:00", "end": "07:00", "status": "available", "price": 100000 },
      { "start": "07:00", "end": "08:00", "status": "available", "price": 100000 },
      { "start": "17:00", "end": "18:00", "status": "available", "price": 200000 },
      { "start": "09:00", "end": "10:00", "status": "maintenance" }
    ]
  }
}
```

### Maintenance endpoints

Giữ nguyên spec gốc (`PATCH /branches/:branchId/courts/:id/maintenance`).

Bổ sung:
- Khi add maintenance, check slot_duration alignment — maintenance start/end phải align với slot boundaries
- Phase 1: maintenance add/remove chỉ invalidate Redis cache. Socket.io emit `court:schedule_update` deferred sang Phase 2 cùng booking integration

### Image upload

Giữ nguyên spec gốc (`POST /api/v1/upload/branch-images`).

Upload middleware đã có (`branchImageUpload` trong `middleware/upload.js`).

**Cloudinary folder structure:**
- Branch images: `courtly/branches/{branchId}/`
- Transformation: auto quality, max 1200px width

---

## Backend Module Structure

```
src/modules/branch/
├── branch.routes.js        ← Routes cho branch + geocode
├── branch.controller.js    ← Request handling
├── branch.service.js       ← Business logic (CRUD, search, draft)
├── branch.validation.js    ← Zod schemas
└── branch.constants.js     ← Branch-specific constants (nếu cần)

src/modules/court/
├── court.routes.js         ← Routes cho court + schedule + maintenance
├── court.controller.js
├── court.service.js        ← CRUD, schedule generation, maintenance
└── court.validation.js
```

---

## Redis Cache Keys

| Key | TTL | Trigger invalidate |
|-----|-----|--------------------|
| `branches:list:{queryHash}` | 2 phút | Branch create/update/delete/status change |
| `branch:{id}` | 5 phút | Branch update |
| `branches:locations` | 10 phút | Branch status change (ACTIVE ↔ other) |
| `schedule:{courtId}:{date}` | 30 giây | Maintenance add/remove, (Phase 2) booking create/cancel |
| `branches:map:{queryHash}` | 2 phút | Branch create/update/delete |

---

## Frontend — Owner App

### Pages & Routes

| Route | Component | Mô tả |
|-------|-----------|-------|
| `/branches` | BranchListPage | Danh sách branches của owner + status badges |
| `/branches/new` | BranchWizardPage | Wizard 4 bước tạo mới |
| `/branches/[id]` | BranchDetailPage | Chi tiết + edit |
| `/branches/[id]/courts` | CourtManagementPage | Quản lý sân (add/edit/lock) |
| `/branches/[id]/schedule` | SchedulePage | Calendar view + maintenance management |

### Branch Wizard (4 bước)

**Step 1 — Thông tin cơ bản:**
- Tên cơ sở (text input)
- Tên thương hiệu (optional text input)
- Mô tả (textarea)
- Tiện ích (checkbox grid từ AMENITIES list)
- Ảnh cơ sở (image uploader, max 10 ảnh, drag & drop reorder)
- → POST /branches tạo draft, lưu branch ID

**Step 2 — Địa chỉ & Bản đồ:**
- Tìm kiếm địa chỉ (input + Nominatim autocomplete)
- Hiển thị kết quả trên mini map (Leaflet, static marker — chỉ hiển thị, không interactive)
- Auto-fill: city, district, lat, lng
- Thông tin liên hệ: tên, SĐT, email (pre-filled từ owner profile)
- → PATCH /branches/:id

**Step 3 — Sân & Giá:**
- Danh sách sân (dynamic form: add/remove court rows)
  - Mỗi sân: tên, loại sân (dropdown), loại mặt sân (dropdown), có đèn (toggle)
- Giờ hoạt động: opening_hour, closing_hour (time picker)
- Nghỉ giữa ngày: toggle + break_start, break_end
- Ngày hoạt động: checkbox T2-CN
- Slot duration: dropdown [30, 60, 90, 120] phút
- Giá: default_price, peak_price (optional), off_peak_price (optional)
- Peak hours: time range picker (nếu có peak_price)
- → PATCH /branches/:id (branch data + courts array)

**Step 4 — Xác nhận:**
- Review tất cả thông tin đã nhập (read-only summary)
- Ảnh preview
- Sân preview
- Button: "Gửi duyệt" (PATCH status=PENDING) hoặc "Lưu nháp"
- Validation lỗi nếu thiếu fields bắt buộc → highlight step cần quay lại

**Wizard state:**
- Zustand store `useBranchWizardStore`: current step, branch ID, validation errors
- Mỗi step gọi API, store chỉ track UI state
- Resume: load draft từ `GET /branches/:id/draft`, nhảy đến step chưa hoàn thành

### Branch List Page

- Card list: tên, địa chỉ, status badge, total courts, avg rating
- Status badges: DRAFT (grey), PENDING (yellow), ACTIVE (green), REJECTED (red), REVISION_REQUESTED (orange)
- Actions: Continue draft, Edit (ACTIVE), View details
- Empty state nếu chưa có branch

### Schedule Calendar View

- Date picker (chọn ngày)
- Grid hiển thị slots cho tất cả courts của branch trong ngày đó
- Columns = courts, Rows = time slots
- Cell colors: xanh (available), xám (maintenance), (Phase 2: đỏ booked, vàng pending)
- Click cell maintenance → toggle add/remove maintenance
- Responsive: mobile scroll horizontal

---

## Frontend — Customer Web App

### Pages & Routes

| Route | Component | Mô tả |
|-------|-----------|-------|
| `/branches` | BranchSearchPage | Search + filter + list view |
| `/branches/[id]` | BranchDetailPage | Chi tiết + sân + schedule |

### Branch Search Page

- **Search bar**: text input (tìm theo tên)
- **Filters** (sidebar desktop / bottom sheet mobile):
  - City: dropdown (từ GET /branches/locations)
  - District: dropdown (dependent on city)
  - Price range: slider hoặc min/max inputs
  - Rating: minimum stars
  - Amenities: checkbox list
- **Sort**: dropdown — Rating cao nhất, Giá thấp nhất, Giá cao nhất
- **Results**: card list
  - Card: ảnh đầu tiên, tên, địa chỉ, rating stars, price, total courts, amenities icons
- **Pagination**: numbered pages hoặc "Load more"
- **Empty state**: "Không tìm thấy cơ sở nào phù hợp"

### Branch Detail Page

- **Header**: ảnh gallery (carousel/grid), tên, brand_name, address
- **Info section**: mô tả, amenities (icons + labels), giờ hoạt động, contact info
- **Map**: mini Leaflet map với single marker (static, chỉ hiển thị vị trí)
- **Courts section**: danh sách sân (card per court: tên, loại, mặt sân, đèn, status)
- **Schedule section**: date picker + schedule grid cho từng court
  - Hiển thị slots: available (xanh) + giá, maintenance (xám)
  - Phase 1: chỉ xem, không đặt (nút "Đặt sân" disabled với tooltip "Coming soon")
- **Reviews section**: placeholder "Chưa có đánh giá" (Phase 2)

---

## Error Handling

Sử dụng error codes từ `api-conventions.md`:

| Scenario | HTTP | Code | Message |
|----------|------|------|---------|
| Branch không tìm thấy | 404 | NOT_FOUND | Không tìm thấy cơ sở |
| Không phải owner | 403 | FORBIDDEN | Bạn không có quyền truy cập cơ sở này |
| Xóa branch có booking | 400 | BRANCH_HAS_BOOKINGS | Cơ sở có {count} booking chưa hoàn thành |
| Court bị khóa | 400 | COURT_LOCKED | Sân đang bị khóa |
| Maintenance conflict | 400 | SLOT_TAKEN | Khung giờ đã có booking |
| Draft validation fail | 400 | VALIDATION_ERROR | Chi tiết trong details[] |
| Invalid amenity | 400 | VALIDATION_ERROR | Tiện ích không hợp lệ |
| File upload fail | 400 | INVALID_FILE | Chỉ chấp nhận file JPG/PNG, tối đa 5MB |
| Slot outside hours | 400 | OUTSIDE_HOURS | Khung giờ ngoài giờ hoạt động |

---

## Testing Strategy

### Backend

- **Unit tests**: schedule slot generation (đúng số slots, break time excluded, peak price mapping), validation schemas
- **Integration tests**: Branch CRUD flow (create draft → patch steps → submit → verify in DB), search with filters, maintenance add/remove → schedule reflects change
- **Edge cases**: slot_duration không chia hết khoảng thời gian hoạt động (slot cuối ngắn hơn → skip), maintenance overlap, concurrent draft access

### Frontend

- **Component tests**: Wizard step forms validate đúng, schedule grid render đúng
- **E2E**: Owner tạo branch wizard → branch list hiển thị → customer search tìm thấy

---

## Scope Boundaries

### Phase 1 — In scope
- Branch CRUD + draft wizard + search + detail
- Court CRUD + lock/unlock
- Schedule (available + maintenance only)
- Maintenance management
- Image upload (Cloudinary)
- Geocode proxy (Nominatim)
- Owner app: wizard, list, detail, courts, schedule
- Customer app: search (list view), detail, schedule (view only)

### Phase 1 — Out of scope (Phase 2+)
- Customer frontend map view (Leaflet)
- Schedule: booked/pending/event statuses (depends on Booking module)
- Branch branding (Elite tier only)
- Socket.io real-time schedule updates
- Booking integration (nút "Đặt sân")
- Reviews display on branch detail
