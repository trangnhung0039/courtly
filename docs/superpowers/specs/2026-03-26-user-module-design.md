# User Module — Implementation Design

## Overview

Module quan ly ho so ca nhan: xem/cap nhat profile, doi mat khau, upload avatar. Ap dung cho ca Customer va Owner.

## Decisions

| Hang muc | Quyet dinh | Ly do |
|----------|-----------|-------|
| Password history | Extract ra `src/lib/password-history.js` | Auth + User deu can, tranh cross-module import |
| Upload middleware | `src/middleware/upload.js` dung multer | Reusable cho branch images sau |
| Shared validation | `packages/shared/src/validation/user.js` | Frontend form + backend validate cung schema |
| Frontend route | `/account` trong `(main)` layout group | Protected route, co nav/footer |
| Approach | Backend first → frontend | Giong auth module |

## Backend

### Files

```
apps/api/src/
├── lib/password-history.js         ← Extract tu auth.service.js
├── middleware/upload.js             ← Multer config (avatar 2MB, images 5MB)
└── modules/user/
    ├── user.routes.js               ← 4 routes
    ├── user.controller.js           ← Req/res handling
    ├── user.service.js              ← Business logic
    └── user.validation.js           ← Zod schemas (import tu shared)
```

### Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/api/v1/users/me` | Any role | Lay profile |
| PATCH | `/api/v1/users/me` | Any role | Cap nhat profile |
| PATCH | `/api/v1/users/me/password` | Any role | Doi mat khau |
| POST | `/api/v1/users/me/avatar` | Any role | Upload avatar |

### Change password flow

1. Verify current_password (bcrypt compare vs user.passwordHash)
2. Validate new_password (shared schema)
3. checkPasswordHistory — khong trung 3 mat khau gan nhat
4. Hash new password, update user
5. savePasswordHistory
6. Xoa tat ca refresh tokens (`refresh_token:{userId}:*`) — force re-login
7. Tra 200

### Avatar upload flow

1. Multer nhan file (max 2MB, JPG/PNG)
2. Upload len Cloudinary folder `courtly/avatars/{userId}`, auto-resize 200x200
3. Xoa anh cu tren Cloudinary neu co (extract public_id tu URL)
4. Update user.avatar_url
5. Tra 200 voi URL moi

## Shared Validation

```javascript
// packages/shared/src/validation/user.js
updateProfileSchema = z.object({
  full_name: z.string().min(2).max(100).optional(),
  phone: phoneSchema.optional(),
  date_of_birth: z.string().date().optional(),
})

changePasswordSchema = z.object({
  current_password: z.string().min(1),
  new_password: passwordSchema,
  confirm_password: z.string().min(1),
}).refine(d => d.new_password === d.confirm_password, {
  message: 'Mat khau xac nhan khong khop',
  path: ['confirm_password'],
})
```

## Frontend

### Route: `/account`

Protected route. Redirect ve `/login` neu chua auth.

### Layout

3 sections doc, max-width 600px, centered:

1. **Avatar section** — Circle avatar 96px, click de chon file, preview truoc khi upload. Nut "Luu" rieng.
2. **Profile form** — full_name, phone, date_of_birth (date picker). Nut "Luu thay doi".
3. **Doi mat khau** — 3 password inputs. Nut "Doi mat khau" rieng.

### API integration

- `api()` wrapper can fix: skip Content-Type khi body la FormData
- GET /users/me khi mount → fill form
- PATCH success → update auth store user data
- Password change success → redirect ve /login (da bi force logout)

### Design tokens

- Input: h=48px, rounded=12px, focus ring 3-layer
- Button Primary: h=48px Medium size
- Avatar: rounded-full, border grey-100, shadow-sm
- Section spacing: gap-32px
- Card container: bg-white, rounded-16px, p-24px, shadow-md
