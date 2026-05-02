# 4. Frontend Layout — Header, Sidebar, Bottom Nav

## Layout là gì?

**Layout** = khung bố cục chung cho tất cả các trang. Giống như tòa nhà có khung xương (cột, tường, mái) — mỗi phòng bên trong có nội dung khác nhau, nhưng khung ngoài giống nhau.

Trong Courtly, layout gồm:
- **Header** (thanh trên cùng) — logo + menu người dùng
- **Sidebar** (thanh bên trái, desktop) — menu điều hướng
- **Bottom Nav** (thanh dưới cùng, mobile) — menu dạng tab
- **Content area** (vùng nội dung) — thay đổi theo từng trang

```
Desktop:                          Mobile:
┌──────────────────────────┐     ┌─────────────┐
│         HEADER           │     │   HEADER    │
├─────┬────────────────────┤     ├─────────────┤
│     │                    │     │             │
│ S   │    CONTENT         │     │   CONTENT   │
│ I   │                    │     │             │
│ D   │                    │     │             │
│ E   │                    │     │             │
│ B   │                    │     ├─────────────┤
│ A   │                    │     │ BOTTOM NAV  │
│ R   │                    │     └─────────────┘
└─────┴────────────────────┘
```

## Route Groups trong Next.js

```
app/
├── (auth)/          ← Nhóm trang xác thực (login, register...)
│   ├── layout.tsx   ← Layout tối, không header/sidebar
│   ├── login/
│   └── register/
├── (main)/          ← Nhóm trang chính (sau đăng nhập)
│   ├── layout.tsx   ← Layout có header + sidebar + bottom nav
│   └── account/
└── page.tsx         ← Trang chủ /
```

Dấu ngoặc `()` = **route group**. Không ảnh hưởng URL:
- `(auth)/login/page.tsx` → URL vẫn là `/login` (không phải `/auth/login`)
- `(main)/account/page.tsx` → URL vẫn là `/account`

Mỗi group có layout riêng:
- `(auth)/layout.tsx` = nền tối, viền sáng, không menu → phù hợp cho trang login
- `(main)/layout.tsx` = có header, sidebar, bottom nav → phù hợp cho trang sau đăng nhập

## Header Component

### Chức năng
- Hiện logo "Courtly" (bấm → về trang chủ)
- Hiện avatar + tên người dùng
- Dropdown menu: Hồ sơ, Đổi mật khẩu, Đăng xuất

### Glassmorphism — Hiệu ứng kính mờ

```css
bg-white/70          → Nền trắng, độ trong suốt 70% (nhìn xuyên qua)
backdrop-blur-xl     → Làm mờ nội dung phía sau (hiệu ứng kính mờ)
border-white/20      → Viền trắng mờ 20%
```

Tại sao dùng glassmorphism?
- **Đẹp, hiện đại** — xu hướng thiết kế từ iOS/macOS
- **Tạo chiều sâu** — người dùng cảm nhận header "nổi" trên content
- **Không che hoàn toàn** — khi scroll, vẫn thấy mờ mờ content phía sau

### Dropdown Animation

Thay vì hiện/ẩn đột ngột, dropdown mở từ từ:

```
Đóng:  opacity: 0,  scale: 95%,  dịch lên 4px     (ẩn)
    ↓  transition 150ms
Mở:    opacity: 100%, scale: 100%, dịch về 0         (hiện)
```

**Tại sao animate?** Não người xử lý chuyển động tốt hơn thay đổi đột ngột. Animation giúp người dùng hiểu "cái này từ đâu ra" thay vì "bỗng xuất hiện".

### Click Outside to Close

```javascript
// Lắng nghe click trên toàn trang
document.addEventListener('mousedown', handleClick);

// Nếu click NGOÀI menu → đóng menu
if (!menuRef.current.contains(e.target)) {
  close();
}
```

Trải nghiệm tự nhiên: bấm vào bất kỳ đâu ngoài menu → menu tự đóng. Không cần tìm nút X.

## Sidebar Component

### Desktop: Thanh bên trái

Chứa 2 nhóm menu:
- **Chính**: Trang chủ, Tìm sân, Lịch sử đặt sân
- **Tài khoản**: Hồ sơ, Điểm tích lũy, Uy tín

### Active State — Biết mình đang ở đâu

```
/account         → "Hồ sơ cá nhân" sáng lên (màu primary, icon filled)
/account/points  → "Điểm tích lũy" sáng lên
/branches        → "Tìm sân" sáng lên
```

Dùng `usePathname()` để biết URL hiện tại → so sánh với href của menu item.

### Collapsible — Thu gọn/Mở rộng

```
Mở rộng (240px):          Thu gọn (68px):
┌──────────────────┐      ┌──────┐
│ 🏠 Trang chủ     │      │  🏠  │  ← hover hiện tooltip "Trang chủ"
│ 🔍 Tìm sân      │      │  🔍  │
│ 🕐 Lịch sử      │      │  🕐  │
│                  │      │      │
│ 👤 Hồ sơ        │      │  👤  │
│ ⭐ Điểm tích lũy │      │  ⭐  │
│ 🛡️ Uy tín       │      │  🛡️  │
│                  │      │      │
│ ◀ Thu gọn       │      │  ▶   │
└──────────────────┘      └──────┘
```

**Zustand store** (`sidebar-store.ts`) lưu trạng thái collapsed:
- Sidebar đọc state → hiện icon only hoặc icon + text
- Layout đọc state → điều chỉnh margin-left content area
- 2 component khác nhau "nói chuyện" qua store chung

### Transition mượt

Text không biến mất đột ngột mà **fade out + co lại**:

```css
/* Mở rộng */
opacity: 100%, width: auto     → thấy text

/* Thu gọn */
opacity: 0%, width: 0          → text mờ dần rồi biến mất
```

Cả sidebar width cũng transition: `transition-[width] duration-200`

## Bottom Nav — Mobile

### Tại sao mobile dùng bottom nav thay vì sidebar?

- Màn hình nhỏ → sidebar chiếm quá nhiều diện tích
- Ngón tay cái dễ chạm **phía dưới** màn hình hơn phía trên
- Giống pattern quen thuộc: Instagram, Facebook, Grab đều dùng bottom nav

### Floating Pill Style

```
Thay vì:                      Dùng:
┌────────────────────┐       ╭──────────────────╮
│ 🏠  🔍  🕐  👤    │       │  🏠  🔍  🕐  👤  │  ← bo tròn, nổi, có bóng
└────────────────────┘       ╰──────────────────╯
```

```css
fixed bottom-4 left-4 right-4   → cách mép 16px (không dính sát cạnh)
rounded-2xl                      → bo tròn 16px
backdrop-blur-xl bg-white/60     → glassmorphism
shadow-[...]                     → bóng đổ tạo hiệu ứng "nổi"
```

### Active Tab Indicator

Tab đang chọn:
- Icon chuyển sang kiểu **filled** (đặc) thay vì **regular** (nét)
- Màu primary (xanh)
- Có **pill background** (hình viên thuốc) bao quanh icon

```javascript
weight={active ? 'fill' : 'regular'}  // Phosphor Icons hỗ trợ 2 style
```

## Responsive Design — Desktop vs Mobile

**Breakpoint**: `md` = 768px

```css
/* Chỉ hiện trên desktop (≥768px) */
hidden md:flex     → ẩn mặc định, hiện khi ≥768px

/* Chỉ hiện trên mobile (<768px) */
md:hidden          → hiện mặc định, ẩn khi ≥768px
```

| Thành phần | < 768px (Mobile) | ≥ 768px (Desktop) |
|-----------|------------------|-------------------|
| Header | h=56px | h=64px |
| Sidebar | Ẩn | Hiện (68px hoặc 240px) |
| Bottom Nav | Hiện (floating) | Ẩn |
| Content padding-bottom | 80px (tránh bị nav che) | 0 |

## Custom DatePicker — Tại sao không dùng `<input type="date">`?

### Vấn đề với input date mặc định:

1. **Mỗi trình duyệt hiển thị khác nhau** — Chrome khác Safari khác Firefox
2. **Không thể tùy chỉnh giao diện** — muốn bo tròn, đổi màu, thêm icon? Không được
3. **Format cố định** — Chrome hiện MM/DD/YYYY (kiểu Mỹ), người Việt quen DD/MM/YYYY

### Custom DatePicker giải quyết:

- Giao diện đồng nhất trên mọi trình duyệt
- Glassmorphism popup phù hợp design system
- Format DD/MM/YYYY (Việt Nam)
- Weekday headers tiếng Việt (T2, T3... CN)
- Nút "Hôm nay" nhanh
- Animation mở/đóng giống dropdown

## Tổng kết — Tại sao cần layout chung?

1. **Nhất quán** — mọi trang trông giống nhau về khung, menu, branding
2. **DRY** (Don't Repeat Yourself) — code header/sidebar 1 lần, dùng cho 10+ trang
3. **Bảo trì dễ** — đổi logo? Sửa 1 file header, tất cả trang tự cập nhật
4. **Auth guard** — kiểm tra đăng nhập 1 lần ở layout, không phải check từng trang
