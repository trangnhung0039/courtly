# 2. Auth Module — Đăng ký & Đăng nhập

## Auth là gì?

**Auth** = Authentication (Xác thực) — quá trình xác nhận "bạn là ai". Giống như bảo vệ kiểm tra thẻ nhân viên trước khi cho vào tòa nhà.

## Đăng ký (Register)

### Người dùng thấy gì?
Form nhập: họ tên, email, số điện thoại, mật khẩu, xác nhận mật khẩu.

### Phía sau xảy ra gì?

```
Bước 1: Người dùng bấm "Đăng ký"
    ↓
Bước 2: Frontend gửi thông tin đến Backend
    ↓
Bước 3: Backend kiểm tra:
    - Email đã tồn tại chưa? → Nếu rồi → báo lỗi "Email đã được sử dụng"
    - Mật khẩu đủ mạnh chưa? → Ít nhất 8 ký tự, có chữ và số
    ↓
Bước 4: MÃ HÓA mật khẩu (hash) → lưu vào database
    ↓
Bước 5: Gửi email chứa mã OTP (6 số) → người dùng nhập mã để xác thực email
    ↓
Bước 6: Nhập OTP đúng → tài khoản được kích hoạt
```

### Tại sao phải mã hóa mật khẩu?

**Không bao giờ lưu mật khẩu gốc.** Nếu hacker đột nhập database, họ chỉ thấy chuỗi vô nghĩa:

```
Mật khẩu gốc:  "MyPass123"
Sau mã hóa:    "$2b$12$LJ3m4ys8Kx9Z..."  ← không thể đảo ngược
```

Dùng **bcrypt** — thuật toán mã hóa một chiều. Khi đăng nhập, hệ thống mã hóa mật khẩu nhập vào rồi SO SÁNH với chuỗi đã lưu, chứ không giải mã.

### Tại sao cần OTP?

**OTP** (One-Time Password) = mật khẩu dùng 1 lần, gửi qua email.

Mục đích: xác nhận email thật sự thuộc về người đăng ký (không phải ai đó dùng email người khác).

- Mã OTP hết hạn sau **5 phút** (lưu trong Redis)
- Nhập sai 3 lần → khóa 60 giây → phải yêu cầu mã mới
- Tại sao giới hạn? Chống bot thử hàng ngàn mã liên tục

## Đăng nhập (Login)

### Luồng hoạt động

```
Bước 1: Nhập email + mật khẩu → bấm "Đăng nhập"
    ↓
Bước 2: Backend kiểm tra:
    - Email có tồn tại? → Không → "Mật khẩu/Tài khoản không hợp lệ"
    - Tài khoản bị khóa? → Có → "Tài khoản đã bị khóa"
    - Email đã xác thực? → Chưa → "Vui lòng xác thực email"
    - Mật khẩu đúng? → Sai → đếm số lần sai
    ↓
Bước 3: Mọi thứ OK → tạo TOKEN (thẻ ra vào) → gửi về cho Frontend
```

### Token là gì?

Sau khi đăng nhập thành công, Backend tạo **2 token** (giống 2 loại thẻ):

**Access Token** (thẻ ra vào chính):
- Hết hạn sau **15 phút**
- Frontend lưu trong bộ nhớ (RAM)
- Mỗi lần gọi API, gửi kèm token này để Backend biết "người này đã đăng nhập"
- Tại sao hết hạn nhanh? Nếu bị đánh cắp, hacker chỉ dùng được 15 phút

**Refresh Token** (thẻ gia hạn):
- Hết hạn sau **7 ngày**
- Lưu trong **cookie httpOnly** (Frontend không đọc được — chống hacker)
- Khi access token hết hạn, tự động dùng refresh token để lấy access token mới
- Giống như: thẻ ra vào hết hạn → dùng thẻ nhân viên để làm thẻ mới

### Tại sao dùng 2 token thay vì 1?

| Chỉ 1 token dài hạn | 2 token |
|----------------------|---------|
| Nếu bị đánh cắp → hacker dùng suốt 7 ngày | Access token bị đánh cắp → chỉ 15 phút |
| Không thể thu hồi | Refresh token ở cookie httpOnly → rất khó đánh cắp |

### Chống brute force (dò mật khẩu)

Hacker có thể thử hàng ngàn mật khẩu liên tục. Hệ thống chặn:

```
Sai 5 lần liên tiếp → khóa 15 phút
Bị khóa 15 phút 5 lần → khóa 1 tuần
```

Đếm số lần sai bằng Redis (nhanh, tự hết hạn).

## Cookie là gì?

**Cookie** = một mẩu dữ liệu nhỏ mà server gửi cho trình duyệt. Trình duyệt tự động lưu và gửi lại mỗi lần truy cập.

Giống như: nhà hàng đóng dấu lên tay bạn. Lần sau vào, bảo vệ thấy dấu → cho vào luôn, không cần kiểm tra lại.

**httpOnly cookie** = cookie mà JavaScript không đọc được. Chỉ trình duyệt tự gửi. An toàn hơn vì hacker không thể dùng script để đánh cắp.

## Tại sao Next.js Middleware quan trọng?

```
Người dùng truy cập /account
    ↓
Next.js Middleware kiểm tra: có cookie refresh_token không?
    ↓
Có → cho vào trang
Không → redirect về /login
```

Middleware chạy **trước khi trang được tải**. Nhanh hơn và an toàn hơn so với kiểm tra ở client (vì client có thể bị chỉnh sửa).

## Quên mật khẩu

```
Bước 1: Nhập email → bấm "Quên mật khẩu"
Bước 2: Backend gửi OTP qua email
Bước 3: Nhập OTP → xác thực thành công
Bước 4: Nhập mật khẩu mới
Bước 5: Backend kiểm tra không trùng 3 mật khẩu gần nhất
Bước 6: Mã hóa + lưu → xóa tất cả phiên đăng nhập cũ
```

### Tại sao kiểm tra 3 mật khẩu gần nhất?

Nếu tài khoản bị hack và đổi mật khẩu, hacker có thể đổi lại mật khẩu cũ. Bằng cách lưu lịch sử, buộc phải tạo mật khẩu hoàn toàn mới.
