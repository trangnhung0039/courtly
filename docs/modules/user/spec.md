# Module: User

## Tổng quan

Quản lý hồ sơ cá nhân: xem và cập nhật thông tin, avatar, đổi mật khẩu.

## Use Cases (BRD)

| ID | Tên | Actor |
|----|-----|-------|
| CB_03-3 | Quản lý hồ sơ cá nhân | Customer |

Áp dụng tương tự cho Owner (quản lý thông tin cá nhân).

## API Endpoints

### GET /api/v1/users/me

Lấy thông tin profile hiện tại.

**Auth:** Required (bất kỳ role)

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "email": "nguyenvana@gmail.com",
    "full_name": "Nguyễn Văn A",
    "phone": "0901234567",
    "avatar_url": "https://res.cloudinary.com/...",
    "role": "CUSTOMER",
    "status": "ACTIVE",
    "date_of_birth": "1995-03-15",
    "created_at": "2026-01-01T00:00:00Z"
  }
}
```

---

### PATCH /api/v1/users/me

Cập nhật profile.

**Auth:** Required

**Request:**
```json
{
  "full_name": "Nguyễn Văn B",
  "phone": "0987654321",
  "date_of_birth": "1995-03-15"
}
```

**Validation:**
- `full_name`: string, 2-100 ký tự (optional)
- `phone`: 10-11 số, định dạng SĐT VN (optional)
- `date_of_birth`: date, ISO format (optional)
- Email KHÔNG thể thay đổi

**Response 200:**
```json
{
  "data": {
    "id": "uuid",
    "full_name": "Nguyễn Văn B",
    "phone": "0987654321",
    "date_of_birth": "1995-03-15",
    "updated_at": "2026-03-26T10:00:00Z"
  }
}
```

---

### PATCH /api/v1/users/me/password

Đổi mật khẩu.

**Auth:** Required

**Request:**
```json
{
  "current_password": "OldPass123",
  "new_password": "NewPass456!",
  "confirm_password": "NewPass456!"
}
```

**Validation:**
- `current_password`: required
- `new_password`: ≥8 ký tự, có chữ và số
- `confirm_password`: khớp new_password

**Logic:**
1. Verify current_password đúng
2. Validate new_password theo rules
3. Kiểm tra không trùng 3 mật khẩu gần nhất
4. Hash + update
5. Xóa tất cả refresh token (force re-login)

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `WRONG_PASSWORD` | Mật khẩu hiện tại không đúng |
| 400 | `PASSWORD_REUSED` | Mật khẩu mới không được trùng 3 mật khẩu gần nhất |

---

### POST /api/v1/users/me/avatar

Upload avatar.

**Auth:** Required

**Request:** `multipart/form-data`
- `avatar`: file (JPG/PNG, max 2MB)

**Logic:**
1. Validate file type + size
2. Upload lên Cloudinary (folder: `courtly/avatars/{userId}`)
3. Cloudinary auto-resize 200x200, crop center
4. Cập nhật user.avatar_url
5. Xóa ảnh cũ trên Cloudinary nếu có

**Response 200:**
```json
{
  "data": {
    "avatar_url": "https://res.cloudinary.com/..."
  }
}
```

**Errors:**
| HTTP | Code | Message |
|------|------|---------|
| 400 | `INVALID_FILE` | Ảnh tối đa 2MB, định dạng JPG/PNG |
