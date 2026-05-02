# Auth Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement full auth system — register, login, OTP, Google OAuth, JWT with 24h session, password reset, email templates — across backend API and 3 frontend apps.

**Architecture:** Express.js backend handles all auth logic (JWT, OTP via Redis, password history via Prisma). httpOnly cookies for refresh tokens. React Email package for templates. Shared UI components in packages/ui consumed by 3 Next.js apps.

**Tech Stack:** Express.js, Prisma, Redis, bcrypt, jsonwebtoken, google-auth-library, cookie-parser, React Email, Zod, Next.js 16, Zustand, @react-oauth/google, Tailwind CSS 4

**Spec:** `docs/superpowers/specs/2026-03-26-auth-module-design.md`

---

## File Map

### New Files

```
packages/shared/src/schemas/user.js              ← ADD ownerPasswordSchema
packages/shared/src/validation/auth.js            ← ADD superRefine, googleOAuthSchema, resendOtpSchema
packages/email/package.json                       ← NEW workspace package
packages/email/src/index.js                       ← render functions
packages/email/src/templates/otp-verification.jsx ← OTP email
packages/email/src/templates/welcome-customer.jsx ← Welcome customer
packages/email/src/templates/welcome-owner.jsx    ← Welcome owner
apps/api/src/modules/auth/auth.constants.js       ← server-only constants
apps/api/src/modules/auth/auth.service.js         ← all business logic
apps/api/src/modules/auth/auth.controller.js      ← req/res handling
```

### Modified Files

```
apps/api/prisma/schema.prisma                     ← ADD emailVerified to User
apps/api/src/app.js                               ← ADD cookie-parser middleware
apps/api/src/modules/auth/auth.routes.js           ← ADD all 9 routes
```

---

## Task 1: Database — Add `emailVerified` to User

**Files:**
- Modify: `apps/api/prisma/schema.prisma:146-186` (User model)

- [ ] **Step 1: Add emailVerified field to User model**

In `apps/api/prisma/schema.prisma`, add after line 157 (`dateOfBirth`):

```prisma
  emailVerified Boolean   @default(false) @map("email_verified")
```

- [ ] **Step 2: Push schema to database**

Run: `pnpm --filter @courtly/api db:push`
Expected: "Your database is now in sync with your Prisma schema"

- [ ] **Step 3: Verify field exists**

Run: `pnpm --filter @courtly/api db:studio`
Check: `users` table has `email_verified` column (Boolean, default false). Then close studio.

- [ ] **Step 4: Commit**

```bash
git add apps/api/prisma/schema.prisma
git commit -m "feat(db): add email_verified column to users table"
```

---

## Task 2: Shared — Add ownerPasswordSchema + new validation schemas

**Files:**
- Modify: `packages/shared/src/schemas/user.js`
- Modify: `packages/shared/src/validation/auth.js`

- [ ] **Step 1: Add ownerPasswordSchema to schemas/user.js**

Append to `packages/shared/src/schemas/user.js`:

```js
export const ownerPasswordSchema = z
  .string()
  .min(8)
  .max(50)
  .regex(/[a-z]/, 'Phải có ít nhất 1 chữ thường')
  .regex(/[A-Z]/, 'Phải có ít nhất 1 chữ hoa')
  .regex(/[0-9]/, 'Phải có ít nhất 1 chữ số')
  .regex(/[^a-zA-Z0-9]/, 'Phải có ít nhất 1 ký tự đặc biệt');
```

- [ ] **Step 2: Update registerSchema with superRefine for role-based password**

Replace `packages/shared/src/validation/auth.js` with:

```js
import { z } from 'zod';
import { emailSchema, passwordSchema, phoneSchema, ownerPasswordSchema } from '../schemas/user.js';

export const registerSchema = z.object({
  full_name: z.string().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema,
  password: z.string(),
  confirm_password: z.string(),
  role: z.enum(['CUSTOMER', 'OWNER']),
  agree_terms: z.literal(true, {
    errorMap: () => ({ message: 'Vui lòng đồng ý với Điều khoản dịch vụ' }),
  }),
}).superRefine((data, ctx) => {
  const schema = data.role === 'OWNER' ? ownerPasswordSchema : passwordSchema;
  const result = schema.safeParse(data.password);
  if (!result.success) {
    for (const issue of result.error.issues) {
      ctx.addIssue({ ...issue, path: ['password'] });
    }
  }
  if (data.password !== data.confirm_password) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Mật khẩu xác nhận không khớp',
      path: ['confirm_password'],
    });
  }
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resendOtpSchema = z.object({
  email: emailSchema,
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: z.string().length(6),
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
  otp: z.string().length(6),
  new_password: passwordSchema,
  confirm_password: z.string(),
}).refine((data) => data.new_password === data.confirm_password, {
  message: 'Mật khẩu xác nhận không khớp',
  path: ['confirm_password'],
});

export const googleOAuthSchema = z.object({
  id_token: z.string().min(1),
  role: z.enum(['CUSTOMER', 'OWNER']),
});
```

- [ ] **Step 3: Verify no import errors**

Run: `node -e "import('@courtly/shared/validation')"`
Expected: No error

- [ ] **Step 4: Commit**

```bash
git add packages/shared/src/schemas/user.js packages/shared/src/validation/auth.js
git commit -m "feat(shared): add owner password schema, google oauth schema, resend otp schema"
```

---

## Task 3: Email — Create @courtly/email package

**Files:**
- Create: `packages/email/package.json`
- Create: `packages/email/src/templates/otp-verification.jsx`
- Create: `packages/email/src/templates/welcome-customer.jsx`
- Create: `packages/email/src/templates/welcome-owner.jsx`
- Create: `packages/email/src/index.js`

- [ ] **Step 1: Create package.json**

Create `packages/email/package.json`:

```json
{
  "name": "@courtly/email",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "src/index.js",
  "exports": {
    ".": "./src/index.js"
  },
  "dependencies": {
    "@react-email/components": "0.0.37",
    "react": "19.2.4"
  }
}
```

Run: `pnpm install` from repo root to register the workspace package.

- [ ] **Step 2: Create OTP verification email template**

Create `packages/email/src/templates/otp-verification.jsx`:

```jsx
import { Html, Head, Body, Container, Section, Text, Hr } from '@react-email/components';

export function OtpVerificationEmail({ otp = '000000', name = '' }) {
  return (
    <Html lang="vi">
      <Head />
      <Body style={body}>
        <Container style={container}>
          <Text style={logo}>Courtly</Text>
          <Section style={content}>
            <Text style={heading}>Xin chào {name},</Text>
            <Text style={paragraph}>Mã xác thực của bạn:</Text>
            <Text style={otpCode}>{otp}</Text>
            <Text style={paragraph}>Mã có hiệu lực trong 5 phút. Không chia sẻ mã này với bất kỳ ai.</Text>
          </Section>
          <Hr style={hr} />
          <Text style={footer}>Courtly — Nền tảng đặt sân cầu lông trực tuyến</Text>
        </Container>
      </Body>
    </Html>
  );
}

const body = { backgroundColor: '#f4f9fd', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 };
const container = { backgroundColor: '#ffffff', margin: '40px auto', padding: '32px', maxWidth: '480px', borderRadius: '16px' };
const logo = { fontSize: '24px', fontWeight: 'bold', color: '#0F2854', textAlign: 'center', margin: '0 0 24px' };
const content = { padding: '0' };
const heading = { fontSize: '18px', color: '#0F2854', margin: '0 0 12px' };
const paragraph = { fontSize: '16px', color: '#4A6A8A', lineHeight: '1.5', margin: '0 0 16px' };
const otpCode = { fontSize: '32px', fontWeight: 'bold', color: '#4988C4', textAlign: 'center', letterSpacing: '8px', margin: '24px 0', padding: '16px', backgroundColor: '#EAF3FA', borderRadius: '12px' };
const hr = { borderColor: '#D6E6F2', margin: '24px 0' };
const footer = { fontSize: '12px', color: '#7393B0', textAlign: 'center', margin: 0 };
```

- [ ] **Step 3: Create welcome customer email template**

Create `packages/email/src/templates/welcome-customer.jsx`:

```jsx
import { Html, Head, Body, Container, Section, Text, Button, Hr } from '@react-email/components';

export function WelcomeCustomerEmail({ name = '', webUrl = 'http://localhost:3000' }) {
  return (
    <Html lang="vi">
      <Head />
      <Body style={body}>
        <Container style={container}>
          <Text style={logo}>Courtly</Text>
          <Section style={content}>
            <Text style={heading}>Chào mừng {name} đến với Courtly!</Text>
            <Text style={paragraph}>Tài khoản của bạn đã được xác thực thành công. Bạn có thể bắt đầu tìm kiếm và đặt sân cầu lông ngay bây giờ.</Text>
            <Button href={webUrl} style={button}>Khám phá ngay</Button>
          </Section>
          <Hr style={hr} />
          <Text style={footer}>Courtly — Nền tảng đặt sân cầu lông trực tuyến</Text>
        </Container>
      </Body>
    </Html>
  );
}

const body = { backgroundColor: '#f4f9fd', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 };
const container = { backgroundColor: '#ffffff', margin: '40px auto', padding: '32px', maxWidth: '480px', borderRadius: '16px' };
const logo = { fontSize: '24px', fontWeight: 'bold', color: '#0F2854', textAlign: 'center', margin: '0 0 24px' };
const content = { padding: '0' };
const heading = { fontSize: '20px', fontWeight: 'bold', color: '#0F2854', margin: '0 0 16px' };
const paragraph = { fontSize: '16px', color: '#4A6A8A', lineHeight: '1.5', margin: '0 0 24px' };
const button = { backgroundColor: '#4988C4', color: '#ffffff', padding: '14px 24px', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px', textDecoration: 'none', display: 'inline-block' };
const hr = { borderColor: '#D6E6F2', margin: '24px 0' };
const footer = { fontSize: '12px', color: '#7393B0', textAlign: 'center', margin: 0 };
```

- [ ] **Step 4: Create welcome owner email template**

Create `packages/email/src/templates/welcome-owner.jsx`:

```jsx
import { Html, Head, Body, Container, Section, Text, Button, Hr } from '@react-email/components';

export function WelcomeOwnerEmail({ name = '', ownerUrl = 'http://localhost:3002' }) {
  return (
    <Html lang="vi">
      <Head />
      <Body style={body}>
        <Container style={container}>
          <Text style={logo}>Courtly</Text>
          <Section style={content}>
            <Text style={heading}>Chào mừng chủ sân {name}!</Text>
            <Text style={paragraph}>Tài khoản của bạn đã được xác thực. Để bắt đầu nhận đặt sân, bạn cần hoàn tất quy trình xác minh danh tính và cơ sở.</Text>
            <Button href={`${ownerUrl}/verification`} style={button}>Bắt đầu xác minh</Button>
          </Section>
          <Hr style={hr} />
          <Text style={footer}>Courtly — Nền tảng đặt sân cầu lông trực tuyến</Text>
        </Container>
      </Body>
    </Html>
  );
}

const body = { backgroundColor: '#f4f9fd', fontFamily: 'Arial, sans-serif', margin: 0, padding: 0 };
const container = { backgroundColor: '#ffffff', margin: '40px auto', padding: '32px', maxWidth: '480px', borderRadius: '16px' };
const logo = { fontSize: '24px', fontWeight: 'bold', color: '#0F2854', textAlign: 'center', margin: '0 0 24px' };
const content = { padding: '0' };
const heading = { fontSize: '20px', fontWeight: 'bold', color: '#0F2854', margin: '0 0 16px' };
const paragraph = { fontSize: '16px', color: '#4A6A8A', lineHeight: '1.5', margin: '0 0 24px' };
const button = { backgroundColor: '#4988C4', color: '#ffffff', padding: '14px 24px', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px', textDecoration: 'none', display: 'inline-block' };
const hr = { borderColor: '#D6E6F2', margin: '24px 0' };
const footer = { fontSize: '12px', color: '#7393B0', textAlign: 'center', margin: 0 };
```

- [ ] **Step 5: Create index.js with render functions**

Create `packages/email/src/index.js`:

```js
import { render } from '@react-email/components';
import { OtpVerificationEmail } from './templates/otp-verification.jsx';
import { WelcomeCustomerEmail } from './templates/welcome-customer.jsx';
import { WelcomeOwnerEmail } from './templates/welcome-owner.jsx';

export async function renderOtpEmail({ otp, name }) {
  return render(OtpVerificationEmail({ otp, name }));
}

export async function renderWelcomeCustomerEmail({ name, webUrl }) {
  return render(WelcomeCustomerEmail({ name, webUrl }));
}

export async function renderWelcomeOwnerEmail({ name, ownerUrl }) {
  return render(WelcomeOwnerEmail({ name, ownerUrl }));
}
```

- [ ] **Step 6: Install dependencies**

Run: `pnpm install` (from repo root)
Expected: `@courtly/email` package resolves, react-email components installed.

- [ ] **Step 7: Verify render works**

Run: `node -e "import('@courtly/email').then(m => m.renderOtpEmail({ otp: '123456', name: 'Test' }).then(h => console.log(h.substring(0, 50))))"`
Expected: Prints start of HTML string `<!DOCTYPE html PUBLIC`

- [ ] **Step 8: Commit**

```bash
git add packages/email/
git commit -m "feat(email): create @courtly/email package with 3 templates"
```

---

## Task 4: Backend — Install dependencies + cookie-parser middleware

**Files:**
- Modify: `apps/api/src/app.js:1-29`

- [ ] **Step 1: Install google-auth-library and cookie-parser**

Run: `pnpm --filter @courtly/api add google-auth-library cookie-parser`
Expected: Both packages added to apps/api/package.json

- [ ] **Step 2: Add @courtly/email dependency to API**

Run: `pnpm --filter @courtly/api add @courtly/email@workspace:*`

- [ ] **Step 3: Mount cookie-parser in app.js**

In `apps/api/src/app.js`, add import at top (after line 5):

```js
import cookieParser from 'cookie-parser';
```

Add middleware AFTER `app.use(express.json());` (after line 29):

```js
app.use(cookieParser());
```

- [ ] **Step 4: Verify API starts**

Run: `pnpm --filter @courtly/api dev`
Expected: "API running on port 3001"
Kill the process after confirming.

- [ ] **Step 5: Commit**

```bash
git add apps/api/package.json apps/api/src/app.js pnpm-lock.yaml
git commit -m "feat(api): add cookie-parser, google-auth-library, @courtly/email deps"
```

---

## Task 5: Backend — Auth constants

**Files:**
- Create: `apps/api/src/modules/auth/auth.constants.js`

- [ ] **Step 1: Create auth.constants.js**

Create `apps/api/src/modules/auth/auth.constants.js`:

```js
export const OTP_TTL = 300;
export const OTP_MAX_ATTEMPTS = 3;
export const OTP_COOLDOWN = 60;
export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_LOCKOUT_15M = 900;
export const LOGIN_LOCKOUT_WEEK = 604800;
export const MAX_LOCKOUTS = 5;
export const ACCESS_TOKEN_EXPIRY = '15m';
export const REFRESH_TOKEN_TTL = 604800;
export const SESSION_MAX_AGE = 86400;
export const PASSWORD_HISTORY_LIMIT = 3;

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/modules/auth/auth.constants.js
git commit -m "feat(auth): add auth constants"
```

---

## Task 6: Backend — Auth service (OTP + JWT helpers)

**Files:**
- Create: `apps/api/src/modules/auth/auth.service.js`

This is the largest task. The service contains all business logic.

- [ ] **Step 1: Create auth.service.js with OTP helpers**

Create `apps/api/src/modules/auth/auth.service.js` with OTP management functions:

```js
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { resend } from '../../lib/resend.js';
import { env } from '../../config/env.js';
import { ownerPasswordSchema } from '@courtly/shared/schemas';
import { renderOtpEmail, renderWelcomeCustomerEmail, renderWelcomeOwnerEmail } from '@courtly/email';
import {
  OTP_TTL, OTP_MAX_ATTEMPTS, OTP_COOLDOWN,
  LOGIN_MAX_ATTEMPTS, LOGIN_LOCKOUT_15M, LOGIN_LOCKOUT_WEEK, MAX_LOCKOUTS,
  ACCESS_TOKEN_EXPIRY, REFRESH_TOKEN_TTL, SESSION_MAX_AGE,
  PASSWORD_HISTORY_LIMIT, COOKIE_OPTIONS,
} from './auth.constants.js';

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

// ─── OTP ────────────────────────────────────────────────

async function generateOtp(email) {
  const otp = String(crypto.randomInt(100000, 999999));
  await redis.set(`otp:${email}`, otp, { EX: OTP_TTL });
  await redis.del(`otp_attempts:${email}`);
  return otp;
}

async function verifyOtp(email, otp) {
  const cooldown = await redis.get(`otp_cooldown:${email}`);
  if (cooldown) {
    const err = new Error('Đã nhập sai 3 lần. Vui lòng yêu cầu OTP mới sau 60 giây');
    err.status = 429;
    err.code = 'OTP_LOCKED';
    throw err;
  }

  const storedOtp = await redis.get(`otp:${email}`);
  if (!storedOtp) {
    const err = new Error('Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại');
    err.status = 400;
    err.code = 'OTP_EXPIRED';
    throw err;
  }

  const attempts = await redis.incr(`otp_attempts:${email}`);
  await redis.expire(`otp_attempts:${email}`, OTP_TTL);

  if (attempts >= OTP_MAX_ATTEMPTS) {
    await redis.set(`otp_cooldown:${email}`, '1', { EX: OTP_COOLDOWN });
    await redis.del(`otp:${email}`);
    await redis.del(`otp_attempts:${email}`);
    const err = new Error('Đã nhập sai 3 lần. Vui lòng yêu cầu OTP mới sau 60 giây');
    err.status = 429;
    err.code = 'OTP_LOCKED';
    throw err;
  }

  if (storedOtp !== otp) {
    const remaining = OTP_MAX_ATTEMPTS - attempts;
    const err = new Error(`Mã OTP không đúng. Bạn còn ${remaining} lần thử`);
    err.status = 400;
    err.code = 'OTP_INVALID';
    throw err;
  }

  await redis.del(`otp:${email}`);
  await redis.del(`otp_attempts:${email}`);
}

async function sendOtpEmail(email, name, otp) {
  const html = await renderOtpEmail({ otp, name });
  await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: email,
    subject: 'Mã xác thực Courtly',
    html,
  });
}

// ─── JWT & Session ──────────────────────────────────────

function generateAccessToken(user, sessionId) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role, session_id: sessionId },
    env.JWT_ACCESS_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY },
  );
}

async function generateRefreshToken(userId, sessionId, createdAt = Date.now()) {
  const tokenId = crypto.randomUUID();
  const token = crypto.randomUUID();
  const tokenHash = await bcrypt.hash(token, 10);

  await redis.set(
    `refresh_token:${userId}:${tokenId}`,
    JSON.stringify({ token_hash: tokenHash, session_id: sessionId, created_at: createdAt }),
    { EX: REFRESH_TOKEN_TTL },
  );

  return `${userId}:${tokenId}:${token}`;
}

function formatUser(user) {
  return { id: user.id, email: user.email, full_name: user.fullName, role: user.role, status: user.status };
}

async function createSession(user) {
  const sessionId = crypto.randomUUID();
  const accessToken = generateAccessToken(user, sessionId);
  const refreshToken = await generateRefreshToken(user.id, sessionId);

  return { access_token: accessToken, refresh_token: refreshToken, user: formatUser(user) };
}

async function revokeAllUserSessions(userId) {
  const keys = [];
  for await (const key of redis.scanIterator({ MATCH: `refresh_token:${userId}:*`, COUNT: 100 })) {
    keys.push(key);
  }
  if (keys.length > 0) {
    await redis.del(keys);
  }
}

// ─── Password History ───────────────────────────────────

async function savePasswordHistory(userId, passwordHash) {
  await db.passwordHistory.create({ data: { userId, passwordHash } });

  const records = await db.passwordHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  if (records.length > PASSWORD_HISTORY_LIMIT) {
    const toDelete = records.slice(PASSWORD_HISTORY_LIMIT).map((r) => r.id);
    await db.passwordHistory.deleteMany({ where: { id: { in: toDelete } } });
  }
}

async function checkPasswordHistory(userId, newPassword) {
  const records = await db.passwordHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: PASSWORD_HISTORY_LIMIT,
  });

  for (const record of records) {
    const match = await bcrypt.compare(newPassword, record.passwordHash);
    if (match) {
      const err = new Error('Mật khẩu mới không được trùng 3 mật khẩu gần nhất');
      err.status = 400;
      err.code = 'PASSWORD_REUSED';
      throw err;
    }
  }
}

// ─── Login Lockout ──────────────────────────────────────

async function checkLoginLockout(email) {
  const lockoutCount = await redis.get(`login_lockout:${email}`);
  if (lockoutCount && Number(lockoutCount) >= MAX_LOCKOUTS) {
    const err = new Error('Tài khoản của bạn bị khóa 1 tuần. Vui lòng truy cập lại sau 1 tuần');
    err.status = 403;
    err.code = 'ACCOUNT_LOCKED_WEEK';
    throw err;
  }

  const attempts = await redis.get(`login_attempts:${email}`);
  if (attempts && Number(attempts) >= LOGIN_MAX_ATTEMPTS) {
    const err = new Error('Tài khoản của bạn bị khóa 15 phút. Vui lòng truy cập lại sau 15 phút');
    err.status = 403;
    err.code = 'ACCOUNT_LOCKED_15M';
    throw err;
  }
}

async function incrementLoginAttempts(email) {
  const attempts = await redis.incr(`login_attempts:${email}`);
  await redis.expire(`login_attempts:${email}`, LOGIN_LOCKOUT_15M);

  if (attempts >= LOGIN_MAX_ATTEMPTS) {
    const lockout = await redis.incr(`login_lockout:${email}`);
    await redis.expire(`login_lockout:${email}`, LOGIN_LOCKOUT_WEEK);
  }
}

async function clearLoginAttempts(email) {
  await redis.del(`login_attempts:${email}`);
}

// ─── Public Service Methods ─────────────────────────────

export async function register({ full_name, email, phone, password, role }) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    const err = new Error('Email này đã được sử dụng. Vui lòng đăng nhập hoặc dùng email khác');
    err.status = 409;
    err.code = 'DUPLICATE';
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const status = role === 'OWNER' ? 'PENDING_VERIFICATION' : 'ACTIVE';

  const user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: { email, passwordHash, fullName: full_name, phone, role, status, emailVerified: false },
    });

    if (role === 'CUSTOMER') {
      await tx.customerTierRecord.create({ data: { userId: u.id } });
    } else {
      await tx.ownerTierRecord.create({ data: { userId: u.id } });
    }

    await tx.passwordHistory.create({ data: { userId: u.id, passwordHash } });

    return u;
  });

  const otp = await generateOtp(email);
  await sendOtpEmail(email, full_name, otp);

  return { message: 'Vui lòng kiểm tra email để nhập mã OTP xác thực' };
}

export async function verifyEmail({ email, otp }) {
  await verifyOtp(email, otp);

  const user = await db.user.update({
    where: { email },
    data: { emailVerified: true },
  });

  if (user.role === 'CUSTOMER') {
    const html = await renderWelcomeCustomerEmail({ name: user.fullName, webUrl: env.WEB_URL });
    await resend.emails.send({ from: env.RESEND_FROM_EMAIL, to: email, subject: 'Chào mừng đến Courtly!', html });
  } else if (user.role === 'OWNER') {
    const html = await renderWelcomeOwnerEmail({ name: user.fullName, ownerUrl: env.OWNER_URL });
    await resend.emails.send({ from: env.RESEND_FROM_EMAIL, to: email, subject: 'Chào mừng chủ sân!', html });
  }

  return createSession(user);
}

export async function resendOtp({ email }) {
  const cooldown = await redis.get(`otp_cooldown:${email}`);
  if (cooldown) {
    const err = new Error('Vui lòng chờ 60 giây trước khi yêu cầu OTP mới');
    err.status = 429;
    err.code = 'OTP_LOCKED';
    throw err;
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    const err = new Error('Email này chưa được đăng ký trong hệ thống');
    err.status = 400;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const otp = await generateOtp(email);
  await sendOtpEmail(email, user.fullName, otp);

  return { message: 'OTP mới đã được gửi đến email' };
}

export async function login({ email, password }) {
  await checkLoginLockout(email);

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    const err = new Error('Mật khẩu/Tài khoản không hợp lệ');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  if (user.status === 'LOCKED') {
    const err = new Error('Tài khoản đã bị khóa bởi quản trị viên');
    err.status = 403;
    err.code = 'ACCOUNT_LOCKED';
    throw err;
  }

  if (user.role === 'CUSTOMER' && !user.emailVerified) {
    const err = new Error('Vui lòng xác thực email trước khi đăng nhập. Kiểm tra hộp thư của bạn');
    err.status = 403;
    err.code = 'EMAIL_NOT_VERIFIED';
    throw err;
  }

  if (!user.passwordHash) {
    const err = new Error('Tài khoản này đăng ký bằng Google. Vui lòng đăng nhập bằng Google');
    err.status = 400;
    err.code = 'OAUTH_ONLY_ACCOUNT';
    throw err;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    await incrementLoginAttempts(email);
    const err = new Error('Mật khẩu/Tài khoản không hợp lệ');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  await clearLoginAttempts(email);
  return createSession(user);
}

export async function googleOAuth({ id_token, role }) {
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: id_token,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    const err = new Error('Đăng nhập bằng OAuth thất bại. Vui lòng thử lại');
    err.status = 400;
    err.code = 'OAUTH_FAILED';
    throw err;
  }

  if (!payload.email_verified) {
    const err = new Error('Đăng nhập bằng OAuth thất bại. Vui lòng thử lại');
    err.status = 400;
    err.code = 'OAUTH_FAILED';
    throw err;
  }

  let user = await db.user.findFirst({
    where: { oauthProvider: 'google', oauthId: payload.sub },
  });

  if (user) {
    if (user.status === 'LOCKED') {
      const err = new Error('Tài khoản đã bị khóa bởi quản trị viên');
      err.status = 403;
      err.code = 'ACCOUNT_LOCKED';
      throw err;
    }
    return createSession(user);
  }

  const existingEmail = await db.user.findUnique({ where: { email: payload.email } });
  if (existingEmail) {
    const err = new Error('Email này đã đăng ký bằng phương thức khác');
    err.status = 409;
    err.code = 'DUPLICATE';
    throw err;
  }

  const status = role === 'OWNER' ? 'PENDING_VERIFICATION' : 'ACTIVE';

  user = await db.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: {
        email: payload.email,
        fullName: payload.name || payload.email.split('@')[0],
        role,
        status,
        oauthProvider: 'google',
        oauthId: payload.sub,
        emailVerified: true,
      },
    });

    if (role === 'CUSTOMER') {
      await tx.customerTierRecord.create({ data: { userId: u.id } });
    } else {
      await tx.ownerTierRecord.create({ data: { userId: u.id } });
    }

    return u;
  });

  return createSession(user);
}

export async function forgotPassword({ email }) {
  const cooldown = await redis.get(`otp_cooldown:${email}`);
  if (cooldown) {
    const err = new Error('Vui lòng chờ 60 giây trước khi yêu cầu OTP mới');
    err.status = 429;
    err.code = 'OTP_LOCKED';
    throw err;
  }

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    const err = new Error('Email này chưa được đăng ký trong hệ thống');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  const otp = await generateOtp(email);
  await sendOtpEmail(email, user.fullName, otp);

  return { message: 'Mã OTP đã được gửi đến email' };
}

export async function resetPassword({ email, otp, new_password }) {
  await verifyOtp(email, otp);

  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    const err = new Error('Email này chưa được đăng ký trong hệ thống');
    err.status = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }

  if (user.role === 'OWNER') {
    const result = ownerPasswordSchema.safeParse(new_password);
    if (!result.success) {
      const err = new Error(result.error.issues[0].message);
      err.status = 400;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  }

  await checkPasswordHistory(user.id, new_password);

  const passwordHash = await bcrypt.hash(new_password, 12);
  await db.user.update({ where: { email }, data: { passwordHash } });
  await savePasswordHistory(user.id, passwordHash);
  await revokeAllUserSessions(user.id);

  return { message: 'Mật khẩu đã được đặt lại thành công. Vui lòng đăng nhập lại' };
}

export async function refreshSession(cookieToken) {
  if (!cookieToken) {
    const err = new Error('Token hết hạn hoặc không hợp lệ');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  const [userId, tokenId, token] = cookieToken.split(':');
  if (!userId || !tokenId || !token) {
    const err = new Error('Token hết hạn hoặc không hợp lệ');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  const key = `refresh_token:${userId}:${tokenId}`;
  const stored = await redis.get(key);
  if (!stored) {
    const err = new Error('Token hết hạn hoặc không hợp lệ');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  const { token_hash, session_id, created_at } = JSON.parse(stored);

  const valid = await bcrypt.compare(token, token_hash);
  if (!valid) {
    await redis.del(key);
    const err = new Error('Token hết hạn hoặc không hợp lệ');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  if (Date.now() - created_at > SESSION_MAX_AGE * 1000) {
    await redis.del(key);
    const err = new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  await redis.del(key);

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.status === 'LOCKED') {
    const err = new Error('Token hết hạn hoặc không hợp lệ');
    err.status = 401;
    err.code = 'UNAUTHORIZED';
    throw err;
  }

  const accessToken = generateAccessToken(user, session_id);
  const newRefreshToken = await generateRefreshToken(userId, session_id, created_at);

  return { access_token: accessToken, refresh_token: newRefreshToken, user: formatUser(user) };
}

export async function logout(cookieToken) {
  if (cookieToken) {
    const [userId, tokenId] = cookieToken.split(':');
    if (userId && tokenId) {
      await redis.del(`refresh_token:${userId}:${tokenId}`);
    }
  }
}

export { COOKIE_OPTIONS };
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/modules/auth/auth.service.js
git commit -m "feat(auth): implement auth service with all business logic"
```

---

## Task 7: Backend — Auth controller

**Files:**
- Create: `apps/api/src/modules/auth/auth.controller.js`

- [ ] **Step 1: Create auth.controller.js**

Create `apps/api/src/modules/auth/auth.controller.js`:

```js
import * as authService from './auth.service.js';
import { COOKIE_OPTIONS } from './auth.service.js';

function setRefreshCookie(res, data) {
  if (data.refresh_token) {
    res.cookie('refresh_token', data.refresh_token, COOKIE_OPTIONS);
    const { refresh_token, ...response } = data;
    return response;
  }
  return data;
}

export async function register(req, res, next) {
  try {
    const data = await authService.register(req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const data = await authService.verifyEmail(req.body);
    res.json({ data: setRefreshCookie(res, data) });
  } catch (err) {
    next(err);
  }
}

export async function resendOtp(req, res, next) {
  try {
    const data = await authService.resendOtp(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const data = await authService.login(req.body);
    res.json({ data: setRefreshCookie(res, data) });
  } catch (err) {
    next(err);
  }
}

export async function googleOAuth(req, res, next) {
  try {
    const data = await authService.googleOAuth(req.body);
    res.json({ data: setRefreshCookie(res, data) });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const data = await authService.forgotPassword(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const data = await authService.resetPassword(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const data = await authService.refreshSession(req.cookies?.refresh_token);
    res.json({ data: setRefreshCookie(res, data) });
  } catch (err) {
    res.clearCookie('refresh_token', COOKIE_OPTIONS);
    next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await authService.logout(req.cookies?.refresh_token);
    res.clearCookie('refresh_token', COOKIE_OPTIONS);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/modules/auth/auth.controller.js
git commit -m "feat(auth): implement auth controller"
```

---

## Task 8: Backend — Connect Redis on startup

The current `app.js` does not call `connectRedis()`. Auth service depends on Redis being connected.

**Files:**
- Modify: `apps/api/src/app.js`

- [ ] **Step 1: Add Redis connection to app startup**

In `apps/api/src/app.js`, add import:

```js
import { connectRedis } from './lib/redis.js';
```

Replace the `server.listen` block at the bottom:

```js
await connectRedis();

server.listen(env.PORT, () => {
  console.log(`API running on port ${env.PORT}`);
});
```

- [ ] **Step 2: Verify API starts with Redis**

Run: `pnpm --filter @courtly/api dev`
Expected: "Redis connected" then "API running on port 3001"
Kill the process after confirming.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/app.js
git commit -m "feat(api): connect redis on startup"
```

---

## Task 9: Backend — Auth routes

**Files:**
- Modify: `apps/api/src/modules/auth/auth.routes.js`

- [ ] **Step 1: Wire up all 9 routes**

Replace `apps/api/src/modules/auth/auth.routes.js` with:

```js
import { Router } from 'express';
import { authLimiter } from '../../middleware/rate-limit.js';
import { validate } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import {
  registerSchema, loginSchema, forgotPasswordSchema,
  verifyOtpSchema, resetPasswordSchema, resendOtpSchema, googleOAuthSchema,
} from '@courtly/shared/validation';
import * as ctrl from './auth.controller.js';

export const authRoutes = Router();

authRoutes.post('/register', authLimiter, validate({ body: registerSchema }), ctrl.register);
authRoutes.post('/verify-email', authLimiter, validate({ body: verifyOtpSchema }), ctrl.verifyEmail);
authRoutes.post('/resend-otp', authLimiter, validate({ body: resendOtpSchema }), ctrl.resendOtp);
authRoutes.post('/login', authLimiter, validate({ body: loginSchema }), ctrl.login);
authRoutes.post('/oauth/google', authLimiter, validate({ body: googleOAuthSchema }), ctrl.googleOAuth);
authRoutes.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), ctrl.forgotPassword);
authRoutes.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), ctrl.resetPassword);
authRoutes.post('/refresh', ctrl.refresh);
authRoutes.post('/logout', authenticate, ctrl.logout);
```

- [ ] **Step 2: Start API and verify routes load**

Run: `pnpm --filter @courtly/api dev`
Expected: "API running on port 3001" (no crash)

- [ ] **Step 3: Quick smoke test — register endpoint validation**

Run: `curl -s -X POST http://localhost:3001/api/v1/auth/register -H 'Content-Type: application/json' -d '{}' | head -c 200`
Expected: 400 response with VALIDATION_ERROR (missing required fields)

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/modules/auth/auth.routes.js
git commit -m "feat(auth): wire up all 9 auth routes with middleware"
```

---

## Tasks 10-16: Frontend (to be planned after backend is verified)

Frontend tasks will be planned in a separate plan document after the backend is fully implemented and manually tested. This keeps the plan focused and avoids planning frontend details before the API contract is finalized through testing.

Frontend scope (for reference):
- Task 10: packages/ui auth components (auth-layout, login-form, register-form, forgot-password-form, reset-password-form, otp-input, password-input, google-oauth-button)
- Task 11: apps/web auth pages (login, register, forgot-password, reset-password, verify-email)
- Task 12: apps/web auth state management (fetchWithAuth, useAuth, AuthProvider)
- Task 13: apps/web route protection middleware
- Task 14: apps/owner auth pages
- Task 15: apps/admin login page
- Task 16: Integration testing end-to-end
