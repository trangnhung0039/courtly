# @courtly/admin — Admin Dashboard

## Overview

Giao diện quản trị: phê duyệt 3 lớp, quản lý users, cấu hình hệ thống Loyalty/Tier/phí, doanh thu, mã khuyến mãi.

## Commands

```bash
pnpm dev        # next dev -p 3003
pnpm build      # next build
pnpm start      # next start -p 3003
pnpm lint       # next lint
```

## Tech Stack

Giống `apps/web` — Next.js 15, React 19, Tailwind CSS 4, Zustand, Socket.io-client.

## Structure

```
src/
├── app/            ← App Router pages & layouts
├── components/     ← UI components riêng cho admin (tables, forms, charts)
├── hooks/          ← Custom React hooks
├── lib/            ← API client, auth helpers, utils
└── stores/         ← Zustand stores
```

## Pages (dự kiến)

| Route | Mô tả | BRD |
|-------|--------|-----|
| `/login` | Đăng nhập admin (email/password only, no OAuth) | — |
| `/dashboard` | Tổng quan: pending approvals, stats, revenue today | — |
| `/approvals/owners` | Phê duyệt chủ sân (Lớp 1) | AB_02 |
| `/approvals/owners/[id]` | Chi tiết hồ sơ xác minh | AB_02 |
| `/approvals/branches` | Phê duyệt cơ sở (Lớp 2) | AB_03 |
| `/approvals/branches/[id]` | Chi tiết cơ sở | AB_03 |
| `/approvals/banks` | Phê duyệt TK ngân hàng (Lớp 3) | AB_04 |
| `/users/customers` | Danh sách KH + booking | AB_01-1 |
| `/users/customers/[id]` | Chi tiết KH | AB_01-1 |
| `/users/owners` | Danh sách chủ sân | AB_01-3 |
| `/branches` | Quản lý cơ sở + đánh giá | AB_05-1 |
| `/branches/[id]` | Chi tiết + khóa/mở sân | AB_05-2 |
| `/reports` | Báo cáo vi phạm từ KH | — |
| `/revenue` | Doanh thu hệ thống + xuất Excel | AB_06 |
| `/config/loyalty` | Cấu hình Loyalty Points + Tier System | AB_07-1 |
| `/config/fees` | Cấu hình phí nền tảng | AB_08-1 |
| `/vouchers` | Tạo/quản lý mã KM hệ thống | AB_07-2 |
| `/rankings` | Điểm & hạng KH + CS, điều chỉnh điểm | AB_07-3 |
| `/income` | Thống kê thu nhập nền tảng | AB_08-2 |

## Design System

Tham khảo root `CLAUDE.md` > Design System cho đầy đủ tokens, component specs, shadow system, focus ring patterns. Font: Google Sans (local). Icons: Phosphor Icons (`@phosphor-icons/react`).

### Admin Dashboard Specific

- **Layout**: Sidebar (240px) + main content. Sidebar items có badge đỏ (`red`) cho pending counts
- **Data tables**: Sortable columns, search bar top (Input component), filter dropdowns, bulk actions
- **Approval cards**: Chi tiết hồ sơ + ảnh preview + Approve (Primary) / Reject (Secondary) buttons
- **Config forms**: Grouped settings, save button sticky bottom (Primary), feedback toast
- **Revenue charts**: Line chart doanh thu, bar chart so sánh, date range picker
- **Status indicators**: Colored dot + text (Green=Active, Yellow=Pending, Red=Rejected/Locked)

### Shared Component Specs (từ root CLAUDE.md)

- **Button**: 3 sizes (L=52px, M=48px, S=40px) × 3 variants (Primary, Secondary, Ghost). Shadow-xs cho secondary
- **Input**: h=48px, rounded=12px, 3-layer focus ring, error ring + warning icon
- **Cards**: border `grey-100` + shadow-md, rounded 16-24px
- **Section spacing**: 96px (desktop) / 40px (mobile)

## Conventions

- Giống `apps/web` — TypeScript, `@/*` path alias, Server Components mặc định
- Dashboard layout: sidebar với badge counts cho pending approvals
- Data tables: pagination, search, filter, sort
- Approval flows: xem chi tiết → approve/reject/request revision + lý do bắt buộc khi reject
- Config pages: form edit → save → hiệu lực ngay lập tức
- Admin không đăng ký qua UI — tạo bằng seed script (`pnpm --filter @courtly/api seed:admin`)
- Real-time: nhận `approval:badge` qua Socket.io để cập nhật pending counts

## API Integration

- Backend URL: `process.env.NEXT_PUBLIC_API_URL`
- Tất cả endpoints prefix: `/api/v1/admin/*`
- Require role ADMIN trên mọi request

## Badge System

Socket.io room `admin` nhận event `approval:badge`:
```json
{
  "owner_verifications": 3,
  "branch_approvals": 5,
  "bank_verifications": 2,
  "reports": 1
}
```

Hiển thị badge đỏ trên sidebar items tương ứng.

## Specs

- `docs/modules/admin/spec.md` — Tất cả admin endpoints, 3 lớp approval, config, revenue
- `docs/modules/notification/spec.md` — Badge system, Socket.io events
