# Auth Module — Implementation Design

## Overview

Module xac thuc cho Courtly: dang ky, dang nhap, quen mat khau, Google OAuth, JWT token management. Phuc vu 3 frontend apps (web, owner, admin) voi 1 backend API.

## Decisions

| Hang muc | Quyet dinh | Ly do |
|----------|-----------|-------|
| Shared UI | Components trong `packages/ui`, moi app compose page rieng | Web + owner co flow giong nhau nhung can customize branding/copy. Admin chi co login |
| Google OAuth | `@react-oauth/google` + backend verify `google-auth-library` | Nhe hon NextAuth.js, khong conflict voi JWT flow backend. **Override source spec** (spec ghi NextAuth.js) vi NextAuth them layer session khong can thiet |
| Refresh token | httpOnly cookie do backend set | Chong XSS, frontend khong thay token. **Override source spec** response format: `refresh_token` KHONG tra trong JSON body, chi set qua cookie. Response body chi co `access_token` + `user` |
| Email templates | React Email trong `packages/email/` (new workspace package) | User chon, JSX-based, preview duoc |
| Password history | Check ca reset password + change password | Da co password_history table, logic giong nhau, nhat quan |
| Approach | Backend first → frontend sau | Backend on dinh truoc khi frontend integrate |
| Email verification | Them `email_verified` boolean vao bang `users` | Can phan biet Customer da verify email vs chua. Login check field nay |

## Database Changes

### Them column `email_verified` vao bang `users`

```prisma
email_verified Boolean @default(false)
```

- Register: `email_verified = false`
- Verify-email: set `email_verified = true`
- Google OAuth: set `email_verified = true` (Google da verify)
- Login: check `email_verified = true` (tra 403 neu chua verify, kem message huong dan check email)

## Backend

### File Structure

```
apps/api/src/modules/auth/
├── auth.routes.js          ← 9 routes + middleware chain
├── auth.controller.js      ← Parse request, goi service, format response
├── auth.service.js         ← Business logic
└── auth.constants.js       ← OTP TTL, lockout thresholds, token config
```

### Dependencies

```
apps/api:      jsonwebtoken google-auth-library cookie-parser (pnpm add truoc khi code)
packages/email: @react-email/components react (peer)
```

`cookie-parser` phai duoc:
1. `pnpm --filter @courtly/api add cookie-parser` (chua co trong package.json)
2. Mount trong middleware pipeline (`app.js`) TRUOC auth routes: `app.use(cookieParser())`

### Route Definitions

```
POST /auth/register         → authLimiter → validate({ body: registerSchema }) → register
POST /auth/verify-email     → authLimiter → validate({ body: verifyOtpSchema }) → verifyEmail
POST /auth/resend-otp       → authLimiter → validate({ body: resendOtpSchema }) → resendOtp
POST /auth/login            → authLimiter → validate({ body: loginSchema }) → login
POST /auth/oauth/google     → authLimiter → validate({ body: googleOAuthSchema }) → googleOAuth
POST /auth/forgot-password  → authLimiter → validate({ body: forgotPasswordSchema }) → forgotPassword
POST /auth/reset-password   → authLimiter → validate({ body: resetPasswordSchema }) → resetPassword
POST /auth/refresh          → refresh
POST /auth/logout           → authenticate → logout
```

All auth routes are public (no `authenticate` middleware) except `/logout`.

### Cookie Config

```js
{
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000  // 7 days
}
```

- Login, verify-email, google-oauth, refresh: set cookie
- Logout: clear cookie (idempotent — khong loi neu cookie khong ton tai)
- Refresh endpoint reads from `req.cookies.refresh_token`

### Response Format (override source spec)

Login/verify-email/google-oauth tra ve:

```json
{
  "data": {
    "access_token": "eyJ...",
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

`refresh_token` KHONG co trong response body — chi set qua `Set-Cookie` header.

### OTP Management (Redis)

```
Key: otp:{email}           → 6-digit code, TTL 5 min
Key: otp_attempts:{email}  → counter, TTL 5 min
Key: otp_cooldown:{email}  → flag, TTL 60s
```

- Generate: `crypto.randomInt(100000, 999999)`
- **Verify flow**: check cooldown (429 neu co) → check OTP exists (400 OTP_EXPIRED neu khong) → increment attempts → check attempts <= 3 (set cooldown + 429 OTP_LOCKED neu vuot) → compare (400 OTP_INVALID neu sai)
- **Resend flow**: check cooldown (429 neu co) → check email exists trong DB (400 neu khong) → delete old OTP + attempts → generate new → send email
- **Cooldown**: chi block verify attempts. Resend cung bi block boi cooldown. Sau cooldown het, user phai resend OTP moi (OTP cu da het han hoac bi xoa)
- **Scope**: resend-otp dung cho CA HAI flow (post-registration va forgot-password). Ca hai deu dung cung OTP key `otp:{email}`

### JWT Tokens

```
Access token:  { sub, email, role, session_id } signed with JWT_ACCESS_SECRET, exp 15m
Refresh token: random UUID stored in Redis
```

**Redis key**: `refresh_token:{userId}:{tokenId}` → JSON `{ token_hash, session_id, created_at }`, TTL 7 days

**24-hour session limit** (BRD requirement):
- Khi login/verify-email/google-oauth: sinh `session_id` (UUID), luu `created_at = Date.now()` vao Redis cung voi refresh token
- Khi refresh: check `Date.now() - created_at > 24h` → neu qua → 401, xoa refresh token, clear cookie. User phai login lai
- `session_id` duoc embed trong access token de audit

**Rotation**: moi lan refresh sinh token moi, xoa cu, giu nguyen `session_id` va `created_at`

**Logout**: xoa refresh token + clear cookie. Idempotent — neu refresh token khong ton tai trong Redis, van tra 204.

**Reset password**: xoa TAT CA refresh tokens cua user via scan `refresh_token:{userId}:*`. Frontend nhan 401 khi refresh → redirect ve login.

### Login Logic

```
1. Check login_lockout:{email} >= 5 → 403 ACCOUNT_LOCKED_WEEK
2. Check login_attempts:{email} >= 5 → 403 ACCOUNT_LOCKED_15M, increment lockout
3. Tim user theo email → khong co → 401 UNAUTHORIZED (generic message)
4. Check user.status:
   - LOCKED → 403 ACCOUNT_LOCKED
   - PENDING_VERIFICATION → cho login (de hoan tat OB_03 wizard)
5. Check email_verified = true (Customer) → false → 403 EMAIL_NOT_VERIFIED
   (Owner khong can check email_verified vi ho co flow rieng)
6. Check password_hash != NULL → neu NULL → 400 OAUTH_ACCOUNT ("Tai khoan dang ky bang Google")
7. Compare password → sai → increment attempts → 401 UNAUTHORIZED
8. Dung → xoa attempts, sinh tokens, set cookie
```

**Note**: `PENDING_APPROVAL` status khong ton tai trong DB schema hien tai (UserStatus chi co ACTIVE, LOCKED, PENDING_VERIFICATION). Owner status flow: `PENDING_VERIFICATION` (dang ky) → `ACTIVE` (admin duyet Layer 1). Neu owner da gui OB_03 nhung admin chua duyet, status van la `PENDING_VERIFICATION` va ho duoc phep login. **Source spec va api-conventions.md liet ke error code `PENDING_APPROVAL` nhung khong ap dung — can update source docs de xoa error code nay.**

### Login Lockout (Redis)

```
Key: login_attempts:{email}  → counter, TTL 15 min
Key: login_lockout:{email}   → counter, TTL 1 week
```

- Wrong password → increment attempts
- attempts >= 5 → lock 15 min, increment lockout
- lockout >= 5 → lock 1 week

### Password History

- Register: save initial hash to `password_history`
- Reset password + Change password: compare new hash vs ALL existing records (up to 3) → reject if any match
- After successful change → insert new record. If records > 3 for this user, delete oldest
- **Registration + tier creation wrapped in a Prisma transaction** to prevent inconsistent state

### Reset Password — Role-Based Validation

`resetPasswordSchema` validates generic password rules (>=8, letter + digit). Owner-specific rules (uppercase + lowercase + special char) are checked SERVER-SIDE in `auth.service.js`:

1. Validate request body with `resetPasswordSchema` (middleware)
2. Lookup user by email → get role
3. If role = OWNER → validate `new_password` against `ownerPasswordSchema` manually
4. If fails → 400 VALIDATION_ERROR with owner-specific message

### Google OAuth

- Backend verifies id_token using `google-auth-library`
- **Check `email_verified` from Google token payload** → reject if false (400 OAUTH_FAILED)
- Lookup user by `(oauth_provider='google', oauth_id)`
- Exists → login (check status). PENDING_VERIFICATION owners get tokens (to resume OB_03)
- New → create user (password_hash = NULL, email_verified = true)
- Email already exists with different method → 409 DUPLICATE
- Tao customer_tiers hoac owner_tiers record tuong ung (trong transaction)

### Edge Cases

- **OAuth account login via email/password**: password_hash = NULL → 400 voi message "Tai khoan nay dang ky bang Google. Vui long dang nhap bang Google."
- **Refresh fail after password reset**: tra 401 UNAUTHORIZED, frontend redirect ve login
- **Logout without refresh token cookie**: van tra 204 (idempotent)
- **Concurrent OTP requests**: Redis SET la atomic, request sau ghi de OTP cu. User se dung OTP moi nhat — acceptable behavior
- **forgot-password 404 leaks email existence**: Accepted trade-off tu source spec. Dong bo voi UX — user can biet email co dung khong de khong bi confuse

## Email Templates

### Package Structure

```
packages/email/
├── package.json            ← @courtly/email, workspace package
├── src/
│   ├── templates/
│   │   ├── otp-verification.jsx
│   │   ├── welcome-customer.jsx
│   │   └── welcome-owner.jsx
│   └── index.js            ← export render functions
```

Package can duoc register trong root `pnpm-workspace.yaml`.

### Templates

| Template | Subject | Content |
|----------|---------|---------|
| `otp-verification` | Ma xac thuc Courtly | Logo + OTP code (bold) + "Ma co hieu luc 5 phut" + footer |
| `welcome-customer` | Chao mung den Courtly! | Logo + greeting + huong dan tim san + CTA "Kham pha ngay" |
| `welcome-owner` | Chao mung chu san! | Logo + greeting + huong dan xac minh (OB_03) + CTA "Bat dau xac minh" |

### Styling

Inline styles, primary `#4988C4`, dark `#0F2854`, font fallback `Arial, sans-serif`.

### Usage from Backend

```js
import { renderOtpEmail } from '@courtly/email';
const html = await renderOtpEmail({ otp, name });
await resend.emails.send({ from, to, subject, html });
```

## Shared Validation (packages/shared)

### Existing (keep as-is)

- `registerSchema`, `loginSchema`, `forgotPasswordSchema`, `verifyOtpSchema`, `resetPasswordSchema`

### New Additions

**Owner password schema** — stricter than customer:

```
ownerPasswordSchema → >=8 chars, uppercase + lowercase + digit + special char
```

Owner password validation strategy:
- **Register**: add `superRefine` to `registerSchema` in `packages/shared/src/validation/auth.js` — check role field, if OWNER validate password against `ownerPasswordSchema`. Frontend se hien thi inline error cho owner-specific rules. Day la thay doi shared package — ca 3 frontend apps se duoc affect nhung chi owner register form dung role=OWNER.
- **Reset password**: server-side validation trong `auth.service.js` (xem section "Reset Password — Role-Based Validation") vi request body khong co role field.

**Google OAuth schema:**

```
googleOAuthSchema → { id_token: string().min(1), role: enum('CUSTOMER', 'OWNER') }
```

**Resend OTP schema** (dedicated, not reusing forgotPasswordSchema):

```
resendOtpSchema → { email: emailSchema }
```

### Auth Constants (apps/api/src/modules/auth/auth.constants.js)

Server-only constants — NOT trong shared package (frontend khong can):

```js
export const OTP_TTL = 300;              // 5 min (seconds)
export const OTP_MAX_ATTEMPTS = 3;
export const OTP_COOLDOWN = 60;          // 60 seconds
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_15M = 900;    // 15 min
export const LOGIN_LOCKOUT_WEEK = 604800; // 7 days
export const MAX_LOCKOUTS = 5;
export const ACCESS_TOKEN_EXPIRY = '15m';
export const REFRESH_TOKEN_TTL = 604800; // 7 days (seconds)
export const SESSION_MAX_AGE = 86400;    // 24 hours (seconds)
export const PASSWORD_HISTORY_LIMIT = 3;
```

## Frontend

### Shared Components (packages/ui)

```
packages/ui/src/components/auth/
├── auth-layout.tsx         ← 2-column: illustration left + form right (desktop), full form (mobile)
├── login-form.tsx          ← Email + password + forgot link + submit + Google OAuth
├── register-form.tsx       ← Full name, email, phone, password, confirm, agree terms
├── forgot-password-form.tsx ← Email input + submit
├── reset-password-form.tsx  ← OTP + new password + confirm
├── otp-input.tsx           ← 6 separate digit inputs, auto-focus, paste support
├── google-oauth-button.tsx ← "Dang nhap voi Google" using @react-oauth/google
└── password-input.tsx      ← Input with show/hide toggle
```

### Page Structure Per App

**Web (apps/web):**

```
(auth)/layout.tsx           ← AuthLayout wrapper
(auth)/login/page.tsx       ← LoginForm, role=CUSTOMER, redirect → /
(auth)/register/page.tsx    ← RegisterForm, role=CUSTOMER
(auth)/forgot-password/page.tsx
(auth)/reset-password/page.tsx
(auth)/verify-email/page.tsx
(auth)/layout.tsx
```

**Owner (apps/owner):**

```
(auth)/layout.tsx
(auth)/login/page.tsx       ← LoginForm, role=OWNER, redirect → /dashboard
(auth)/register/page.tsx    ← RegisterForm, role=OWNER (strict password)
(auth)/forgot-password/page.tsx
(auth)/reset-password/page.tsx
(auth)/verify-email/page.tsx
```

**Admin (apps/admin):**

```
(auth)/layout.tsx
(auth)/login/page.tsx       ← LoginForm only, no Google OAuth, no register link
```

### Auth State Management

Each app has its own auth module (same pattern):

```
src/lib/auth.ts
├── fetchWithAuth()    ← Wrapper: attach access token, auto refresh on 401
├── useAuth() hook     ← Zustand store: user, login(), logout(), isLoading
└── AuthProvider       ← Wrap app, check auth on mount via /auth/refresh
```

- Access token: in-memory (Zustand)
- Refresh token: httpOnly cookie (auto-sent to `/api/v1/auth/*`)
- Page reload: call `/auth/refresh` to restore access token
- Refresh fail (401): clear Zustand state, redirect to login

### Route Protection

```
middleware.ts (Next.js)
├── Auth pages (/login, /register, /forgot-password) → redirect if logged in
├── Protected routes → redirect to /login if not logged in
```

## Source Doc Updates Required

Cac file docs can duoc update de dong bo voi design nay:

1. **docs/modules/auth/spec.md**: Update Google OAuth section — thay NextAuth.js bang `@react-oauth/google`. Xoa `refresh_token` khoi response body examples. Xoa error code `PENDING_APPROVAL` (line 200).
2. **docs/architecture/api-conventions.md**: Xoa error code `PENDING_APPROVAL` (line 93). Them error codes: `EMAIL_NOT_VERIFIED` (403), `OAUTH_ONLY_ACCOUNT` (400). Them `cookie-parser` vao middleware pipeline. Update JWT payload section de them `session_id`.
3. **docs/architecture/database-schema.md**: Them column `email_verified Boolean @default(false)` vao bang `users`.

## New Error Codes

| HTTP | Code | Message |
|------|------|---------|
| 403 | `EMAIL_NOT_VERIFIED` | Vui long xac thuc email truoc khi dang nhap. Kiem tra hop thu cua ban |
| 400 | `OAUTH_ONLY_ACCOUNT` | Tai khoan nay dang ky bang Google. Vui long dang nhap bang Google |

## Implementation Order

1. **Database**: add `email_verified` column to `users` table, `db:push`
2. **Shared**: owner password schema + google OAuth schema + resend OTP schema
3. **Email**: `packages/email/` workspace setup + 3 templates
4. **Backend**: `pnpm --filter @courtly/api add jsonwebtoken google-auth-library cookie-parser` → mount cookie-parser in app.js → auth.constants → auth.service → auth.controller → auth.routes
5. **Frontend shared**: `packages/ui` auth components
6. **Frontend apps**: web pages → owner pages → admin login page
7. **Integration test**: full flows end-to-end
