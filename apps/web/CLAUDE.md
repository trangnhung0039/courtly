# @courtly/web — Customer App

## Overview

Giao diện cho khách hàng: tìm sân, đặt sân, thanh toán, đánh giá, quản lý điểm tích lũy.

## Commands

```bash
pnpm dev        # next dev -p 3000
pnpm build      # next build
pnpm start      # next start -p 3000
pnpm lint       # next lint
```

## Tech Stack

- Next.js 15 (App Router, TypeScript)
- React 19
- Tailwind CSS 4
- Zustand (client state)
- Socket.io-client (real-time)
- `@courtly/shared` (constants, validation)
- `@courtly/ui` (shared components)

## Structure

```
src/
├── app/            ← App Router pages & layouts
├── components/     ← UI components riêng cho customer
├── hooks/          ← Custom React hooks
├── lib/            ← API client, auth helpers, utils
└── stores/         ← Zustand stores
```

## Pages (dự kiến)

| Route | Mô tả | BRD |
|-------|--------|-----|
| `/` | Trang chủ, danh sách cơ sở nổi bật | CB_05 |
| `/login` | Đăng nhập (email + Google OAuth) | CB_01 |
| `/register` | Đăng ký | CB_02 |
| `/forgot-password` | Quên mật khẩu (OTP) | CB_01-1 |
| `/branches` | Tìm kiếm cơ sở: danh sách + bộ lọc; `?view=map` = bản đồ (Mapbox) | CB_04-01, CB_04-02 |
| `/branches/[id]` | Chi tiết cơ sở + sân + đánh giá | CB_05 |
| `/booking/[branchId]` | Wizard đặt sân 3 bước | CB_06 |
| `/booking/[id]/payment` | Thanh toán SePay (POST form → checkout/init) | CB_06-1 |
| `/booking/[id]/success` | Xác nhận thành công | — |
| `/history` | Lịch sử đặt sân (tabs: sắp tới/hoàn thành/đã hủy) | CB_07 |
| `/history/[id]` | Chi tiết booking | CB_07 |
| `/account` | Hồ sơ cá nhân | CB_03-3 |
| `/account/points` | Điểm tích lũy + lịch sử | CB_03-1 |
| `/account/reputation` | Điểm uy tín + badges | CB_03-1 |

## Conventions

- TypeScript cho tất cả frontend code
- Import path alias: `@/*` → `src/*`
- Server Components mặc định, `"use client"` khi cần interactivity
- API calls qua fetch wrapper trong `src/lib/api.js`
- Auth state: JWT access token trong memory, refresh qua httpOnly cookie
- Socket.io connect khi user đã đăng nhập, join rooms theo context (court schedule, notifications)
- Validation dùng schemas từ `@courtly/shared/validation` (share với backend)
- Constants/enums dùng từ `@courtly/shared/constants`
- Bản đồ: Mapbox GL (`mapbox-gl`), cluster tích hợp GeoJSON; token `NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN` (pk.*) trong `apps/web/.env.local`. Component bản đồ chỉ tải client qua `next/dynamic` (`ssr: false`)
- Responsive: hỗ trợ ≥360px (mobile first)

## Design System

Tham khảo root `CLAUDE.md` > Design System cho đầy đủ tokens. Tóm tắt:

- **Font**: Google Sans (local, `packages/font/`). Bold cho headings, Regular/Medium cho body. Hỗ trợ 100% tiếng Việt
- **Icons**: Phosphor Icons (`@phosphor-icons/react`), Regular 20px, không dùng emoji/system icons
- **Primary color**: `#4988C4` (blue), pressed `#1C4D8D`, dark `#0F2854`
- **Layout**: max-width 1200px, padding desktop 120px / mobile 24px
- **Border radius**: 12px (buttons/inputs sm), 14px (buttons md), 16px (buttons lg, cards medium), 24px (cards large, CTA)
- **Shadow scale**: xs (buttons) → sm (blog cards) → md (pricing/feature cards) → lg (overlays)

### Component Patterns

- **Button**: Primary (bg primary, dark text) + Secondary (white, border, shadow-xs) + Ghost (white/15%, backdrop-blur, for dark bg). 3 sizes: Large 52px, Medium 48px, Small 40px. Loading = spinner, Disabled = muted
- **Input**: Label (Medium 14px) → Input box (h=48px, rounded=12px) → Hint (Regular 12px). Focus ring: 3-layer box-shadow. Error: red ring + warning icon
- **Navigation**: Desktop = Logo left + Menu center (Medium 14px, dropdowns) + Actions right (Sign In secondary + Get Started primary). Mobile = Logo + hamburger
- **Cards**: border `grey-100` + shadow-md, padding 16-32px, rounded 16-24px
- **States**: Mọi interactive element: Default → Hover → Focus → Pressed → Disabled

### Page Layout Patterns

- **Section pattern**: Label badge → Heading (H2 centered) → Description → Content, py=96px desktop / 40px mobile
- **Homepage flow**: Nav → Hero (centered H1 + dual buttons + floating illustrations) → Social Proof → Features (bento grid) → Features detail (text left + phone mockups right) → Pricing (3 cards) → Reviews (3×2 grid) → CTA → Footer
- **Mobile responsive**: Single column, full-width buttons stacked, 327px content, no floating illustrations
- **Footer**: V1 dark multi-column / V2 light multi-column with divider
- **CTA Section**: Dark bg, centered text, Primary + Ghost buttons

## API Integration

- Backend URL: `process.env.NEXT_PUBLIC_API_URL` (default `http://localhost:3001`)
- Prefix: `/api/v1/`
- Auth header: `Authorization: Bearer {accessToken}`
- Error handling: parse `{ error: { code, message } }` → hiển thị message tiếng Việt

## Real-time

- Socket.io connect với access token
- Join `court:{courtId}` khi xem schedule → nhận `court:schedule_update`
- Join `user:{userId}` khi đăng nhập → nhận `notification:new`, `payment:confirmed`

## Specs

- `docs/modules/auth/spec.md` — Auth flows
- `docs/modules/branch/spec.md` — Search, map, detail
- `docs/modules/booking/spec.md` — Booking wizard, 3 loại hình
- `docs/modules/payment/spec.md` — Thanh toán, voucher, điểm
- `docs/modules/review/spec.md` — Đánh giá, báo cáo
- `docs/modules/loyalty/spec.md` — Điểm, hạng, uy tín
- `docs/modules/user/spec.md` — Profile
