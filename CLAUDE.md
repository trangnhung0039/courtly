# Courtly — Hệ thống Đặt sân Cầu lông

## Project

Monorepo gồm 3 Next.js frontends + 1 Express.js backend cho nền tảng đặt sân cầu lông trực tuyến tại Việt Nam. Kết nối người chơi (Customer), chủ sân (Owner), và quản trị viên (Admin).

## Monorepo Structure

- `apps/web` — Next.js, Customer app (:3000)
- `apps/owner` — Next.js, Owner app (:3002)
- `apps/admin` — Next.js, Admin app (:3003)
- `apps/api` — Express.js backend (:3001)
- `packages/shared` — Constants, Zod schemas, validation dùng chung
- `packages/ui` — Shared UI components
- `docs/` — Spec chi tiết cho mọi module

## Commands

```bash
pnpm dev              # Docker + Prisma + tất cả apps
pnpm dev:apps         # Chỉ apps (docker đã bật)
pnpm dev:api          # Chỉ backend
pnpm dev:web          # Chỉ customer frontend
pnpm build            # Build tất cả
pnpm lint             # Lint tất cả
pnpm docker:up        # Bật PostgreSQL + Redis
pnpm docker:down      # Tắt docker
pnpm docker:reset     # Xóa sạch data
```

## Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, Tailwind CSS 4, Zustand, Socket.io-client
- **Backend**: Express.js (JavaScript, ESM), Prisma, Socket.io, BullMQ, Zod
- **Infra**: PostgreSQL 16, Redis 7, Docker Compose
- **Services**: SePay (thanh toán), Cloudinary (ảnh), Resend (email), Mapbox (bản đồ web khách)

## Conventions

- Backend viết JavaScript (ESM, `"type": "module"`), KHÔNG dùng TypeScript
- Frontend viết TypeScript (Next.js mặc định)
- Import dùng đường dẫn tuyệt đối: `@/*` map đến `src/*`
- Validation dùng Zod schemas từ `@courtly/shared`
- Constants/enums dùng từ `@courtly/shared/constants`
- API response format: `{ data, meta? }` cho success, `{ error: { code, message, details? } }` cho error
- Prisma là source of truth cho database schema — sửa `schema.prisma` trước, rồi `db:push` hoặc `db:migrate`

## Design System (dựa trên Zippay Fintech UI Kit)

Figma reference: `Zippay - Fintech - Web Templates UI Kit`

### Typography

- **Font chính**: Google Sans (local, `packages/font/`)
  - Variable font: hỗ trợ weight 100-900, optical size, grade
  - Headings: Google Sans Bold (700), letter-spacing -2%
  - Body: Google Sans Regular (400) / Medium (500) / SemiBold (600)
  - **Hỗ trợ 100% tiếng Việt** — không cần fallback font
  - Font stack: `'Google Sans', system-ui, sans-serif`
  - Static fonts có sẵn tại `packages/font/static/` (Regular, Medium, SemiBold, Bold + Italic)
- **Scale**: H1=68px, H2=52px, H3=48px, H4=40px, H5=32px, H6=24px
- **Body**: Large=18px, Medium=16px, Small=14px, XSmall=12px
- **Line height**: Headings 1.25, Body 1.55-1.6

### Color Palette

Palette gốc: [colorhunt.co/palette/0f28541c4d8d4988c4bde8f5](https://colorhunt.co/palette/0f28541c4d8d4988c4bde8f5)

| Token | Hex | Dùng cho |
|-------|-----|----------|
| `primary` | `#4988C4` | Button primary, accent, links, focus ring |
| `primary-pressed` | `#1C4D8D` | Button hover/active |
| `primary-dark` | `#0F2854` | Dark background (footer, CTA, nav dark) |
| `primary-light` | `#BDE8F5` | Highlight, active slots, badges nhẹ |
| `grey-900` | `#0F2854` | Text chính (navy) |
| `grey-700` | `#1C4D8D` | Border dark, headings phụ |
| `grey-500` | `#4A6A8A` | Text phụ |
| `grey-400` | `#7393B0` | Label, hint text, placeholder |
| `grey-300` | `#A3BFDB` | Disabled text |
| `grey-100` | `#D6E6F2` | Border |
| `grey-50` | `#EAF3FA` | Background subtle |
| `grey-25` | `#F4F9FD` | Background light |
| `white` | `#FFFFFF` | Background chính |
| `red` | `#DF1C41` | Error |
| `red-light` | `#FFF0F3` | Error background |

### Spacing & Layout

- **Grid**: 8px base unit
- **Content max-width**: 1200px (trong viewport 1440px)
- **Padding**: Desktop 120px horizontal, Mobile 24px
- **Gap scale**: 8, 12, 16, 20, 24, 32, 40, 56, 80, 96px
- **Border radius**: sm=12px, md=16px, lg=24px, xl=32px

### Icons

- **Library**: [Phosphor Icons](https://phosphoricons.com/) — dùng cho toàn bộ project
- **Package**: `@phosphor-icons/react` (frontend), CDN cho HTML demo
- **Style mặc định**: Regular weight, 20px cho inline, 24px cho standalone
- **Naming**: `<MapPin />`, `<MagnifyingGlass />`, `<Calendar />`, `<CreditCard />`...
- **Không dùng**: emoji icons, system icons, hay icon libraries khác

### Shadow System

| Token | Value | Dùng cho |
|-------|-------|----------|
| `shadow-xs` | `0 1px 2px rgba(13,13,18,0.06)` | Button secondary default |
| `shadow-sm` | `0 4px 8px -1px rgba(13,13,18,0.02)` | Blog cards, subtle cards |
| `shadow-md` | `0 4px 11px -1px rgba(10,10,10,0.04)` | Pricing, feature cards |
| `shadow-lg` | `0 8px 32px -1px rgba(0,0,0,0.06)` | Elevated cards, overlays |

### Glassmorphism

Frosted glass effect dùng cho các overlay/floating UI elements. Kết hợp semi-transparent background + backdrop-blur + border trắng mờ.

| Component | Background | Blur | Border | Ghi chú |
|-----------|-----------|------|--------|---------|
| Header (fixed) | `bg-white/70` | `backdrop-blur-xl` | `border-white/20` | Cho phép content phía sau mờ xuyên qua |
| Sidebar (fixed) | `bg-white/70` | `backdrop-blur-xl` | `border-white/20` | Giống header |
| Bottom nav (floating) | `bg-white/60` | `backdrop-blur-xl` | `border-white/30` | Trong hơn vì floating, thêm inset shadow trắng |
| Dropdown/Popover | `bg-white/80` | `backdrop-blur-xl` | `border-white/30` | Đục hơn để đọc text rõ |
| Tooltip | `bg-grey-900/80` | `backdrop-blur-md` | — | Dark glass cho contrast |

**Quy tắc:**
- Chỉ dùng glassmorphism cho **floating/overlay elements** (header, sidebar, nav, dropdown, tooltip, modal)
- **Không dùng** cho content cards, forms, sections — giữ `bg-white` solid
- Luôn kèm `shadow-lg` hoặc custom shadow để tạo chiều sâu
- Animation mở/đóng: `scale-95 → scale-100` + `opacity-0 → opacity-100` + `translate-y` (duration 150ms)

### Focus Ring System (Input)

- **Normal**: `box-shadow: 0 0 0 1px rgba(9,25,72,0.13), 0 1px 2px rgba(18,55,105,0.08)`
- **Hover**: `box-shadow: 0 0 0 1px rgba(9,25,72,0.16), 0 1px 2px rgba(9,25,72,0.16)`
- **Focus**: 3-layer ring — `0 0 0 3px primary/32%, 0 0 0 2px white, 0 0 0 1px primary`
- **Error**: 3-layer ring — `0 0 0 3px red/24%, 0 0 0 2px white, 0 0 0 1px red`
- **Disabled**: No shadow, `bg=grey-50`

### Components

#### Button

| Size | Height | Padding | Radius | Font |
|------|--------|---------|--------|------|
| Large | 52px | 16px all | 16px | 16px Bold |
| Medium | 48px | 12px-16px | 14px | 16px Bold |
| Small | 40px | 12px-16px | 12px | 14px Bold |

- **Primary**: bg=`primary`, text=dark → Pressed: bg=`primary-pressed`, text=white → Disabled: bg=`grey-25`, text=`grey-100`
- **Secondary**: bg=white, border `grey-100`, shadow-xs → Pressed: bg=`grey-50`, border dark → Disabled: border `grey-50`, text=`grey-300`
- **Ghost** (dùng trên dark bg): `backdrop-blur-[2px] bg-white/15% border-white` — cho CTA sections
- **Loading**: Spinner icon thay text, cùng bg với Default
- **Full-width**: Trên mobile, buttons luôn `w-full`

#### Input

- **Structure**: Label (Medium 14px, `grey-400`) → Input box (h=48px, rounded=12px, px=12px) → Hint text (Regular 12px, `grey-400`)
- **2 sizes**: Normal (py=6px), Large (py=8px)
- **6 states**: Normal, Hover, Focus, Filled, Error, Disabled
- **Supports**: Left icon + Right icon (20px) + Placeholder text (Regular 16px)
- **Error hint**: Warning icon 16px + error text `red` (12px)
- **Disabled**: bg=`grey-50`, muted text `grey-300`

#### Toggle

- **Size**: 36×24px, circle button 16px
- **On**: bg=dark (`#0D0D12`), **Off**: bg=`grey-50` (`#EEEFF2`)
- **States**: Default, Hover (slightly darker), Focus (ring), Disabled (border only)

#### Radio/Checkbox

- **Size**: 24×24px outer, 16px inner shape
- **Radio**: Circle (rounded-full), **Checkbox**: Square (rounded=3px)
- **Selected**: bg=dark, white inner (6px dot for radio, checkmark for checkbox)
- **Focus ring**: Purple-accent multi-layer shadow
- **Checkbox extra**: Indeterminate state (minus icon)

#### Navigation

- **Desktop** (1440px): px=40px, py=24px, border-bottom `grey-50`
  - Left: Logo icon + Brand name (Bold 20px), `flex-1`
  - Center: Menu items (Medium 14px, gap=24px) — dropdowns có chevron-down 16px
  - Right: Sign In (Secondary Small) + Get Started (Primary Small), gap=12px
- **Mobile** (375px): h=64px, px=24px, py=20px
  - Left: Logo, Right: Hamburger icon (24px)

#### Footer

- **V1 Dark**: bg=`primary-dark`, px=80px/24px, py=88px/40px
  - Top: Logo + description (white/50%) + social icons (32px, bg white/10%, rounded=8px)
  - Menu: 4 columns — Category header (Medium, white/50%) + items (Regular, white), gap=16px
  - Bottom: Policy links centered (Regular 16px)
  - Mobile: 2×2 grid cho menu columns

- **V2 Light**: bg=white, px=80px/16px, py=56px/40px
  - Top row: Logo left + Social icon buttons (40px, bg `grey-25`, rounded=10px) right
  - Menu: 5 columns — Category (Medium, dark) + items (Regular, `grey-400`), gap=16px
  - Divider line
  - Bottom: Copyright (Regular 16px, `grey-500`) left + Locale selector right
  - Mobile: 2×2 grid, locale dropdown full-width

#### CTA Section

- **V1 Full-width**: bg=`primary-dark`, py=104px/40px, full viewport width
  - Decorative circle pattern overlay (opacity 15%)
  - Content centered: H2 (max-w=637px) + description (max-w=770px, Regular 18px)
  - Buttons: Primary + Ghost, gap=16px
  - Mobile: buttons stack vertically, full-width

- **V2 Rounded**: Nested trong 80px padding, same dark bg, rounded=24px
  - Same content structure, mobile buttons stack full-width

#### Pricing Card

- **Size**: ~321px component / 384px in grid, rounded=24px, p=8px outer
- **Structure**: Icon container (40px) → Title (Bold 18px) + Description (Regular 16px) → Dashed divider → Price (H4 Bold 40px) + "/Per Month" → CTA Button (Medium) → Footer features
- **Default**: White bg, shadow-md
- **Pro**: Dark green bg (`primary-dark`), white text, secondary text opacity 60%
- **Footer**: bg `grey-25`/white-5%, border `grey-50`, rounded-bl/br=20px rounded-tl/tr=12px
- **Features list**: Regular 14px, gap=8px

#### FAQ Accordion

- **Container**: bg=`grey-25`, border `grey-50`, px=24px, py=20px
- **Collapsed**: rounded=12px, Question (Bold 18px) + Plus icon (20px), flex row justify-between
- **Expanded**: rounded=16px, Question + Minus icon → Answer (Regular 16px, `grey-500`)
- **Gap**: 8px giữa các items

#### Feature Card

- **Type 1 — Illustration + Text**: rounded=16px, border `grey-100`, p=16px, shadow-md
  - Illustration: h=300px(desktop)/150px(mobile), bg=`grey-25`, rounded=12px
  - Text: p=16px, H6 Bold 24px + Body Regular 16px (`grey-400`)
  - Desktop: w=588px, Mobile: w=327px

- **Type 2 — Bento Grid** (alternating widths):
  - Row 1: 676px + 500px, Row 2: 500px + 676px, gap=24px
  - Mỗi card có illustration + heading + description

- **Type 3 — Mini Feature** (trong Features Section 2):
  - Icon (40px container, rounded) + Heading (H6) + Description
  - Grid 2×2, mỗi card 276px, gap=16px

#### Blog Card

- **Large Desktop**: w=1200px, horizontal (content left + image right 520px), rounded=24px, p=24px
- **Large Mobile**: w=327px, vertical stack, rounded=16px, p=20px, image h=200px
- **Normal Desktop**: w=588px, vertical, h=300px, p=32px, rounded=24px
- **Normal Mobile**: w=327px, vertical, rounded=16px, p=20px
- **Badge**: bg `#F6F5FF`, text `#A199FF`, rounded=6px, h=24px, XSmall Medium
- **CTA**: "Read More" secondary button with arrow-right icon

#### Customer Review Card

- **Size**: 384px × 305px (in grid)
- **Structure**: Stars row (5× star icons 20px, gap=2px) + Rating text → Quote (Regular 16px, ~140px height) → Avatar (44px circle) + Name (Bold) + Title (Regular, `grey-400`)
- **Grid**: 3×2 on desktop, single column on mobile, gap=24px

### UX Patterns

#### Responsive Breakpoints

- **Desktop**: 1440px viewport, 1200px content (120px padding)
- **Mobile**: 375px viewport, 327px content (24px padding)
- **Mọi section** đều có cả 2 variant, thiết kế mobile-first

#### Page Section Pattern

Mỗi section trên homepage follow cùng pattern:
1. **Label badge** (optional): XSmall Medium, colored bg, rounded=6px, h=24px
2. **Heading**: H2/H3 Bold centered, tracking -2%, max-w ~616px
3. **Description**: Body Medium Regular, `grey-500`, max-w ~770px
4. **Content**: Cách heading ~80px, chứa cards/components
5. **Section spacing**: py=96px (desktop) / py=40-64px (mobile)

#### Homepage Desktop Layout (1440px)

| # | Section | Height | Nội dung |
|---|---------|--------|----------|
| 1 | Nav | 120px | 24px top + Navigation (72px) |
| 2 | Hero | 868px | H1 centered (max-w=792px) + description + dual buttons + floating illustrations (invoice, spending chart, credit card, stats) |
| 3 | Social Proof | 368px | Description + 5 partner logos (dividers between) + "See All Brands" link |
| 4 | Features 1 | 1240px | Label + H2 + Description + 2×2 Feature Card bento grid (alternating 676/500px) |
| 5 | Features 2 | 759px | Left: Label + H3 + Description + 2×2 mini cards / Right: Phone mockups illustration |
| 6 | Pricing | 1009px | Label + H2 + Description + 3 Pricing cards (384px each, gap=24px) |
| 7 | Reviews | 1181px | Label + H2 + Description + 3×2 review grid (384px, gap=24px) + "See All" link |
| 8 | CTA | 538px | CTA V2 component, 80px outer padding |
| 9 | Footer | 742px | Footer V2 Light |

#### Homepage Mobile Responsive (375px)

- Nav: h=64px, logo + hamburger only
- Hero: Text stack vertically, no floating illustrations, buttons full-width stacked
- Feature cards: Single column 327px
- Pricing cards: Single column, vertically stacked
- Reviews: Single column
- CTA buttons: Full-width, stacked vertically
- Footer menu: 2×2 column grid

#### Dashboard/Pricing Page Layout

- Pricing cards top → Trust badges (partner logos) → Comparison table (rows with check/cross per plan) → FAQ accordion → CTA → Footer

#### Visual Hierarchy Rules

- **Centered**: Hero sections, CTA, pricing headings
- **Left-aligned**: Feature descriptions, form labels, footer content
- **Heading → Description → CTA**: Luôn follow thứ tự này
- **Section separation**: Không dùng divider line giữa sections, dùng spacing + bg color thay đổi

#### Interaction States (mọi interactive element)

- Default → Hover → Focus → Pressed → Disabled
- **Focus ring**: 3-layer box-shadow (color/32%, white, color)
- **Transitions**: Smooth cho color/shadow changes

#### Error Handling UX

- **Inline error**: Warning icon (16px) + error text (`red`, 12px) ngay dưới input
- **Error ring**: 3-layer red box-shadow thay focus ring
- **Form validation**: Hiển thị error ngay khi blur, không đợi submit

#### Loading States

- **Button**: Spinner thay text, giữ nguyên size và bg
- **Content**: Skeleton loading cho cards, sections
- **Progressive**: Load critical content trước (nav, hero), lazy load sections bên dưới

#### Consistency Rules

- Cùng border-radius scale xuyên suốt (12, 14, 16, 24, 32px)
- Cùng shadow tokens cho cùng loại component
- Cùng spacing scale (8px base unit)
- Cards luôn có border `grey-100` + shadow-md
- Dark sections (footer, CTA) luôn dùng `primary-dark` bg

### Figma Reference URLs

- Typography: `node-id=601-54385`
- Colors: `node-id=601-53992`
- Buttons: `node-id=167-3171`
- Forms & Displays: `node-id=167-3293`
- Cards: `node-id=167-4047`
- Navigation/Footer/CTA: `node-id=171-56853`
- Logo Integration: `node-id=162-54512`
- Icons: `node-id=171-57809`
- Homepage Desktop: `node-id=2101-8671`
- Homepage Mobile: `node-id=2101-8670`
- Dashboard: `node-id=108-44332`

## Spec Documents

Đọc `docs/` trước khi code bất kỳ module nào:
- `docs/architecture/` — System overview, DB schema, API conventions, infrastructure
- `docs/modules/{name}/spec.md` — Spec chi tiết cho từng module (endpoints, validation, business logic)

## Learning Docs

Sau khi hoàn thành mỗi module/feature, **tự động tạo hoặc cập nhật** file hướng dẫn trong `docs/learning/`:

- Đối tượng: người không có background IT (không biết lập trình)
- Ngôn ngữ: tiếng Việt, dùng ví dụ thực tế (cửa hàng, bảo vệ, nhà hàng...)
- Mỗi file giải thích: tính năng làm gì, vì sao code như vậy, luồng hoạt động từng bước, thuật ngữ kỹ thuật khi gặp
- Format: Markdown, có diagram ASCII khi cần, có bảng so sánh tradeoff
- Đánh số file theo thứ tự: `01-tong-quan-du-an.md`, `02-auth-module.md`...
- Cập nhật `docs/learning/README.md` (mục lục) khi thêm file mới
- **Không cần hỏi** — tự làm sau khi code xong module

## Vietnamese Context

- Hệ thống phục vụ thị trường Việt Nam
- Thanh toán qua VietQR + ví điện tử (MoMo, ZaloPay, VNPay, ShopeePay)
- SĐT format: `0[3-9]XXXXXXXX` (10-11 số)
- Tiền tệ: VNĐ, giá lưu dạng INT (không dùng decimal)
- Error messages hiển thị bằng tiếng Việt
