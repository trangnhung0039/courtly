# @courtly/owner — Owner App

## Overview

Giao diện cho chủ sân: xác minh danh tính, quản lý cơ sở/sân, tài chính, hạng & quyền lợi, thương hiệu, khuyến mãi.

## Commands

```bash
pnpm dev        # next dev -p 3002
pnpm build      # next build
pnpm start      # next start -p 3002
pnpm lint       # next lint
```

## Tech Stack

Giống `apps/web` — Next.js 15, React 19, Tailwind CSS 4, Zustand, Socket.io-client.

## Structure

```
src/
├── app/            ← App Router pages & layouts
├── components/     ← UI components riêng cho owner dashboard
├── hooks/          ← Custom React hooks
├── lib/            ← API client, auth helpers, utils
└── stores/         ← Zustand stores
```

## Pages (dự kiến)

| Route | Mô tả | BRD |
|-------|--------|-----|
| `/login` | Đăng nhập | OB_01 |
| `/register` | Đăng ký chủ sân | OB_02 |
| `/verification` | Wizard xác minh 4 bước (CCCD, ảnh sân) | OB_03 |
| `/verification/status` | Trạng thái hồ sơ | OB_03 |
| `/dashboard` | Tổng quan: booking mới, doanh thu, hạng | — |
| `/branches` | Danh sách cơ sở | OB_04 |
| `/branches/new` | Thêm cơ sở wizard 4 bước | OB_04-1 |
| `/branches/[id]` | Chi tiết + sửa cơ sở | OB_04 |
| `/branches/[id]/schedule` | Lịch sân grid (ngày/tuần) + bảo trì | OB_08 |
| `/finance` | Tổng quan tài chính | — |
| `/finance/bank` | Cài đặt TK ngân hàng | OB_06-1 |
| `/finance/report` | Báo cáo doanh thu + xuất Excel | OB_06-2 |
| `/finance/fees` | Gói phí + công cụ tính phí + nâng cấp | OB_06-3 |
| `/tier` | Hạng & quyền lợi (4 tabs) | OB_07-1 |
| `/branding` | Thương hiệu riêng (Elite only) | OB_07-2 |
| `/promotions` | Tạo/quản lý mã giảm giá (Premium+) | OB_07-3 |
| `/account` | Hồ sơ cá nhân | — |

## Design System

Tham khảo root `CLAUDE.md` > Design System cho đầy đủ tokens, component specs, shadow system, focus ring patterns. Font: Google Sans (local). Icons: Phosphor Icons (`@phosphor-icons/react`).

### Owner Dashboard Specific

- **Layout**: Sidebar (240px fixed) + main content area. Sidebar dark (`primary-dark`) hoặc white
- **Dashboard cards**: Stats cards với icon container (40px, rounded) + số liệu (H4 Bold) + trend indicator, rounded=16px, shadow-md
- **Data tables**: Header row bold, alternating row bg (white / `grey-25`), pagination bottom
- **Charts**: Line/bar chart, primary color palette
- **Form wizards**: Progress indicator top, step content center, navigation buttons bottom (Primary + Secondary)
- **Schedule grid**: Trục dọc = sân, trục ngang = giờ, phân màu theo status
- **Status badges**: Green (active), Yellow (pending), Red (rejected), Grey (disabled)

### Shared Component Specs (từ root CLAUDE.md)

- **Button**: 3 sizes (L=52px, M=48px, S=40px) × 3 variants (Primary, Secondary, Ghost). Shadow-xs cho secondary
- **Input**: h=48px, rounded=12px, 3-layer focus ring, error ring + warning icon
- **Cards**: border `grey-100` + shadow-md, rounded 16-24px
- **Section spacing**: 96px (desktop) / 40px (mobile)

## Conventions

- Giống `apps/web` — TypeScript, `@/*` path alias, Server Components mặc định
- Dashboard layout: sidebar navigation + main content
- Wizards (xác minh, thêm cơ sở): multi-step form với progress indicator
- Schedule grid: trục dọc = sân, trục ngang = khung giờ (06:00-22:00), phân màu theo status
- Gated features: kiểm tra owner tier trước khi hiển thị (Branding → Elite, Promotions → Premium+)
- File upload (CCCD, ảnh sân, banner): validate client-side trước, upload qua API → Cloudinary
- Real-time: nhận `booking:new` và `booking:cancelled` qua Socket.io

## API Integration

- Backend URL: `process.env.NEXT_PUBLIC_API_URL`
- Chủ yếu dùng `/api/v1/owner/*` endpoints + `/api/v1/branches/*`
- Owner phải có status ACTIVE (đã qua phê duyệt Lớp 1) để truy cập hầu hết tính năng
- PENDING_VERIFICATION: chỉ cho truy cập `/verification`

## Specs

- `docs/modules/auth/spec.md` — Auth flows (OB_01, OB_02)
- `docs/modules/owner/spec.md` — Verification, bank, finance, tier, branding, promotions
- `docs/modules/branch/spec.md` — Branch CRUD, court management, schedule
- `docs/modules/notification/spec.md` — Real-time booking notifications
