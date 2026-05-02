# Module: Notification

## Tổng quan

Hệ thống thông báo real-time qua Socket.io và email qua Resend. Bao gồm in-app notifications (lưu DB) và push events (real-time).

## Cross-Module

Module này được gọi từ tất cả các module khác khi cần gửi thông báo.

## Database Tables

- `notifications`

## Notification Types

| Type | Actor nhận | Trigger | Channel |
|------|-----------|---------|---------|
| `BOOKING_NEW` | Owner | Booking CONFIRMED | Socket + DB + Email |
| `BOOKING_CANCELLED` | Owner | Customer hủy booking | Socket + DB |
| `PAYMENT_CONFIRMED` | Customer | Thanh toán thành công | Socket + DB + Email |
| `APPROVAL_RESULT` | Owner | Admin duyệt/từ chối (Lớp 1,2,3) | DB + Email |
| `REVISION_REQUESTED` | Owner | Admin yêu cầu chỉnh sửa | DB + Email |
| `POINTS_EARNED` | Customer | Cộng điểm (booking, review, birthday) | DB |
| `POINTS_EXPIRING` | Customer | Điểm sắp hết hạn (30 ngày) | DB + Email |
| `POINTS_EXPIRED` | Customer | Điểm đã hết hạn | DB |
| `TIER_CHANGE` | Customer/Owner | Thay đổi hạng | DB + Email |
| `BIRTHDAY` | Customer | Ngày sinh nhật | DB + Email |
| `ACCOUNT_LOCKED` | Customer/Owner | Admin khóa tài khoản | Email |
| `ACCOUNT_UNLOCKED` | Customer/Owner | Admin mở tài khoản | Email |
| `REVIEW_HIDDEN` | Customer | Admin ẩn đánh giá | DB |
| `COURT_LOCKED` | Owner | Admin khóa sân | DB + Email |
| `NEW_VOUCHER` | Customer | Voucher mới phù hợp hạng | DB |
| `REPORT_RECEIVED` | Admin | Customer báo cáo cơ sở | DB (badge) |
| `PENDING_APPROVAL` | Admin | Có hồ sơ chờ duyệt | DB (badge) |
| `SYSTEM` | All | Thông báo hệ thống (bảo trì, cập nhật, sự kiện đặc biệt). Admin tạo thủ công. | DB |

## API Endpoints

### GET /api/v1/notifications

Danh sách thông báo.

**Auth:** Required (bất kỳ role)

**Query params:**
| Param | Type | Default | Mô tả |
|-------|------|---------|-------|
| `page` | number | 1 | |
| `limit` | number | 20 | |
| `unread_only` | boolean | false | Chỉ lấy chưa đọc |

**Response 200:**
```json
{
  "data": {
    "unread_count": 3,
    "items": [
      {
        "id": "uuid",
        "type": "BOOKING_NEW",
        "title": "Booking mới",
        "message": "Nguyễn Văn A đã đặt Sân 1, ngày 27/03 lúc 08:00-09:00",
        "data": {
          "booking_id": "uuid",
          "customer_name": "Nguyễn Văn A",
          "court_name": "Sân 1"
        },
        "is_read": false,
        "created_at": "2026-03-26T10:00:00Z"
      }
    ]
  },
  "meta": { "page": 1, "limit": 20, "total": 50 }
}
```

---

### PATCH /api/v1/notifications/:id/read

Đánh dấu đã đọc.

**Auth:** Required

**Response:** 204 No Content

---

### PATCH /api/v1/notifications/read-all

Đánh dấu tất cả đã đọc.

**Auth:** Required

**Response:** 204 No Content

---

## Socket.io Architecture

### Connection

```javascript
// Client connect
const socket = io(API_URL, {
  auth: { token: accessToken }
});

// Server authenticate
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  const user = verifyJWT(token);
  socket.data.user = user;
  next();
});
```

### Rooms

| Room | Ai join | Mục đích |
|------|---------|----------|
| `user:{userId}` | Mỗi user khi connect | Nhận notification cá nhân |
| `court:{courtId}` | Customer đang xem schedule | Cập nhật khung giờ real-time |
| `owner:{ownerId}` | Owner khi đăng nhập | Nhận booking notifications |
| `admin` | Admin khi đăng nhập | Nhận approval badges |

### Events (Server → Client)

| Event | Room | Payload | Trigger |
|-------|------|---------|---------|
| `court:schedule_update` | `court:{courtId}` | `{ courtId, date, slots }` | Booking tạo/hủy/expire/maintenance |
| `booking:new` | `owner:{ownerId}` | `{ bookingId, customerName, courtName, date, time, amount }` | Booking CONFIRMED |
| `booking:cancelled` | `owner:{ownerId}` | `{ bookingId, customerName, courtName }` | Customer hủy |
| `payment:confirmed` | `user:{customerId}` | `{ bookingId, amount }` | Payment COMPLETED |
| `notification:new` | `user:{userId}` | `{ id, type, title, message }` | Bất kỳ notification mới |
| `approval:badge` | `admin` | `{ type, count }` | Có hồ sơ mới chờ duyệt |

### Redis Adapter

```javascript
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';

const pubClient = createClient({ url: REDIS_URL });
const subClient = pubClient.duplicate();

io.adapter(createAdapter(pubClient, subClient));
```

Cho phép Socket.io scale qua nhiều process/instance.

## Notification Service

```javascript
// Unified notification service
class NotificationService {
  // Tạo in-app notification (DB)
  // @param {string} userId
  // @param {string} type - notification type
  // @param {string} title
  // @param {string} message
  // @param {object} [data] - optional metadata
  async create(userId, type, title, message, data) { }

  // Gửi real-time qua Socket.io
  async emitToUser(userId, event, payload) { }

  // Gửi email qua Resend
  async sendEmail(to, template, vars) { }

  // Convenience: tạo notification + emit socket + gửi email (nếu cần)
  // @param {{ userId, type, title, message, data?, email? }} params
  async notify(params) { }
}
```

Tất cả modules gọi `notificationService.notify()` thay vì tự xử lý.

## Email Templates (Resend)

| Template ID | Trigger | Subject |
|-------------|---------|---------|
| `otp-verification` | Register, forgot password | "Mã xác thực Courtly" |
| `welcome-customer` | Customer verified | "Chào mừng bạn đến Courtly!" |
| `welcome-owner` | Owner verified | "Bắt đầu quản lý sân trên Courtly" |
| `booking-confirmed` | Payment completed | "Xác nhận đặt sân #{id}" |
| `booking-cancelled` | Booking cancelled | "Thông báo hủy booking #{id}" |
| `approval-approved` | Admin approved | "Hồ sơ của bạn đã được phê duyệt" |
| `approval-rejected` | Admin rejected | "Hồ sơ cần chỉnh sửa" |
| `points-expiring` | 30 ngày trước hết hạn | "X điểm sắp hết hạn" |
| `tier-upgrade` | Lên hạng | "Chúc mừng lên hạng {tier}!" |
| `birthday` | Ngày sinh nhật | "Chúc mừng sinh nhật!" |
| `account-locked` | Admin lock | "Tài khoản bị tạm khóa" |

## Admin Badge System

Admin dashboard hiển thị badge (số đếm) cho:
- Hồ sơ chủ sân chờ duyệt (Lớp 1)
- Cơ sở chờ duyệt (Lớp 2)
- TK ngân hàng chờ xác minh (Lớp 3)
- Báo cáo cơ sở chờ xử lý

Cập nhật qua socket event `approval:badge` khi có item mới.

```json
// approval:badge payload
{
  "owner_verifications": 3,
  "branch_approvals": 5,
  "bank_verifications": 2,
  "reports": 1
}
```
