# Courtly — Hệ thống Đặt sân Cầu lông

## Tổng quan

Nền tảng đặt sân cầu lông trực tuyến kết nối người chơi và chủ sân. Hỗ trợ 3 loại hình đặt sân (theo giờ, sự kiện/nhóm, dài hạn), thanh toán qua VietQR và ví điện tử, hệ thống Loyalty Points cho khách hàng và Tier System 4 cấp cho chủ sân.

## Tech Stack

| Layer | Công nghệ |
|-------|-----------|
| Frontend (x3) | Next.js (App Router) |
| Backend API | Express.js (JavaScript) |
| Database | PostgreSQL |
| ORM | Prisma |
| Cache / Session / Pub-Sub | Redis |
| Real-time | Socket.io (Redis adapter) |
| File upload | Cloudinary |
| Map | Leaflet + OpenStreetMap |
| Email | Resend |
| Payment | PayOS |
| Auth | JWT + Google OAuth (NextAuth.js) |
| Job Queue | BullMQ (Redis) |
| Monorepo | pnpm workspaces + Turborepo |

## Cấu trúc tài liệu

### Architecture

- [system-overview.md](architecture/system-overview.md) — Kiến trúc tổng thể, monorepo, deployment
- [database-schema.md](architecture/database-schema.md) — Toàn bộ entity, quan hệ, indexes
- [api-conventions.md](architecture/api-conventions.md) — REST conventions, error format, middleware
- [infrastructure.md](architecture/infrastructure.md) — Redis, BullMQ jobs, security, NFR

### Module Specs

| Module | File | Use cases (BRD) |
|--------|------|-----------------|
| Auth | [modules/auth/spec.md](modules/auth/spec.md) | CB_01, CB_01-1, CB_02, OB_01, OB_01-1, OB_02 |
| User | [modules/user/spec.md](modules/user/spec.md) | CB_03-3 |
| Branch & Court | [modules/branch/spec.md](modules/branch/spec.md) | CB_04-01, CB_04-02, CB_05, OB_04, OB_04-1, OB_08 |
| Booking | [modules/booking/spec.md](modules/booking/spec.md) | CB_06, CB_07, CB_08 |
| Payment | [modules/payment/spec.md](modules/payment/spec.md) | CB_06-1, CB_06-2, CB_06-1-3 |
| Review & Report | [modules/review/spec.md](modules/review/spec.md) | CB_09, CB_10 |
| Loyalty & Tier (KH) | [modules/loyalty/spec.md](modules/loyalty/spec.md) | CB_03-1 |
| Owner | [modules/owner/spec.md](modules/owner/spec.md) | OB_03, OB_05, OB_06-1, OB_06-2, OB_06-3, OB_07-1, OB_07-2, OB_07-3 |
| Notification | [modules/notification/spec.md](modules/notification/spec.md) | OB_05 (và cross-module) |
| Admin | [modules/admin/spec.md](modules/admin/spec.md) | AB_01-1 → AB_08-2 |

## 3 Actors

| Role | App | Mô tả |
|------|-----|-------|
| `CUSTOMER` | `apps/web` | Đặt sân, thanh toán, đánh giá, loyalty |
| `OWNER` | `apps/owner` | Quản lý cơ sở/sân, tài chính, tier, thương hiệu |
| `ADMIN` | `apps/admin` | Phê duyệt 3 lớp, cấu hình hệ thống, quản lý user |
