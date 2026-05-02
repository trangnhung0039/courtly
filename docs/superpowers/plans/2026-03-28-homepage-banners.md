# Homepage E-commerce Banners Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Shopee/Tiki-style banner sections to both public and authenticated homepages

**Architecture:** Create 3 shared banner components (HeroBanner carousel, BannerStrip, CategoryGrid), a new public homepage, and enhance the existing authenticated homepage with banner slots between sections.

**Tech Stack:** Next.js 15, React 19, Tailwind CSS 4, Phosphor Icons, existing design system tokens

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `apps/web/src/components/hero-banner.tsx` | Auto-sliding carousel with dots, 3-4 gradient placeholder slides |
| Create | `apps/web/src/components/banner-strip.tsx` | 1 or 2 small horizontal promo banners side-by-side |
| Create | `apps/web/src/components/category-grid.tsx` | 8-icon grid (4 cols mobile, 8 cols desktop) with labels |
| Create | `apps/web/src/app/(public)/page.tsx` | Public landing homepage for unauthenticated users |
| Modify | `apps/web/src/app/(main)/page.tsx` | Add HeroBanner + BannerStrip slots to authenticated homepage |
| Modify | `apps/web/src/app/globals.css` | Add carousel slide animation keyframes |

---

### Task 1: CSS Animations for Carousel

**Files:**
- Modify: `apps/web/src/app/globals.css`

- [ ] **Step 1: Add carousel keyframes**

Add to `globals.css` after existing keyframes:

```css
@keyframes carousel-dot-pulse {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}
```

- [ ] **Step 2: Verify dev server still works**

Run: `cd apps/web && pnpm dev` (check no CSS errors)

---

### Task 2: HeroBanner Component

**Files:**
- Create: `apps/web/src/components/hero-banner.tsx`

- [ ] **Step 1: Create HeroBanner with auto-slide carousel**

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowRight } from '@phosphor-icons/react';

interface Slide {
  gradient: string;
  badge: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
}

const DEFAULT_SLIDES: Slide[] = [
  {
    gradient: 'from-primary-dark via-primary-pressed to-primary',
    badge: 'Hot',
    title: 'Đặt sân lần đầu giảm 20%',
    subtitle: 'Áp dụng cho tất cả sân trên Courtly',
    cta: 'Đặt ngay',
    href: '/branches',
  },
  {
    gradient: 'from-[#1a5276] via-[#2e86c1] to-[#85c1e9]',
    badge: 'Mới',
    title: 'Sân premium mới khai trương',
    subtitle: 'Trang bị hiện đại, sàn cao su chuyên nghiệp',
    cta: 'Khám phá',
    href: '/branches',
  },
  {
    gradient: 'from-[#0b3d2e] via-[#148f77] to-[#76d7c4]',
    badge: 'Ưu đãi',
    title: 'Giờ vàng 6-8h sáng chỉ 50k/slot',
    subtitle: 'Đặt sớm, chơi rẻ, khỏe mỗi ngày',
    cta: 'Xem sân',
    href: '/branches',
  },
];

interface HeroBannerProps {
  slides?: Slide[];
  height?: string;
}

export function HeroBanner({
  slides = DEFAULT_SLIDES,
  height = 'h-[280px] md:h-[320px]',
}: HeroBannerProps) {
  const [current, setCurrent] = useState(0);

  const next = useCallback(() => {
    setCurrent((c) => (c + 1) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    const timer = setInterval(next, 4000);
    return () => clearInterval(timer);
  }, [next]);

  const slide = slides[current];

  return (
    <div className={`relative ${height} rounded-2xl overflow-hidden`}>
      {/* Slide content */}
      <div
        className={`absolute inset-0 bg-gradient-to-r ${slide.gradient} transition-all duration-500 flex flex-col justify-center px-6 md:px-10`}
      >
        {/* Decorative circles */}
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/[0.07]" />
        <div className="absolute -right-4 -bottom-12 w-28 h-28 rounded-full bg-white/[0.05]" />
        <div className="absolute left-[60%] top-4 w-20 h-20 rounded-full bg-white/[0.04]" />

        <div className="relative z-10 max-w-md">
          <span className="inline-block px-2.5 py-0.5 rounded-md bg-white/20 text-xs font-bold text-white uppercase tracking-wider">
            {slide.badge}
          </span>
          <h2 className="text-xl md:text-2xl font-bold text-white mt-2 leading-snug">
            {slide.title}
          </h2>
          <p className="text-sm md:text-base text-white/60 mt-1">
            {slide.subtitle}
          </p>
          <Link
            href={slide.href}
            className="inline-flex items-center gap-1.5 mt-4 px-5 py-2.5 rounded-xl bg-white text-sm font-bold text-primary-dark hover:bg-white/90 transition-colors"
          >
            {slide.cta}
            <ArrowRight size={16} weight="bold" />
          </Link>
        </div>
      </div>

      {/* Dot indicators */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex gap-1.5">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setCurrent(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === current
                ? 'w-6 bg-white'
                : 'w-1.5 bg-white/40 hover:bg-white/60'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify component renders**

Import in a page temporarily or check with dev tools.

---

### Task 3: BannerStrip Component

**Files:**
- Create: `apps/web/src/components/banner-strip.tsx`

- [ ] **Step 1: Create BannerStrip component**

```tsx
import Link from 'next/link';
import { ArrowRight } from '@phosphor-icons/react';

interface Banner {
  gradient: string;
  icon: string;
  title: string;
  subtitle: string;
  href: string;
}

const PLACEHOLDER_BANNERS: Banner[] = [
  {
    gradient: 'from-primary/10 to-primary-light/30',
    icon: '🎯',
    title: 'Đăng ký ngay — giảm 20%',
    subtitle: 'Ưu đãi cho thành viên mới',
    href: '/register',
  },
  {
    gradient: 'from-amber-50 to-orange-100',
    icon: '⭐',
    title: 'Tích điểm đổi quà',
    subtitle: 'Đặt càng nhiều, ưu đãi càng lớn',
    href: '/account/points',
  },
];

interface BannerStripProps {
  banners?: Banner[];
  columns?: 1 | 2;
}

export function BannerStrip({
  banners = PLACEHOLDER_BANNERS,
  columns = 2,
}: BannerStripProps) {
  const items = banners.slice(0, columns);

  return (
    <div className={`grid gap-3 ${columns === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
      {items.map((b, i) => (
        <Link
          key={i}
          href={b.href}
          className={`group flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r ${b.gradient} border border-grey-100/50 hover:shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] transition-all`}
        >
          <span className="text-2xl shrink-0">{b.icon}</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-grey-900">{b.title}</p>
            <p className="text-xs text-grey-500 mt-0.5">{b.subtitle}</p>
          </div>
          <ArrowRight
            size={16}
            className="text-grey-400 group-hover:text-grey-700 group-hover:translate-x-0.5 transition-all shrink-0"
          />
        </Link>
      ))}
    </div>
  );
}
```

---

### Task 4: CategoryGrid Component

**Files:**
- Create: `apps/web/src/components/category-grid.tsx`

- [ ] **Step 1: Create CategoryGrid with Phosphor icons**

```tsx
import Link from 'next/link';
import {
  Racquet,
  MapPin,
  Tag,
  Fire,
  Star,
  Storefront,
  CurrencyCircleDollar,
  SquaresFour,
} from '@phosphor-icons/react';
import type { Icon } from '@phosphor-icons/react';

interface Category {
  label: string;
  icon: Icon;
  href: string;
  color: string;
  bg: string;
}

const CATEGORIES: Category[] = [
  { label: 'Đặt sân', icon: Racquet, href: '/branches', color: 'text-primary', bg: 'bg-primary/10' },
  { label: 'Gần đây', icon: MapPin, href: '/branches?sort=distance', color: 'text-emerald-600', bg: 'bg-emerald-50' },
  { label: 'Khuyến mãi', icon: Tag, href: '/branches?sort=price_asc', color: 'text-orange-500', bg: 'bg-orange-50' },
  { label: 'Sân hot', icon: Fire, href: '/branches?sort=popular', color: 'text-red-500', bg: 'bg-red-50' },
  { label: 'Đánh giá cao', icon: Star, href: '/branches?sort=rating', color: 'text-amber-500', bg: 'bg-amber-50' },
  { label: 'Mới mở', icon: Storefront, href: '/branches?sort=newest', color: 'text-violet-500', bg: 'bg-violet-50' },
  { label: 'Giá rẻ', icon: CurrencyCircleDollar, href: '/branches?sort=price_asc', color: 'text-green-600', bg: 'bg-green-50' },
  { label: 'Tất cả', icon: SquaresFour, href: '/branches', color: 'text-grey-500', bg: 'bg-grey-50' },
];

export function CategoryGrid() {
  return (
    <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
      {CATEGORIES.map((cat) => (
        <Link
          key={cat.label}
          href={cat.href}
          className="flex flex-col items-center gap-1.5 py-3 rounded-2xl hover:bg-grey-50 active:scale-[0.97] transition-all"
        >
          <div className={`w-12 h-12 rounded-2xl ${cat.bg} flex items-center justify-center`}>
            <cat.icon size={24} className={cat.color} />
          </div>
          <span className="text-xs font-medium text-grey-900 text-center">{cat.label}</span>
        </Link>
      ))}
    </div>
  );
}
```

---

### Task 5: Public Homepage

**Files:**
- Create: `apps/web/src/app/(public)/page.tsx`

- [ ] **Step 1: Create public landing page with full banner layout**

```tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Buildings, MapPin, Star } from '@phosphor-icons/react';
import { API_URL } from '@/lib/api';
import { HeroBanner } from '@/components/hero-banner';
import { BannerStrip } from '@/components/banner-strip';
import { CategoryGrid } from '@/components/category-grid';
import { BranchCard } from '@/components/branch-card';

interface Branch {
  id: string;
  name: string;
  address: string;
  images: string[];
  default_price: number;
  avg_rating: number | null;
  total_reviews: number;
  total_courts: number;
  amenities: string[];
}

export default function PublicHomePage() {
  const [featured, setFeatured] = useState<Branch[]>([]);
  const [topRated, setTopRated] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [featuredRes, topRatedRes] = await Promise.all([
          fetch(`${API_URL}/api/v1/branches?limit=4&sort=popular`),
          fetch(`${API_URL}/api/v1/branches?limit=4&sort=rating`),
        ]);
        const [fJson, tJson] = await Promise.all([
          featuredRes.json(),
          topRatedRes.json(),
        ]);
        setFeatured(fJson.data ?? []);
        setTopRated(tJson.data ?? []);
      } catch {
        // Silently fail — show empty sections
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <HeroBanner />
      <CategoryGrid />
      <BannerStrip
        columns={1}
        banners={[
          {
            gradient: 'from-primary/10 to-primary-light/30',
            icon: '🎉',
            title: 'Đăng ký ngay — giảm 20% lần đặt đầu tiên',
            subtitle: 'Ưu đãi chào mừng thành viên mới Courtly',
            href: '/register',
          },
        ]}
      />

      {/* Featured branches */}
      <Section title="Sân nổi bật" href="/branches" linkText="Xem tất cả">
        {loading ? (
          <SkeletonGrid />
        ) : featured.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((b) => (
              <BranchCard key={b.id} branch={b} />
            ))}
          </div>
        ) : (
          <PlaceholderCards />
        )}
      </Section>

      <BannerStrip columns={2} />

      {/* Top rated */}
      <Section title="Đánh giá cao nhất" href="/branches?sort=rating" linkText="Xem tất cả">
        {loading ? (
          <SkeletonGrid />
        ) : topRated.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {topRated.map((b) => (
              <BranchCard key={b.id} branch={b} />
            ))}
          </div>
        ) : (
          <PlaceholderCards />
        )}
      </Section>

      {/* CTA */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary-dark to-primary-pressed p-8 md:p-12 text-center">
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/[0.07]" />
        <div className="absolute -left-6 -bottom-8 w-28 h-28 rounded-full bg-white/[0.05]" />
        <div className="relative z-10">
          <h2 className="text-xl md:text-2xl font-bold text-white">
            Sẵn sàng chơi cầu chưa?
          </h2>
          <p className="text-sm md:text-base text-white/60 mt-2 max-w-md mx-auto">
            Tìm sân gần bạn, đặt lịch trong 30 giây, thanh toán dễ dàng
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
            <Link
              href="/branches"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-sm font-bold text-primary-dark hover:bg-white/90 transition-colors"
            >
              Đặt sân ngay
              <ArrowRight size={16} weight="bold" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl backdrop-blur-[2px] bg-white/15 border border-white/30 text-sm font-bold text-white hover:bg-white/25 transition-colors"
            >
              Tạo tài khoản miễn phí
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  href,
  linkText,
  children,
}: {
  title: string;
  href: string;
  linkText: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg md:text-xl font-bold text-grey-900">{title}</h2>
        <Link
          href={href}
          className="text-sm text-primary hover:text-primary-pressed transition-colors flex items-center gap-1"
        >
          {linkText}
          <ArrowRight size={14} />
        </Link>
      </div>
      {children}
    </section>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-white rounded-2xl border border-grey-100 overflow-hidden animate-pulse">
          <div className="h-44 bg-grey-50" />
          <div className="p-4 flex flex-col gap-3">
            <div className="h-4 bg-grey-50 rounded-lg w-3/4" />
            <div className="h-3 bg-grey-50 rounded-lg w-full" />
            <div className="h-3 bg-grey-50 rounded-lg w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

function PlaceholderCards() {
  const items = [
    { name: 'Trung tâm Cầu lông Tân Bình', addr: 'Q. Tân Bình, TP.HCM', rating: 4.8, price: '80.000' },
    { name: 'Nhà thi đấu Phú Thọ', addr: 'Q. 11, TP.HCM', rating: 4.6, price: '90.000' },
    { name: 'CLB Cầu lông Bình Thạnh', addr: 'Q. Bình Thạnh, TP.HCM', rating: 4.5, price: '70.000' },
    { name: 'Sân Cầu lông Gò Vấp', addr: 'Q. Gò Vấp, TP.HCM', rating: 4.7, price: '75.000' },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {items.map((b) => (
        <Link
          key={b.name}
          href="/branches"
          className="group flex flex-col rounded-2xl border border-grey-100 bg-white overflow-hidden shadow-[0_1px_2px_rgba(13,13,18,0.06)] hover:shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] transition-all"
        >
          <div className="relative h-32 bg-gradient-to-br from-grey-50 to-grey-100 flex items-center justify-center">
            <Buildings size={40} className="text-grey-300" />
            <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/90 backdrop-blur-sm text-xs font-medium">
              <Star size={12} weight="fill" className="text-amber-400" />
              {b.rating}
            </div>
          </div>
          <div className="p-3 flex flex-col gap-1.5">
            <p className="text-sm font-bold text-grey-900 leading-snug group-hover:text-primary transition-colors">
              {b.name}
            </p>
            <div className="flex items-center gap-1 text-xs text-grey-400">
              <MapPin size={12} weight="fill" />
              <span className="truncate">{b.addr}</span>
            </div>
            <div className="flex items-center justify-between mt-1 pt-2 border-t border-grey-50">
              <span className="text-sm font-bold text-primary">{b.price}đ<span className="text-xs font-normal text-grey-400">/h</span></span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Verify page loads at `/` when not authenticated**

Need to update `(public)/layout.tsx` to not be auth-gated — or ensure routing falls through correctly.

---

### Task 6: Update Authenticated Homepage

**Files:**
- Modify: `apps/web/src/app/(main)/page.tsx`

- [ ] **Step 1: Add HeroBanner after greeting, BannerStrips between sections**

Import `HeroBanner` and `BannerStrip`, add:
- `<HeroBanner height="h-[220px] md:h-[260px]" />` after search bar
- `<BannerStrip columns={1} />` after quick actions
- `<BannerStrip columns={2} />` after upcoming booking section

- [ ] **Step 2: Verify authenticated homepage renders correctly**

---

### Task 7: Routing Fix — Public Homepage

**Files:**
- Modify: `apps/web/src/app/(public)/layout.tsx`

- [ ] **Step 1: Ensure `/` resolves for unauthenticated users**

Currently `(main)/layout.tsx` redirects unauthenticated users to `/login`. We need `(public)/page.tsx` to serve as the public homepage. The `(public)/layout.tsx` already handles both auth states — when not authenticated it shows a simple nav.

Since both `(main)` and `(public)` route groups map to `/`, Next.js will error on conflict. Solution: remove the public `page.tsx` from `(public)` and instead handle the routing in `(main)/layout.tsx` — redirect unauthenticated users to a public home instead of login. Or better: put the public page at `apps/web/src/app/page.tsx` (root level, outside route groups).

Best approach: create `apps/web/src/app/page.tsx` that checks auth and either shows public landing or redirects to the authenticated dashboard.

- [ ] **Step 2: Test both flows**

Unauthenticated → sees public homepage with banners
Authenticated → sees dashboard with banners
