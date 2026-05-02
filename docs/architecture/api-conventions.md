# API Conventions

## Base URL

```
/api/v1
```

## Authentication

- Header: `Authorization: Bearer <access_token>`
- Access token: JWT, expires 15 phút
- Refresh token: Lưu trong Redis, expires 7 ngày, rotation mỗi lần refresh
- Session tổng: 24 giờ (theo BRD) qua refresh token chain

## Request Format

- Content-Type: `application/json`
- File upload: `multipart/form-data`
- Query params cho GET: pagination, filter, sort
- Path params cho resource ID

## Response Format

### Success

```json
{
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8
  }
}
```

- Response đơn: `{ "data": { ... } }`
- Response danh sách: `{ "data": [...], "meta": { ... } }`
- Response không có body: HTTP 204 No Content

### Error

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ và số",
    "details": [
      {
        "field": "password",
        "message": "Mật khẩu phải có ít nhất 8 ký tự"
      }
    ]
  }
}
```

### Error Codes

| HTTP | Code | Mô tả |
|------|------|-------|
| 400 | `VALIDATION_ERROR` | Input không hợp lệ |
| 400 | `INVALID_VOUCHER` | Mã voucher không hợp lệ/hết hạn/đã dùng |
| 400 | `VOUCHER_EXPIRED` | Mã voucher đã hết hạn |
| 400 | `VOUCHER_USED` | Mã voucher đã được sử dụng |
| 400 | `VOUCHER_MIN_ORDER` | Đơn hàng chưa đạt giá trị tối thiểu |
| 400 | `INSUFFICIENT_POINTS` | Không đủ điểm |
| 400 | `SLOT_TAKEN` | Khung giờ đã bị đặt |
| 400 | `BOOKING_EXPIRED` | Phiên đặt sân hết 10 phút |
| 400 | `OTP_EXPIRED` | Mã OTP đã hết hạn |
| 400 | `OTP_INVALID` | Mã OTP không đúng |
| 400 | `OAUTH_FAILED` | Đăng nhập OAuth thất bại |
| 400 | `PASSWORD_REUSED` | Mật khẩu trùng 3 mật khẩu gần nhất |
| 400 | `WRONG_PASSWORD` | Mật khẩu hiện tại không đúng |
| 400 | `ALREADY_REVIEWED` | Đã đánh giá booking này |
| 400 | `NOT_COMPLETED` | Booking chưa hoàn thành |
| 400 | `BRANCH_INACTIVE` | Cơ sở không hoạt động |
| 400 | `COURT_LOCKED` | Sân đang bị khóa |
| 400 | `SLOT_MAINTENANCE` | Khung giờ đang bảo trì |
| 400 | `OUTSIDE_HOURS` | Khung giờ ngoài giờ hoạt động |
| 400 | `MISSING_REASON` | Thiếu lý do (khi admin khóa TK) |
| 400 | `MISSING_PHOTOS` | Thiếu ảnh xác minh |
| 400 | `MISSING_AGREEMENT` | Chưa đánh dấu cam kết |
| 400 | `INVALID_FILE` | File không đúng định dạng/dung lượng |
| 400 | `PAYMENT_FAILED` | Thanh toán thất bại |
| 401 | `UNAUTHORIZED` | Chưa đăng nhập / token hết hạn |
| 403 | `FORBIDDEN` | Không có quyền truy cập |
| 403 | `ACCOUNT_LOCKED` | Tài khoản bị khóa bởi admin |
| 403 | `ACCOUNT_LOCKED_15M` | Tài khoản bị khóa 15 phút (brute force) |
| 403 | `ACCOUNT_LOCKED_WEEK` | Tài khoản bị khóa 1 tuần (brute force) |
| 403 | `PENDING_APPROVAL` | Tài khoản đang chờ xét duyệt |
| 403 | `TIER_REQUIRED` | Cần hạng cao hơn (VD: Elite cho branding) |
| 404 | `NOT_FOUND` | Resource không tồn tại |
| 409 | `DUPLICATE` | Email đã tồn tại, mã voucher trùng |
| 429 | `RATE_LIMITED` | Quá nhiều request |
| 429 | `OTP_LOCKED` | Nhập sai OTP 3 lần, chờ 60 giây |
| 429 | `REPORT_LIMIT` | Tối đa 3 báo cáo/ngày |
| 500 | `INTERNAL_ERROR` | Lỗi server |

## Pagination

Query params:
- `page` — Trang hiện tại (default: 1)
- `limit` — Số item/trang (default: 20, max: 100)

## Filtering & Sorting

```
GET /api/v1/branches?city=ho-chi-minh&district=binh-thanh&min_rating=4&sort=-avg_rating&page=1&limit=20
```

- Filter: query params theo field name
- Sort: `sort=field` (ASC), `sort=-field` (DESC)

## Middleware Pipeline

```
Request
  → cors
  → helmet (security headers)
  → express-rate-limit
  → body parser (json / multipart)
  → authenticate (JWT verify → attach user)
  → authorize (check role)
  → validate (Zod schema)
  → controller handler
  → error handler (catch-all)
```

### authenticate middleware

```javascript
// Verify JWT, attach user to req
// Public routes (skip auth):
//   - POST /auth/register, /auth/login, /auth/oauth/google
//   - POST /auth/forgot-password, /auth/verify-otp, /auth/reset-password
//   - GET /branches, /branches/map, /branches/:id
//   - GET /branches/:id/reviews
//   - POST /payments/webhook (dùng HMAC thay JWT)
// Protected routes: require valid token
// Kết quả: req.user = { id, email, role }
```

### authorize middleware

```javascript
// Check req.user.role in allowed roles
// authorize('ADMIN')
// authorize('OWNER', 'ADMIN')
// authorize('CUSTOMER')
```

### validate middleware

```javascript
// Validate req.body / req.params / req.query against Zod schema
// Return 400 VALIDATION_ERROR nếu invalid
// validate({ body: createBookingSchema, params: z.object({ id: z.string().uuid() }) })
```

## Rate Limiting

| Route group | Limit | Window |
|-------------|-------|--------|
| Auth routes (`/auth/*`) | 20 req | 15 phút |
| Payment webhook | 100 req | 1 phút |
| Upload routes | 10 req | 1 phút |
| General API | 200 req | 1 phút |

## File Upload

- Endpoint nhận `multipart/form-data`
- Validate file size và format trước khi upload
- Upload trực tiếp lên Cloudinary qua SDK
- Trả về Cloudinary URL
- Giới hạn:
  - Avatar: 2MB, JPG/PNG
  - CCCD: 5MB, JPG/PNG
  - Ảnh sân: 5MB, JPG/PNG
  - Banner: 2MB, JPG/PNG, 1200x400px

## Versioning

- URL-based: `/api/v1/...`
- Breaking changes → `/api/v2/...`
- Non-breaking changes (thêm field) → giữ nguyên version
