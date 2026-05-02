# 3. User Module — Hồ sơ cá nhân

## Module này làm gì?

Cho phép người dùng (đã đăng nhập) quản lý thông tin cá nhân:
- Xem hồ sơ
- Sửa tên, số điện thoại, ngày sinh
- Đổi mật khẩu
- Upload ảnh đại diện (avatar)

## Kiến trúc Backend — Tại sao chia thành nhiều file?

```
modules/user/
├── user.routes.js        ← "Bảng chỉ dẫn" — URL nào gọi hàm nào
├── user.controller.js    ← "Lễ tân" — nhận yêu cầu, chuyển cho người xử lý
├── user.service.js       ← "Chuyên viên" — xử lý logic thực sự
└── user.validation.js    ← "Bảo vệ" — kiểm tra dữ liệu đầu vào
```

### Tại sao không viết hết vào 1 file?

Giống như tổ chức công ty:
- **1 người làm hết** = nhanh ban đầu, nhưng khi phức tạp thì rối, khó sửa, khó tìm lỗi
- **Chia vai trò** = mỗi người 1 việc, rõ ràng, dễ thay thế

Ví dụ khi có lỗi upload ảnh: bạn biết ngay mở `user.service.js` → tìm function `uploadAvatar`. Không phải lục 500 dòng code.

### Routes — "Bảng chỉ dẫn"

```javascript
GET    /api/v1/users/me           → getProfile      (xem hồ sơ)
PATCH  /api/v1/users/me           → updateProfile    (sửa hồ sơ)
PATCH  /api/v1/users/me/password  → changePassword   (đổi mật khẩu)
POST   /api/v1/users/me/avatar    → uploadAvatar     (tải ảnh lên)
```

**GET** = lấy dữ liệu (đọc)
**PATCH** = sửa một phần dữ liệu
**POST** = gửi dữ liệu mới lên

Tại sao dùng `/me` thay vì `/users/28d251d5-...`?
→ Backend tự lấy ID từ token đăng nhập. Người dùng không cần biết ID của mình, và không thể sửa hồ sơ người khác.

### Middleware — "Hàng rào bảo vệ"

Trước khi yêu cầu đến controller, phải qua nhiều lớp kiểm tra:

```
Request đến
    ↓
authenticate  → Kiểm tra token đăng nhập. Chưa đăng nhập? → 401 Unauthorized
    ↓
validate      → Kiểm tra dữ liệu. Tên quá ngắn? SĐT sai format? → 400 Validation Error
    ↓
controller    → Xử lý yêu cầu
```

Giống như vào khu resort: bảo vệ cổng (authenticate) → lễ tân check booking (validate) → vào phòng (controller).

## Xem hồ sơ (GET /users/me)

Đơn giản nhất:

```
1. Frontend gọi API với access token
2. Backend đọc token → lấy userId
3. Truy vấn database: "SELECT * FROM users WHERE id = ..."
4. Trả về: tên, email, SĐT, avatar, ngày sinh...
```

### Tại sao format dữ liệu trước khi trả về?

Database lưu: `fullName`, `avatarUrl`, `dateOfBirth` (kiểu camelCase)
API trả về: `full_name`, `avatar_url`, `date_of_birth` (kiểu snake_case)

Lý do: API convention (quy ước) dùng snake_case. Database dùng camelCase vì Prisma (công cụ truy vấn) yêu cầu. Function `formatProfile()` làm nhiệm vụ "dịch" giữa 2 format.

## Sửa hồ sơ (PATCH /users/me)

```
1. Frontend gửi: { "full_name": "Tên mới", "phone": "0901234567" }
2. Validation kiểm tra:
   - Tên: 2-100 ký tự ✓
   - SĐT: đúng format VN (0[3-9]XXXXXXXX) ✓
3. Chỉ cập nhật field được gửi (không gửi phone → không sửa phone)
4. Trả về dữ liệu mới
```

### Tại sao dùng Zod validation?

**Zod** = thư viện kiểm tra dữ liệu. Thay vì viết hàng chục if-else:

```javascript
// Không dùng Zod (dài, dễ thiếu)
if (!name) return error;
if (name.length < 2) return error;
if (name.length > 100) return error;
if (phone && !phone.match(/^0[3-9]\d{8,9}$/)) return error;

// Dùng Zod (gọn, rõ ràng, dùng chung frontend + backend)
const schema = z.object({
  full_name: z.string().min(2).max(100).optional(),
  phone: phoneSchema.optional(),
});
```

Bonus: **cùng 1 schema dùng cho cả frontend (validate form) và backend (validate API)**. Đặt trong `packages/shared/` để dùng chung.

## Đổi mật khẩu (PATCH /users/me/password)

```
1. Gửi: mật khẩu hiện tại + mật khẩu mới + xác nhận
2. Kiểm tra mật khẩu hiện tại đúng không → Sai → 400 WRONG_PASSWORD
3. Kiểm tra mật khẩu mới không trùng 3 mật khẩu gần nhất → Trùng → 400 PASSWORD_REUSED
4. Mã hóa mật khẩu mới → lưu database
5. Lưu vào bảng password_history
6. XÓA TẤT CẢ refresh token → buộc đăng nhập lại trên mọi thiết bị
```

### Tại sao buộc đăng nhập lại?

Khi đổi mật khẩu, có thể vì tài khoản đang bị ai đó sử dụng trái phép. Xóa hết token = "đá" tất cả ra, kể cả chính bạn. Bạn đăng nhập lại với mật khẩu mới, còn kẻ xâm nhập không biết mật khẩu mới → bị khóa ngoài.

### Password History — Tại sao extract ra file riêng?

Ban đầu code kiểm tra password history nằm trong auth module (quên mật khẩu cũng cần kiểm tra). Giờ user module cũng cần. Thay vì copy-paste (tạo 2 bản giống nhau), **extract ra 1 file chung** (`lib/password-history.js`) → cả 2 module import từ đó.

Nếu sau này thay đổi logic (ví dụ: kiểm tra 5 mật khẩu thay vì 3), chỉ sửa **1 chỗ**.

## Upload Avatar (POST /users/me/avatar)

```
1. Frontend tạo FormData (đóng gói file ảnh)
2. Multer middleware nhận file:
   - Kiểm tra loại file: chỉ JPG/PNG
   - Kiểm tra dung lượng: tối đa 2MB
   - Lưu tạm vào bộ nhớ (không lưu ổ cứng server)
3. Upload lên Cloudinary:
   - Tự động resize 200×200px
   - Crop vùng mặt (gravity: face)
   - Ghi đè ảnh cũ (cùng public_id)
4. Lưu URL mới vào database
5. Trả về URL cho frontend hiển thị
```

### Tại sao dùng Cloudinary thay vì lưu ảnh trên server?

| Lưu trên server | Cloudinary |
|-----------------|------------|
| Server phải lưu trữ hàng GB ảnh | Cloudinary chuyên lưu ảnh, dung lượng không giới hạn |
| Phải tự code resize, crop | Cloudinary tự động resize, crop, tối ưu |
| Nếu server hỏng → mất ảnh | Ảnh lưu trên cloud, backup tự động |
| Load ảnh chậm (1 server) | CDN toàn cầu, load nhanh mọi nơi |

### Tại sao dùng FormData thay vì JSON?

JSON chỉ gửi được text. File ảnh là dữ liệu nhị phân (binary). **FormData** = format đặc biệt cho phép gửi cả text lẫn file trong 1 request.

Frontend phải bỏ header `Content-Type: application/json` khi gửi FormData (trình duyệt tự set `multipart/form-data`). Đó là lý do phải sửa `api.ts`:

```typescript
// Nếu body là FormData → không set Content-Type (trình duyệt tự xử lý)
const isFormData = options.body instanceof FormData;
const headers = {
  ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
};
```

## Frontend — Trang /account

### State Management với Zustand

**State** = trạng thái hiện tại của giao diện. Ví dụ:
- `loading: true` → hiện spinner
- `profile: { name: "Nhung" }` → hiện tên
- `saving: false` → nút "Lưu" bình thường (không disabled)

**Zustand** = thư viện quản lý state. Giống như "bảng thông báo chung" — khi 1 nơi thay đổi state, tất cả nơi khác đang "theo dõi" sẽ tự cập nhật.

### Tại sao trang account gọi GET /users/me riêng?

Auth store đã có `user` (từ lúc đăng nhập), nhưng chỉ có: id, email, full_name, role, status.

Trang account cần thêm: phone, avatar_url, date_of_birth. Nên gọi API riêng để lấy đầy đủ.

### Preview ảnh trước khi upload

```
1. Chọn file → tạo URL tạm: URL.createObjectURL(file)
2. Hiển thị ảnh preview ngay lập tức (chưa upload)
3. Upload lên Cloudinary (hiện spinner)
4. Thành công → thay URL tạm bằng URL Cloudinary
5. Thất bại → xóa preview, hiện thông báo lỗi
```

Trải nghiệm tốt hơn: người dùng thấy ảnh ngay, không phải đợi upload xong mới thấy.
