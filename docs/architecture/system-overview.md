# System Overview

## Kiến trúc tổng thể

```
[Web App]  [Owner App]  [Admin App]
(Next.js)  (Next.js)    (Next.js)
    \          |          /
     \         |         /
      ↓        ↓        ↓
    ┌─────────────────────┐
    │   Express.js API    │
    │  (RBAC middleware)  │
    └────────┬────────────┘
             │
    ┌────────┼──────────────┐
    │        │              │
    ↓        ↓              ↓
PostgreSQL  Redis        Cloudinary
               ↕
           Socket.io
          (real-time)
```

- **1 backend** (Express.js) phục vụ cả 3 frontend, phân quyền bằng RBAC middleware
- **3 frontend** riêng biệt — mỗi role có app riêng, deploy độc lập
- Monorepo quản lý bằng pnpm workspaces + Turborepo

## Monorepo Structure

```
courtly/
├── apps/
│   ├── web/                  ← Next.js — Khách hàng
│   │   ├── src/
│   │   │   ├── app/          ← App Router pages
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── lib/          ← API client, auth, utils
│   │   │   └── stores/       ← Client state (zustand)
│   │   ├── public/
│   │   ├── next.config.js
│   │   ├── tailwind.config.js
│   │   ├── tsconfig.json
│   │   └── package.json
│   │
│   ├── owner/                ← Next.js — Chủ sân (cấu trúc tương tự web/)
│   ├── admin/                ← Next.js — Admin (cấu trúc tương tự web/)
│   │
│   └── api/                  ← Express.js backend
│       ├── src/
│       │   ├── modules/
│       │   │   ├── auth/
│       │   │   │   ├── auth.controller.js
│       │   │   │   ├── auth.service.js
│       │   │   │   ├── auth.routes.js
│       │   │   │   ├── auth.validation.js
│       │   │   │   └── auth.constants.js
│       │   │   ├── booking/
│       │   │   ├── branch/
│       │   │   ├── court/
│       │   │   ├── payment/
│       │   │   ├── review/
│       │   │   ├── loyalty/
│       │   │   ├── owner/
│       │   │   ├── notification/
│       │   │   └── admin/
│       │   ├── middleware/
│       │   │   ├── authenticate.js
│       │   │   ├── authorize.js
│       │   │   ├── validate.js
│       │   │   ├── rate-limit.js
│       │   │   └── error-handler.js
│       │   ├── socket/
│       │   │   ├── index.js
│       │   │   └── handlers/
│       │   ├── jobs/
│       │   │   ├── booking-expire.js
│       │   │   ├── tier-recalculate.js
│       │   │   ├── loyalty-expire.js
│       │   │   ├── escrow-disburse.js
│       │   │   └── index.js
│       │   ├── lib/
│       │   │   ├── db.js          ← Prisma Client instance
│       │   │   ├── redis.js       ← Redis client
│       │   │   ├── cloudinary.js
│       │   │   ├── resend.js
│       │   │   ├── sepay.js
│       │   │   └── socket.js
│       │   ├── config/
│       │   │   └── env.js
│       │   └── app.js
│       ├── prisma/
│       │   └── schema.prisma      ← Prisma schema (source of truth)
│       ├── jsconfig.json
│       └── package.json
│
├── packages/
│   ├── shared/               ← Constants, validation schemas, JSDoc type defs dùng chung
│   │   ├── src/
│   │   │   ├── schemas/
│   │   │   │   ├── user.js
│   │   │   │   ├── booking.js
│   │   │   │   ├── branch.js
│   │   │   │   ├── payment.js
│   │   │   │   └── index.js
│   │   │   ├── constants/
│   │   │   │   ├── booking-status.js
│   │   │   │   ├── user-roles.js
│   │   │   │   ├── tiers.js
│   │   │   │   └── index.js
│   │   │   ├── validation/
│   │   │   │   ├── auth.js
│   │   │   │   ├── booking.js
│   │   │   │   └── index.js
│   │   │   └── index.js
│   │   ├── jsconfig.json
│   │   └── package.json
│   │
│   └── ui/                   ← Shared UI components (optional)
│       ├── src/
│       │   ├── button.jsx
│       │   ├── input.jsx
│       │   ├── modal.jsx
│       │   └── index.js
│       └── package.json
│
├── docs/                     ← Tài liệu spec (thư mục này)
├── turbo.json
├── pnpm-workspace.yaml
├── package.json
├── .env.example
└── .gitignore
```

## Module Pattern (Backend)

Mỗi module trong `api/src/modules/` có cấu trúc:

```
modules/{name}/
├── {name}.controller.js    ← Request handlers
├── {name}.service.js       ← Business logic
├── {name}.routes.js        ← Express router + middleware
├── {name}.validation.js    ← Zod schemas
└── {name}.constants.js     ← Module-specific constants & enums
```

- **Controller**: Nhận request, gọi service, trả response. Không chứa business logic.
- **Service**: Business logic thuần, không biết về HTTP. Nhận params, trả data hoặc throw error. Dùng Prisma Client để truy vấn database.
- **Routes**: Khai báo routes, gắn middleware (auth, validate), map đến controller.
- **Validation**: Zod schemas cho body/params/query.

## Deployment

| Component | Platform | Ghi chú |
|-----------|----------|---------|
| `apps/web` | Vercel | Next.js optimized |
| `apps/owner` | Vercel | Next.js optimized |
| `apps/admin` | Vercel | Next.js optimized |
| `apps/api` | Railway hoặc Render | Express.js + Socket.io |
| PostgreSQL | Railway hoặc Render | Managed, auto-backup |
| Redis | Railway hoặc Upstash | Managed |

## Environment Variables

```bash
# Database
DATABASE_URL=postgresql://...

# Redis
REDIS_URL=redis://...

# Auth
JWT_ACCESS_SECRET=...
JWT_REFRESH_SECRET=...
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Google OAuth
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...

# SePay Payment Gateway
SEPAY_MERCHANT_ID=...
SEPAY_SECRET_KEY=...
SEPAY_ENV=sandbox

# Cloudinary
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...

# Resend
RESEND_API_KEY=...
RESEND_FROM_EMAIL=noreply@courtly.vn

# App
API_URL=http://localhost:3001
WEB_URL=http://localhost:3000
OWNER_URL=http://localhost:3002
ADMIN_URL=http://localhost:3003
```
