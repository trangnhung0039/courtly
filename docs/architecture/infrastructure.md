# Infrastructure

## Redis Usage

Redis đảm nhiệm nhiều vai trò:

### 1. Session & Auth

| Key pattern | Value | TTL | Mô tả |
|-------------|-------|-----|-------|
| `refresh_token:{userId}:{tokenId}` | token hash | 7 ngày | Refresh token rotation |
| `login_attempts:{email}` | counter (int) | 15 phút | Đếm lần đăng nhập sai, max 5 |
| `login_lockout:{email}` | counter (int) | 1 tuần | Đếm lần bị lock 15 phút, max 5 → lock 1 tuần |
| `otp:{email}` | OTP 6 số | 5 phút | OTP xác thực email |
| `otp_attempts:{email}` | counter (int) | 5 phút | Đếm lần nhập sai OTP, max 3 |

### 2. Booking Lock

| Key pattern | Value | TTL | Mô tả |
|-------------|-------|-----|-------|
| `booking_lock:{courtId}:{date}:{startTime}` | bookingId | 10 phút | Khóa khung giờ chờ thanh toán |

### 3. Cache

| Key pattern | Value | TTL | Mô tả |
|-------------|-------|-----|-------|
| `branch:{id}` | JSON branch detail | 5 phút | Cache chi tiết cơ sở |
| `branches:list:{queryHash}` | JSON list | 2 phút | Cache danh sách search |
| `schedule:{courtId}:{date}` | JSON slots | 30 giây | Cache lịch sân |
| `system_config:{key}` | JSON config | 10 phút | Cache cấu hình hệ thống |

### 4. Socket.io Adapter

Redis adapter cho phép Socket.io scale qua nhiều process/instance.

### 5. BullMQ Job Queue

Redis là backend cho tất cả background jobs.

---

## Background Jobs (BullMQ)

### Job Definitions

#### `booking:check-expiry`
- **Schedule**: Mỗi 30 giây
- **Logic**:
  1. Query bookings WHERE status = 'PENDING' AND expires_at < NOW()
  2. Update status → 'CANCELLED'
  3. Xóa Redis booking lock
  4. Emit socket `court:schedule_update` cho court
  5. Log cancellation

#### `loyalty:check-expiry`
- **Schedule**: Hàng ngày lúc 00:00
- **Logic**:
  1. Query loyalty_points_log WHERE expires_at < NOW() AND points > 0
  2. Tạo record trừ điểm (source = EXPIRED)
  3. Cập nhật customer_tiers.active_points
  4. Gửi notification nếu điểm bị trừ

#### `loyalty:expiry-warning`
- **Schedule**: Hàng ngày lúc 09:00
- **Logic**:
  1. Query điểm sắp hết hạn trong 30 ngày
  2. Gửi notification + email cảnh báo

#### `loyalty:birthday`
- **Schedule**: Hàng ngày lúc 08:00
- **Logic**:
  1. Query users WHERE date_of_birth month/day = today
  2. Cộng điểm sinh nhật (từ system_configs)
  3. Gửi notification chúc mừng

#### `tier:owner-recalculate`
- **Schedule**: Ngày 1 hàng tháng lúc 01:00
- **Logic**:
  1. Lấy tất cả owner tiers + stats tháng trước
  2. So với ngưỡng trong system_configs
  3. Nếu đủ điều kiện → lên hạng
  4. Nếu tụt dưới ngưỡng → check grace month
     - Chưa grace → set is_grace_month = true, giữ hạng
     - Đã grace → hạ hạng
  5. Cập nhật fee_percent theo tier
  6. Gửi notification kết quả

#### `tier:customer-recalculate`
- **Schedule**: Hàng ngày lúc 02:00
- **Logic**:
  1. Query customer_tiers + total_points
  2. So với ngưỡng (Đồng/Bạc/Vàng/Bạch Kim)
  3. Cập nhật tier nếu thay đổi
  4. Gửi notification nếu lên hạng

#### `reputation:recalculate`
- **Trigger**: Sau mỗi booking COMPLETED hoặc CANCELLED
- **Logic**:
  1. Tính on_time_rate = completed / (completed + cancelled) * 100
  2. Tính cancellation_rate = cancelled / total * 100
  3. reputation_score = weighted formula
  4. Cập nhật badges

#### `escrow:disburse`
- **Trigger**: Sau booking COMPLETED (giờ kết thúc đã qua)
- **Logic**:
  1. Kiểm tra owner có bank_account VERIFIED
  2. Tính tiền sau phí nền tảng + phí cổng thanh toán
  3. Giải ngân qua quy trình đối soát SePay / thủ công (tùy cấu hình)
  4. Gửi notification cho owner

#### `report:export`
- **Trigger**: On-demand khi owner/admin yêu cầu xuất Excel
- **Logic**:
  1. Query data theo filter
  2. Generate Excel file (exceljs)
  3. Upload lên Cloudinary
  4. Gửi notification với download link

### Queue Configuration

```javascript
// Queues
const bookingQueue = new Queue('booking', { connection: redis });
const loyaltyQueue = new Queue('loyalty', { connection: redis });
const tierQueue = new Queue('tier', { connection: redis });
const notificationQueue = new Queue('notification', { connection: redis });
const exportQueue = new Queue('export', { connection: redis });

// Repeatable jobs
bookingQueue.add('check-expiry', {}, {
  repeat: { every: 30_000 } // 30 giây
});

loyaltyQueue.add('check-expiry', {}, {
  repeat: { pattern: '0 0 * * *' } // 00:00 hàng ngày
});

tierQueue.add('owner-recalculate', {}, {
  repeat: { pattern: '0 1 1 * *' } // 01:00 ngày 1 hàng tháng
});
```

---

## Security

### HTTPS/TLS

- Enforce TLS 1.2+ ở platform level (Vercel, Render tự handle)
- HSTS header: `Strict-Transport-Security: max-age=31536000; includeSubDomains`

### CORS

```javascript
const corsOptions = {
  origin: [
    process.env.WEB_URL,    // customer app
    process.env.OWNER_URL,  // owner app
    process.env.ADMIN_URL,  // admin app
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
};
```

### Security Headers (Helmet)

```javascript
app.use(helmet({
  contentSecurityPolicy: true,
  crossOriginEmbedderPolicy: true,
  crossOriginOpenerPolicy: true,
  crossOriginResourcePolicy: true,
  dnsPrefetchControl: true,
  frameguard: true,
  hidePoweredBy: true,
  hsts: true,
  ieNoOpen: true,
  noSniff: true,
  referrerPolicy: true,
  xssFilter: true,
}));
```

### Password Security

- Hash: bcrypt, salt rounds 12
- Validate: ≥8 ký tự, ít nhất 1 chữ số (customer), + 1 chữ hoa + 1 ký tự đặc biệt (owner)
- Password history: không trùng 3 mật khẩu gần nhất (forgot password flow)

### Brute Force Protection

```
Sai mật khẩu lần 1-4: Trả "Mật khẩu/Tài khoản không hợp lệ"
Sai mật khẩu lần 5: Khóa 15 phút (set login_attempts TTL 15m)
5 lần bị khóa 15 phút: Khóa 1 tuần (set login_lockout TTL 1w)
```

### Payment IPN Security (SePay)

```javascript
// Header X-Secret-Key phải trùng SEPAY_SECRET_KEY (cấu hình dashboard SePay)
function verifySePayIpn(req) {
  return req.headers['x-secret-key'] === process.env.SEPAY_SECRET_KEY;
}
```

### Input Validation

- Tất cả input validate bằng Zod schemas
- Sanitize HTML trong comment/description fields
- Prisma Client tự xử lý parameterized queries, chống SQL injection

### File Upload Security

- Validate MIME type server-side (không chỉ extension)
- Giới hạn file size trước khi upload
- Cloudinary auto-strips EXIF data

---

## Non-Functional Requirements

| Mã | Yêu cầu | Giải pháp | Metric |
|----|----------|-----------|--------|
| PF-01 | Tải < 3s (4G) | Next.js SSR, Cloudinary CDN, Redis cache | Lighthouse score |
| PF-02 | 100 booking đồng thời | Redis lock, Prisma Client connection pool | Load test k6 |
| PF-03 | Cập nhật < 5s | Socket.io + Redis adapter | Manual test |
| PF-04 | Xác nhận TT 1-2 phút | SePay IPN + BullMQ retry | Monitor IPN latency |
| SC-01 | HTTPS/TLS 1.2+ | Platform-level enforcement | SSL Labs test |
| SC-02 | RBAC | JWT + authorize middleware | Integration tests |
| SC-03 | Xác thực callback TT | X-Secret-Key (SePay IPN) | Unit test |
| RL-01 | 99.5% uptime | Auto-restart, health check `/api/health` | Uptime monitor |
| RL-02 | Backup ≥30 ngày | Platform auto-backup (Render/Railway) | Verify backup policy |
| RL-03 | Rollback TT lỗi | DB transaction, xử lý IPN idempotent | Integration test |
| UB-01 | Responsive ≥360px | Tailwind CSS breakpoints | Cross-device test |
| UB-02 | Wizard 3 bước đặt sân | Multi-step form + progress indicator | UX review |

## Health Check

```
GET /api/health
→ 200 { "status": "ok", "db": "ok", "redis": "ok", "uptime": 123456 }
```

## Logging

- Dùng `pino` (structured JSON logging)
- Log levels: error, warn, info, debug
- Request logging: method, path, status, duration
- Error logging: stack trace, request context
- Không log sensitive data (password, token, card number)
