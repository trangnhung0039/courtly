# @courtly/ui — Shared UI Components

## Overview

React components dùng chung giữa 3 frontend apps (web, owner, admin). Tailwind CSS cho styling.

## Usage

```tsx
import { Button, Input, Modal } from '@courtly/ui';
```

## Design System Reference

Tham khảo root `CLAUDE.md` > Design System cho đầy đủ tokens.

### Icons

- Dùng **Phosphor Icons** (`@phosphor-icons/react`) cho tất cả icons
- Peer dependency: component nhận icon qua `icon` prop (ReactNode), không import trực tiếp trong UI package
- Không dùng emoji, SVG inline, hay icon libraries khác

### Component Patterns (từ Figma — chi tiết đầy đủ ở root CLAUDE.md)

- **Button**: Props `size` (lg/md/sm), `variant` (primary/secondary/ghost), `loading`, `disabled`, `fullWidth`. Primary = bg `primary`, dark text. Secondary = white bg + border `grey-100` + shadow-xs. Ghost = white/15% + backdrop-blur + border white (dùng trên dark bg). Font: Bold.
- **Input**: Props `size` (normal/large), `label`, `hint`, `leftIcon`, `rightIcon`, `error`, `disabled`. Normal state: subtle box-shadow. Focus: 3-layer ring (primary/32%, white, primary). Error: 3-layer ring (red/24%, white, red). Disabled: bg `grey-50`, muted text.
- **Toggle**: Props `checked`, `disabled`. 36×24px, circle 16px. On: dark bg. Off: `grey-50` bg.
- **Radio**: Props `checked`, `disabled`. 24×24px hit, 16px circle. Selected: dark bg + 6px white inner dot.
- **Checkbox**: Props `checked`, `disabled`, `indeterminate`. 24×24px hit, 16px rounded-3px square. Selected: dark bg + white checkmark. Indeterminate: dark bg + minus icon.
- **Badge**: Status indicator. Green/Yellow/Red/Grey variants. Also category badge: bg tinted + colored text, h=24px, rounded=6px.
- **Card**: border `grey-100` + shadow-md, rounded 16-24px, padding 16-32px.
- **Modal**: Overlay backdrop, centered card, close button top-right.
- **FAQ/Accordion**: bg `grey-25`, border `grey-50`, collapsed rounded=12px / expanded rounded=16px, plus/minus icon toggle.

### Sizing Reference

| Component | Large | Medium | Small |
|-----------|-------|--------|-------|
| Button height | 52px | 48px | 40px |
| Button padding | 16px all | px=16 py=12 | px=16 py=12 |
| Button radius | 16px | 14px | 12px |
| Button font | 16px Bold | 16px Bold | 14px Bold |
| Input height | 48px (py=8px) | 48px (py=6px) | — |
| Input radius | 12px | 12px | — |

### Shadow Tokens

| Token | Value | Dùng cho |
|-------|-------|----------|
| `shadow-xs` | `0 1px 2px rgba(13,13,18,0.06)` | Button secondary |
| `shadow-sm` | `0 4px 8px -1px rgba(13,13,18,0.02)` | Blog cards |
| `shadow-md` | `0 4px 11px -1px rgba(10,10,10,0.04)` | Pricing, feature cards |
| `shadow-lg` | `0 8px 32px -1px rgba(0,0,0,0.06)` | Elevated overlays |

## Conventions

- Viết bằng JSX (`.jsx`), không TypeScript (components đơn giản)
- Styling: Tailwind CSS utility classes, hỗ trợ `className` prop để override
- Mỗi component là 1 file: `src/{component-name}.jsx`
- Export tất cả qua `src/index.js`
- Không chứa business logic, không gọi API, không dùng state management
- Stateless khi có thể, nhận data qua props
- Responsive: thiết kế mobile-first (≥360px)

## Khi nào thêm component vào đây

- Component dùng ở ≥2 apps (VD: Button, Input, Modal, Badge, Card, Table, Pagination)
- Component không chứa business logic cụ thể cho 1 app
- Nếu component chỉ dùng ở 1 app → để trong `apps/{app}/src/components/`

## Structure

```
src/
├── button.jsx
├── input.jsx
├── modal.jsx
├── ... (thêm khi cần)
└── index.js        ← Re-exports tất cả
```
