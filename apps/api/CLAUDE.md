# @courtly/api — Express.js Backend

## Overview

REST API phục vụ 3 frontend apps. JavaScript (ESM), Express.js, Prisma ORM, Socket.io real-time.

## Commands

```bash
pnpm dev                # node --watch src/app.js
pnpm start              # node src/app.js (production)
pnpm lint               # oxlint src/
pnpm db:generate        # prisma generate
pnpm db:push            # prisma db push (dev)
pnpm db:migrate         # prisma migrate dev (tạo migration)
pnpm db:studio          # prisma studio (GUI)
```

## Architecture

### Module Pattern

Mỗi module trong `src/modules/{name}/`:

```
{name}.routes.js        ← Express Router, gắn middleware
{name}.controller.js    ← Nhận req/res, gọi service, trả response
{name}.service.js       ← Business logic thuần, dùng Prisma queries
{name}.validation.js    ← Zod schemas cho endpoint đó
{name}.constants.js     ← Constants riêng module (nếu cần)
```

- **Controller** không chứa business logic — chỉ parse request, gọi service, format response
- **Service** không biết về HTTP — nhận params, trả data hoặc throw error
- **Routes** khai báo method + path + middleware chain + controller handler

### Middleware Pipeline

```
Request → cors → helmet → rateLimit → bodyParser → authenticate → authorize → validate → handler → errorHandler
```

- `authenticate.js` — Verify JWT, attach `req.user`. Có `optionalAuth` cho public routes
- `authorize.js` — Check `req.user.role` in allowed roles
- `validate.js` — Validate `req.body`/`req.params`/`req.query` bằng Zod
- `rate-limit.js` — `authLimiter` (20/15m), `uploadLimiter` (10/1m), `generalLimiter` (200/1m)
- `error-handler.js` — Catch-all, format `{ error: { code, message } }`

### Database

- Prisma Client export từ `src/lib/db.js` → `import { db } from '../lib/db.js'`
- Schema tại `prisma/schema.prisma` — source of truth
- Sửa schema → `pnpm db:push` (dev) hoặc `pnpm db:migrate` (tạo migration)
- Không viết raw SQL trừ khi Prisma không hỗ trợ

### Real-time (Socket.io)

- Init tại `src/socket/index.js`, dùng Redis adapter
- Rooms: `user:{id}`, `owner:{id}`, `court:{courtId}`, `admin`
- Emit từ service: `import { getIO } from '../lib/socket.js'`
- Events: `court:schedule_update`, `booking:new`, `booking:cancelled`, `payment:confirmed`, `notification:new`, `approval:badge`

### Background Jobs (BullMQ)

- Định nghĩa tại `src/jobs/index.js`, workers tại `src/jobs/{name}.js`
- Queues: `booking`, `loyalty`, `tier`, `notification`, `export`
- Recurring: booking expiry (30s), loyalty expiry (daily), tier recalculate (monthly/daily), birthday (daily)

### Third-party Libs

| Import from | Service |
|-------------|---------|
| `src/lib/db.js` | Prisma Client |
| `src/lib/redis.js` | Redis client |
| `src/lib/cloudinary.js` | Cloudinary SDK |
| `src/lib/resend.js` | Resend email |
| `src/lib/sepay.js` | SePay — wrapper `sepay-pg-node` (SePayPgClient) |
| `src/lib/socket.js` | Socket.io instance |

## Conventions

- JavaScript ESM (`import/export`, `.js` extensions)
- Không dùng TypeScript — dùng JSDoc nếu cần type hints
- Tất cả route prefix: `/api/v1/`
- Error throw: `const err = new Error('message'); err.status = 400; err.code = 'CODE'; throw err;`
- Password hash: bcrypt, salt rounds 12
- JWT payload: `{ sub: userId, email, role, iat, exp }`
- Giá tiền lưu INT (VNĐ), không dùng decimal
- Logging: `pino` (structured JSON)

## Specs

Đọc trước khi code:
- `docs/modules/{name}/spec.md` — Endpoints, request/response, validation, business logic
- `docs/architecture/api-conventions.md` — Error codes, pagination, middleware
- `docs/architecture/database-schema.md` — Entity details, indexes
- `docs/architecture/infrastructure.md` — Redis keys, jobs, security

## 11 Modules

| Module | Prefix | Actors | Spec |
|--------|--------|--------|------|
| auth | `/auth` | All | `docs/modules/auth/spec.md` |
| user | `/users` | All | `docs/modules/user/spec.md` |
| branch | `/branches` | Customer, Owner | `docs/modules/branch/spec.md` |
| court | `/courts` | Customer, Owner | `docs/modules/branch/spec.md` |
| booking | `/bookings` | Customer, Owner | `docs/modules/booking/spec.md` |
| payment | `/payments` | Customer | `docs/modules/payment/spec.md` |
| review | `/reviews` | Customer | `docs/modules/review/spec.md` |
| loyalty | `/loyalty` | Customer | `docs/modules/loyalty/spec.md` |
| owner | `/owner` | Owner | `docs/modules/owner/spec.md` |
| notification | `/notifications` | All | `docs/modules/notification/spec.md` |
| admin | `/admin` | Admin | `docs/modules/admin/spec.md` |
