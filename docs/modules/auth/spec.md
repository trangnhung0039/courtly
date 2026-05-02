# Module: Auth

## Tổng quan

Xử lý đăng ký, đăng nhập, quên mật khẩu cho cả Customer và Owner. Hỗ trợ email/password và Google OAuth.

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| CB_01 | Đăng nhập giao diện khách hàng | Customer |
| CB_01-1 | Quên mật khẩu | Customer |
| CB_02 | Đăng ký giao diện khách hàng | Customer |
| OB_01 | Đăng nhập giao diện chủ sân | Owner |
| OB_01-1 | Quên mật khẩu (chủ sân) | Owner |
| OB_02 | Đăng ký tài khoản chủ sân | Owner |

## Database Tables

Sử dụng bảng `users` (xem [database-schema.md](../../architecture/database-schema.md)).

## API Endpoints

### POST /api/v1/auth/register

Đăng ký tài khoản mới (Customer hoặc Owner).

**Request:**
```json
{
  "full_name": "Nguyễn Văn A",
  "email": "nguyenvana@gmail.com",
  "phone": "0901234567",
  "password": "MyPass123!",
  "confirm_password": "MyPass123!",
  "role": "CUSTOMER",
  "agree_terms": true
}
```

**Validation (Zod):**
- `full_name`: string, 2-100 ký tự, không rỗng
- `email`: email format, chưa tồn tại trong DB
- `phone`: 10-11 số, định dạng SĐT VN (`/^0[3-9]\d{8,9}$/`)
- `password`:
  - Customer: ≥8 ký tự, có ít nhất 1 chữ và 1 số
  - Owner: ≥8 ký tự, có 1 chữ hoa, 1 chữ thường, 1 số, 1 ký tự đặc biệt
- `confirm_password`: khớp với password
- `role`: enum `CUSTOMER` | `OWNER`
- `agree_terms`: phải là `true`

**Logic:**
1. Check email chưa tồn tại → 409 `DUPLICATE` nếu có
2. Hash password (bcrypt, salt rounds 12)
3. Tạo user với status = `ACTIVE` (Customer) hoặc `PENDING_VERIFICATION` (Owner)
4. Tạo customer_tiers hoặc owner_tiers record tương ứng
5. Sinh OTP 6 số → lưu Redis `otp:{email}` TTL 5 phút
6. Gửi OTP qua Resend email
7. Trả 201

**Response 201:**
```json
{
  "data": {
    "message": "Vui lòng kiểm tra email để nhập mã OTP xác thực"
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 409 | `DUPLICATE` | Email này đã được sử dụng. Vui lòng đăng nhập hoặc dùng email khác |
| 400 | `VALIDATION_ERROR` | Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ và số |
| 400 | `VALIDATION_ERROR` | Mật khẩu xác nhận không khớp |
| 400 | `VALIDATION_ERROR` | Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách bảo mật |

---

### POST /api/v1/auth/verify-email

Xác thực OTP sau đăng ký.

**Request:**
```json
{
  "email": "nguyenvana@gmail.com",
  "otp": "123456"
}
```

**Logic:**
1. Lấy OTP từ Redis `otp:{email}`
2. Không tồn tại → 400 `OTP đã hết hạn`
3. Check `otp_attempts:{email}` < 3 → increment
4. So sánh OTP → sai → trả lỗi kèm số lần thử còn lại
5. Đúng → xóa OTP + attempts từ Redis
6. Nếu role = CUSTOMER: status giữ ACTIVE
7. Nếu role = OWNER: status giữ PENDING_VERIFICATION (chờ wizard OB_03)
8. Sinh access + refresh token

**Response 200:**
```json
{
  "data": {
    "access_token": "eyJ...",
    "refresh_token": "...",
    "user": {
      "id": "uuid",
      "email": "...",
      "full_name": "...",
      "role": "CUSTOMER",
      "status": "ACTIVE"
    }
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `OTP_EXPIRED` | Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại |
| 400 | `OTP_INVALID` | Mã OTP không đúng. Bạn còn X lần thử |
| 429 | `OTP_LOCKED` | Đã nhập sai 3 lần. Vui lòng yêu cầu OTP mới sau 60 giây |

---

### POST /api/v1/auth/resend-otp

Gửi lại OTP.

**Request:**
```json
{
  "email": "nguyenvana@gmail.com"
}
```

**Logic:**
1. Kiểm tra email tồn tại
2. Xóa OTP cũ, sinh OTP mới → Redis TTL 5 phút
3. Reset otp_attempts
4. Gửi email

**Response 200:**
```json
{
  "data": { "message": "OTP mới đã được gửi đến email" }
}
```

---

### POST /api/v1/auth/login

Đăng nhập bằng email/password. Dùng cho cả 3 role (Customer, Owner, Admin). Admin accounts được tạo qua seed script (xem admin/spec.md).

**Request:**
```json
{
  "email": "nguyenvana@gmail.com",
  "password": "MyPass123!"
}
```

**Logic:**
1. Check `login_lockout:{email}` → nếu có và count ≥ 5 → 403 khóa 1 tuần
2. Check `login_attempts:{email}` → nếu ≥ 5 → 403 khóa 15 phút, increment lockout
3. Tìm user theo email → không tồn tại → 401 (không tiết lộ field nào sai)
4. Check user.status ≠ LOCKED → 403 `ACCOUNT_LOCKED`
5. Check owner status: nếu PENDING_VERIFICATION → cho đăng nhập (để hoàn tất xác minh)
6. So sánh password → sai → increment attempts → 401
7. Đúng → xóa attempts, sinh access + refresh token
8. Lưu refresh token vào Redis

**Response 200:**
```json
{
  "data": {
    "access_token": "eyJ...",
    "refresh_token": "...",
    "user": {
      "id": "uuid",
      "email": "...",
      "full_name": "...",
      "role": "CUSTOMER",
      "status": "ACTIVE"
    }
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 401 | `UNAUTHORIZED` | Mật khẩu/Tài khoản không hợp lệ |
| 403 | `ACCOUNT_LOCKED_15M` | Tài khoản của bạn bị khóa 15 phút. Vui lòng truy cập lại sau 15 phút |
| 403 | `ACCOUNT_LOCKED_WEEK` | Tài khoản của bạn bị khóa 1 tuần. Vui lòng truy cập lại sau 1 tuần |
| 403 | `ACCOUNT_LOCKED` | Tài khoản đã bị khóa bởi quản trị viên |
| 403 | `PENDING_APPROVAL` | Tài khoản đang chờ xét duyệt. Vui lòng chờ thông báo qua email (chỉ khi owner đã gửi OB_03 và admin chưa duyệt Lớp 1 — PENDING_VERIFICATION cho phép login để hoàn tất wizard) |

---

### POST /api/v1/auth/oauth/google

Đăng nhập/đăng ký qua Google OAuth.

**Request:**
```json
{
  "id_token": "google-id-token-from-nextauth",
  "role": "CUSTOMER"
}
```

**Logic:**
1. Verify Google ID token → lấy email, name, google_id
2. Tìm user theo (oauth_provider=google, oauth_id)
3. Nếu tồn tại → đăng nhập (check status)
4. Nếu chưa → tạo user mới:
   - email từ Google
   - full_name từ Google
   - password_hash = NULL
   - oauth_provider = 'google', oauth_id = google_id
   - status = ACTIVE (Customer) hoặc PENDING_VERIFICATION (Owner)
   - Tạo tier record tương ứng
5. Sinh access + refresh token

**Response 200:** (giống login)

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `OAUTH_FAILED` | Đăng nhập bằng OAuth thất bại. Vui lòng thử lại |
| 409 | `DUPLICATE` | Email này đã đăng ký bằng phương thức khác |

---

### POST /api/v1/auth/forgot-password

Gửi OTP để đặt lại mật khẩu.

**Request:**
```json
{
  "email": "nguyenvana@gmail.com"
}
```

**Logic:**
1. Tìm user theo email → không tồn tại → 404
2. Sinh OTP 6 số → Redis `otp:{email}` TTL 5 phút
3. Gửi email OTP qua Resend

**Response 200:**
```json
{
  "data": { "message": "Mã OTP đã được gửi đến email" }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 404 | `NOT_FOUND` | Email này chưa được đăng ký trong hệ thống |

---

### POST /api/v1/auth/reset-password

Đặt mật khẩu mới sau khi xác thực OTP.

**Request:**
```json
{
  "email": "nguyenvana@gmail.com",
  "otp": "123456",
  "new_password": "NewPass456!",
  "confirm_password": "NewPass456!"
}
```

**Logic:**
1. Verify OTP (giống verify-email flow)
2. Kiểm tra mật khẩu mới không trùng 3 mật khẩu gần nhất
3. Hash mật khẩu mới → cập nhật DB
4. Xóa tất cả refresh token của user (force logout everywhere)
5. Xóa OTP từ Redis

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `PASSWORD_REUSED` | Mật khẩu mới không được trùng 3 mật khẩu gần nhất |
| 400 | `VALIDATION_ERROR` | Mật khẩu phải có ít nhất 8 ký tự, bao gồm chữ và số |

---

### POST /api/v1/auth/refresh

Refresh access token.

**Request:**
```json
{
  "refresh_token": "..."
}
```

**Logic:**
1. Verify refresh token tồn tại trong Redis
2. Sinh access token mới
3. Rotation: sinh refresh token mới, xóa cũ, lưu mới
4. Nếu refresh token hết hạn (7 ngày) → 401

**Response 200:**
```json
{
  "data": {
    "access_token": "eyJ...",
    "refresh_token": "new-refresh-token"
  }
}
```

---

### POST /api/v1/auth/logout

**Headers:** Authorization: Bearer {token}

**Logic:**
1. Xóa refresh token từ Redis
2. Access token sẽ tự hết hạn (15 phút)

**Response:** 204 No Content

---

## JWT Token Structure

### Access Token Payload

```json
{
  "sub": "user-uuid",
  "email": "user@email.com",
  "role": "CUSTOMER",
  "iat": 1234567890,
  "exp": 1234568790
}
```

### Refresh Token

Stored in Redis: `refresh_token:{userId}:{tokenId}` → token hash, TTL 7 ngày.

## Email Templates (Resend)

| Template | Trigger | Nội dung |
|----------|---------|----------|
| `otp-verification` | Register, forgot password | "Mã xác thực của bạn: {OTP}. Mã có hiệu lực 5 phút." |
| `welcome-customer` | Sau verify email (customer) | Chào mừng + hướng dẫn sử dụng |
| `welcome-owner` | Sau verify email (owner) | Hướng dẫn hoàn tất xác minh (OB_03) |

## Frontend Integration (NextAuth.js)

NextAuth.js xử lý Google OAuth flow ở frontend:

1. User click "Đăng nhập với Google"
2. NextAuth redirect đến Google consent
3. Google callback → NextAuth nhận id_token
4. Frontend gửi id_token đến `/api/v1/auth/oauth/google`
5. Backend verify + sinh JWT → trả về
6. Frontend lưu access_token trong memory, refresh_token trong httpOnly cookie
