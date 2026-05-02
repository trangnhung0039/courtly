# 1. Tổng quan dự án Courtly

## Courtly là gì?

Courtly là một **nền tảng đặt sân cầu lông trực tuyến**. Giống như bạn đặt phòng khách sạn trên Booking.com, nhưng ở đây là đặt sân cầu lông.

Có 3 loại người dùng:
- **Customer** (Khách hàng) — tìm sân, đặt sân, thanh toán, đánh giá
- **Owner** (Chủ sân) — đăng ký sân, quản lý lịch đặt, xem doanh thu
- **Admin** (Quản trị viên) — duyệt sân mới, quản lý người dùng, xem thống kê

## Cấu trúc dự án

```
Courtly/
├── apps/
│   ├── web/       ← Trang web cho khách hàng (Customer)
│   ├── owner/     ← Trang web cho chủ sân (Owner)
│   ├── admin/     ← Trang web cho quản trị viên (Admin)
│   └── api/       ← "Bộ não" xử lý logic phía sau
├── packages/
│   ├── shared/    ← Code dùng chung (quy tắc validate, hằng số)
│   └── ui/        ← Giao diện dùng chung (nút bấm, input...)
└── docs/          ← Tài liệu
```

### Tại sao chia thành nhiều thư mục như vậy?

Hãy tưởng tượng bạn mở một cửa hàng:
- **apps/web** = cửa hàng dành cho khách mua hàng
- **apps/owner** = bảng điều khiển dành cho chủ cửa hàng
- **apps/admin** = phòng quản lý tổng
- **apps/api** = kho hàng + kế toán phía sau (khách không thấy, nhưng mọi thứ xử lý ở đây)

Tách riêng để:
1. Khách hàng không thấy giao diện quản trị
2. Mỗi phần có thể phát triển độc lập
3. Nếu 1 phần lỗi, các phần khác vẫn hoạt động

## Frontend vs Backend — khác nhau thế nào?

### Frontend (Giao diện — apps/web, apps/owner, apps/admin)
- Là phần **người dùng nhìn thấy và tương tác**: nút bấm, form nhập liệu, hình ảnh
- Chạy trên **trình duyệt** của người dùng (Chrome, Safari...)
- Dùng **Next.js** (framework JavaScript cho web) + **React** (thư viện làm giao diện)
- Giống như "mặt tiền cửa hàng"

### Backend (Phía sau — apps/api)
- Là phần **xử lý logic**: kiểm tra mật khẩu, lưu dữ liệu, tính tiền
- Chạy trên **máy chủ** (server) — người dùng không thấy
- Dùng **Express.js** (framework JavaScript cho server)
- Giống như "nhà kho + phòng kế toán"

### Giao tiếp giữa Frontend và Backend

Khi bạn bấm nút "Đăng nhập":
1. **Frontend** thu thập email + mật khẩu → đóng gói thành "gói tin" (request)
2. Gói tin gửi qua **internet** đến Backend
3. **Backend** mở gói tin → kiểm tra email có tồn tại không → so sánh mật khẩu → trả kết quả
4. **Frontend** nhận kết quả → hiển thị "Đăng nhập thành công" hoặc "Sai mật khẩu"

Giao tiếp này gọi là **API** (Application Programming Interface) — giống như thực đơn trong nhà hàng: bạn (frontend) gọi món (request), bếp (backend) nấu và mang ra (response).

## Database — Nơi lưu dữ liệu

Dùng **PostgreSQL** — một "kho dữ liệu" lưu trữ tất cả thông tin:
- Thông tin người dùng (email, tên, mật khẩu đã mã hóa)
- Thông tin sân (tên, địa chỉ, giá, ảnh)
- Lịch sử đặt sân, thanh toán, đánh giá...

Tưởng tượng database như một **bảng tính Excel khổng lồ**, mỗi bảng (table) là một sheet:
- Sheet "users" = danh sách tất cả người dùng
- Sheet "branches" = danh sách tất cả cơ sở sân
- Sheet "bookings" = danh sách tất cả lượt đặt sân

### Redis — Bộ nhớ tạm siêu nhanh

Ngoài PostgreSQL, còn dùng **Redis** — một bộ nhớ tạm (cache) rất nhanh:
- Lưu mã OTP (hết hạn sau 5 phút)
- Lưu phiên đăng nhập (token)
- Cache thông tin sân (để không phải đọc database mỗi lần)

Giống như bạn ghi chú nhanh lên giấy nhớ (Redis) thay vì mở sổ sách ra tra (PostgreSQL).

## Tóm tắt công nghệ

| Thứ | Dùng gì | Vai trò |
|-----|---------|---------|
| Giao diện | Next.js + React | Trang web người dùng thấy |
| Phía sau | Express.js | Xử lý logic, kiểm tra dữ liệu |
| Database | PostgreSQL | Lưu dữ liệu lâu dài |
| Cache | Redis | Lưu tạm, xử lý nhanh |
| Thanh toán | PayOS | Thanh toán QR, ví điện tử |
| Ảnh | Cloudinary | Lưu trữ + xử lý ảnh |
| Email | Resend | Gửi email xác thực, thông báo |
