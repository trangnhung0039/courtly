# Booking & Payment Flow — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete booking and payment flow for the customer web app — from selecting a court time slot through payment and confirmation.

**Architecture:** Single-page booking form with conditional sections per booking type (HOURLY/EVENT/LONG_TERM) + sticky summary panel. Separate payment page with voucher/points/method selection. Success and cancel pages for PayOS callbacks. New `(booking)` route group with auth-only layout (no sidebar). Socket.io for real-time schedule updates.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind CSS 4, Zustand, Phosphor Icons, Socket.io-client, existing `api()` wrapper

**Spec:** `docs/superpowers/specs/2026-03-28-booking-payment-flow-design.md`

---

## File Structure

### New Files

| File | Responsibility |
|------|---------------|
| `src/app/(booking)/layout.tsx` | Auth layout: header only, no sidebar, full-width |
| `src/app/(booking)/booking/[branchId]/page.tsx` | Booking form page |
| `src/app/(booking)/booking/[id]/payment/page.tsx` | Payment page |
| `src/app/(booking)/booking/[id]/success/page.tsx` | PayOS success callback |
| `src/app/(booking)/booking/[id]/cancel/page.tsx` | PayOS cancel callback |
| `src/lib/booking-utils.ts` | Price calculation, formatters, constants |
| `src/components/booking-form.tsx` | Main form: type selector, court/date/time, conditional fields |
| `src/components/booking-summary.tsx` | Price breakdown panel, used on booking + payment pages |
| `src/components/mini-schedule-grid.tsx` | Clickable schedule grid in booking form |
| `src/components/countdown-timer.tsx` | 10-minute countdown for payment page |
| `src/components/payment-method-selector.tsx` | Radio list with payment method logos |
| `src/components/voucher-input.tsx` | Voucher code input + validate + preview |
| `src/components/points-redeemer.tsx` | Points slider/number input |
| `src/components/weekday-picker.tsx` | Multi-select pills T2-CN for LONG_TERM |

### Modified Files

| File | Change |
|------|--------|
| `src/components/schedule-grid.tsx` | Add `onSlotClick` prop, `pending`/`event` statuses, hover state |
| `src/components/date-picker.tsx` | Add `minDate` prop to disable past dates |
| `src/app/(public)/branches/[id]/page.tsx` | Wire slot clicks → navigate to booking, auth gate |

All paths are relative to `apps/web/`.

---

## Phase 1: Foundation (parallelizable)

These 7 tasks have no dependencies on each other and can run in parallel.

### Task 1: Booking Utilities

**Files:**
- Create: `src/lib/booking-utils.ts`

- [ ] **Step 1: Create booking-utils.ts**

```ts
// src/lib/booking-utils.ts

export const PEAK_START = 17;
export const PEAK_END = 21;
export const OFF_PEAK_START = 6;
export const OFF_PEAK_END = 16;

export const LONG_TERM_DISCOUNTS: Record<number, number> = {
  1: 0,
  3: 0.1,
  6: 0.15,
  12: 0.2,
};

export const WEEKDAY_LABELS: Record<number, string> = {
  1: 'CN',
  2: 'T2',
  3: 'T3',
  4: 'T4',
  5: 'T5',
  6: 'T6',
  7: 'T7',
};

export const DURATION_OPTIONS = [
  { value: 1, label: '1 tháng' },
  { value: 3, label: '3 tháng (giảm 10%)' },
  { value: 6, label: '6 tháng (giảm 15%)' },
  { value: 12, label: '12 tháng (giảm 20%)' },
];

export function parseTime(time: string): number {
  const [h, m = 0] = time.split(':').map(Number);
  return h + m / 60;
}

export function getHours(start: string, end: string): number {
  return Math.round((parseTime(end) - parseTime(start)) * 100) / 100;
}

export function getPricePerHour(
  startTime: string,
  defaultPrice: number,
  peakPrice?: number | null,
  offPeakPrice?: number | null,
): number {
  if (peakPrice == null && offPeakPrice == null) return defaultPrice;
  const hour = parseTime(startTime);
  if (peakPrice && hour >= PEAK_START && hour < PEAK_END) return peakPrice;
  if (offPeakPrice && hour >= OFF_PEAK_START && hour <= OFF_PEAK_END) return offPeakPrice;
  return defaultPrice;
}

export function getSessionsPerMonth(weekdays: number[]): number {
  return weekdays.length * 4;
}

interface CalcPriceParams {
  bookingType: 'HOURLY' | 'EVENT' | 'LONG_TERM';
  startTime: string;
  endTime: string;
  defaultPrice: number;
  peakPrice?: number | null;
  offPeakPrice?: number | null;
  numCourts?: number;
  weekdays?: number[];
  durationMonths?: number;
}

export interface PriceBreakdown {
  pricePerHour: number;
  hours: number;
  subtotal: number;
  discount: number;
  discountPercent: number;
  total: number;
  sessionsPerMonth?: number;
  totalSessions?: number;
}

export function calculatePrice(params: CalcPriceParams): PriceBreakdown {
  const {
    bookingType, startTime, endTime,
    defaultPrice, peakPrice, offPeakPrice,
    numCourts = 1, weekdays = [], durationMonths = 1,
  } = params;

  const pricePerHour = getPricePerHour(startTime, defaultPrice, peakPrice, offPeakPrice);
  const hours = getHours(startTime, endTime);

  if (bookingType === 'HOURLY') {
    const total = pricePerHour * hours;
    return { pricePerHour, hours, subtotal: total, discount: 0, discountPercent: 0, total };
  }

  if (bookingType === 'EVENT') {
    const total = pricePerHour * hours * numCourts;
    return { pricePerHour, hours, subtotal: total, discount: 0, discountPercent: 0, total };
  }

  // LONG_TERM
  const sessionsPerMonth = getSessionsPerMonth(weekdays);
  const totalSessions = sessionsPerMonth * durationMonths;
  const subtotal = pricePerHour * hours * totalSessions;
  const discountPercent = LONG_TERM_DISCOUNTS[durationMonths] ?? 0;
  const discount = Math.floor(subtotal * discountPercent);
  const total = subtotal - discount;

  return {
    pricePerHour, hours, subtotal, discount, discountPercent, total,
    sessionsPerMonth, totalSessions,
  };
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(amount) + 'đ';
}

export function formatTimeRange(start: string, end: string): string {
  return `${start} – ${end}`;
}
```

- [ ] **Step 2: Verify module resolves**

Run: `cd apps/web && npx tsc --noEmit src/lib/booking-utils.ts 2>&1 | head -20`
Expected: No errors (or just config warnings)

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/lib/booking-utils.ts
git commit -m "feat(web): add booking price calculation utilities"
```

---

### Task 2: Update DatePicker — minDate Prop

**Files:**
- Modify: `src/components/date-picker.tsx`

- [ ] **Step 1: Add minDate to interface and props**

In `src/components/date-picker.tsx`, update the interface and function signature:

```ts
// Change interface
interface DatePickerProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  minDate?: string;  // YYYY-MM-DD format
}

// Change function signature
export function DatePicker({ label, value, onChange, placeholder = 'DD/MM/YYYY', minDate }: DatePickerProps) {
```

- [ ] **Step 2: Parse minDate and add disabled check**

After the `const [viewMonth, setViewMonth]` line, add:

```ts
  const minParsed = minDate ? parseDateStr(minDate) : null;

  function isBeforeMin(day: number): boolean {
    if (!minParsed) return false;
    const d = new Date(viewYear, viewMonth, day);
    const min = new Date(minParsed.year, minParsed.month, minParsed.day);
    return d < min;
  }
```

- [ ] **Step 3: Apply disabled state to day buttons**

Replace the day button `onClick` and `className` in the grid:

```tsx
{Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
  const isSelected =
    parsed &&
    parsed.year === viewYear &&
    parsed.month === viewMonth &&
    parsed.day === day;
  const isToday =
    today.getFullYear() === viewYear &&
    today.getMonth() === viewMonth &&
    today.getDate() === day;
  const disabled = isBeforeMin(day);

  return (
    <button
      key={day}
      type="button"
      disabled={disabled}
      onClick={() => !disabled && selectDay(day)}
      className={`w-9 h-9 mx-auto rounded-xl text-sm flex items-center justify-center transition-all ${
        disabled
          ? 'text-grey-300 cursor-not-allowed'
          : isSelected
            ? 'bg-primary text-white font-bold shadow-[0_2px_8px_rgba(73,136,196,0.35)] active:scale-90'
            : isToday
              ? 'bg-primary/10 text-primary font-medium hover:bg-primary/20 active:scale-90'
              : 'text-grey-900 hover:bg-grey-50 active:scale-90'
      }`}
    >
      {day}
    </button>
  );
})}
```

- [ ] **Step 4: Disable prev month if it goes before minDate**

Update `prevMonth` button to disable when entire previous month is before minDate:

```tsx
<button
  type="button"
  onClick={prevMonth}
  disabled={minParsed ? viewYear < minParsed.year || (viewYear === minParsed.year && viewMonth <= minParsed.month) : false}
  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-grey-50 active:scale-90 transition-all text-grey-500 disabled:text-grey-300 disabled:cursor-not-allowed disabled:hover:bg-transparent"
>
  <CaretLeft size={16} />
</button>
```

- [ ] **Step 5: Verify**

Run: `cd apps/web && npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/date-picker.tsx
git commit -m "feat(web): add minDate prop to DatePicker"
```

---

### Task 3: Update ScheduleGrid — Click + New Statuses

**Files:**
- Modify: `src/components/schedule-grid.tsx`

- [ ] **Step 1: Update TimeSlot interface and STATUS_CONFIG**

Replace the entire file content:

```tsx
'use client';

interface TimeSlot {
  start: string;
  end: string;
  status: 'available' | 'booked' | 'pending' | 'maintenance' | 'event';
  price?: number;
}

interface ScheduleGridProps {
  slots: TimeSlot[];
  onSlotClick?: (slot: TimeSlot) => void;
}

function formatVnd(price: number) {
  return new Intl.NumberFormat('vi-VN').format(price) + 'đ';
}

const STATUS_CONFIG = {
  available: {
    wrapper: 'bg-emerald-50 border-emerald-200',
    label: 'text-emerald-700',
    badge: 'bg-emerald-100 text-emerald-700',
    text: 'Có thể đặt',
  },
  booked: {
    wrapper: 'bg-grey-50 border-grey-100',
    label: 'text-grey-400',
    badge: 'bg-grey-100 text-grey-400',
    text: 'Đã đặt',
  },
  pending: {
    wrapper: 'bg-amber-50 border-amber-200',
    label: 'text-amber-700',
    badge: 'bg-amber-100 text-amber-700',
    text: 'Đang chờ TT',
  },
  maintenance: {
    wrapper: 'bg-grey-50 border-grey-100',
    label: 'text-grey-400',
    badge: 'bg-grey-100 text-grey-400',
    text: 'Bảo trì',
  },
  event: {
    wrapper: 'bg-blue-50 border-blue-200',
    label: 'text-blue-700',
    badge: 'bg-blue-100 text-blue-700',
    text: 'Sự kiện',
  },
} as const;

export type { TimeSlot };

export function ScheduleGrid({ slots, onSlotClick }: ScheduleGridProps) {
  if (slots.length === 0) {
    return (
      <div className="py-10 text-center text-grey-400 text-sm">
        Không có lịch cho ngày này
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {slots.map((slot, idx) => {
        const config = STATUS_CONFIG[slot.status] ?? STATUS_CONFIG.maintenance;
        const clickable = slot.status === 'available' && onSlotClick;

        return (
          <button
            key={idx}
            type="button"
            disabled={!clickable}
            onClick={() => clickable && onSlotClick(slot)}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-all ${config.wrapper} ${
              clickable
                ? 'cursor-pointer hover:ring-2 hover:ring-primary/30 hover:border-primary/40 active:scale-[0.98]'
                : 'cursor-default'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className={`text-sm font-medium ${config.label}`}>
                {slot.start} – {slot.end}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${config.badge}`}>
                {config.text}
              </span>
            </div>
            {slot.status === 'available' && slot.price != null && (
              <span className="text-sm font-bold text-emerald-700">
                {formatVnd(slot.price)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `cd apps/web && npx tsc --noEmit`
Expected: No type errors

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/schedule-grid.tsx
git commit -m "feat(web): add click handler and pending/event statuses to ScheduleGrid"
```

---

### Task 4: WeekdayPicker Component

**Files:**
- Create: `src/components/weekday-picker.tsx`

- [ ] **Step 1: Create component**

```tsx
// src/components/weekday-picker.tsx
'use client';

const DAYS = [
  { value: 2, label: 'T2' },
  { value: 3, label: 'T3' },
  { value: 4, label: 'T4' },
  { value: 5, label: 'T5' },
  { value: 6, label: 'T6' },
  { value: 7, label: 'T7' },
  { value: 1, label: 'CN' },
];

interface WeekdayPickerProps {
  value: number[];
  onChange: (days: number[]) => void;
  label?: string;
}

export function WeekdayPicker({ value, onChange, label = 'Ngày trong tuần' }: WeekdayPickerProps) {
  function toggle(day: number) {
    if (value.includes(day)) {
      onChange(value.filter((d) => d !== day));
    } else {
      onChange([...value, day].sort((a, b) => a - b));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">{label}</label>
      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => {
          const selected = value.includes(day.value);
          return (
            <button
              key={day.value}
              type="button"
              onClick={() => toggle(day.value)}
              className={`w-11 h-10 rounded-xl text-sm font-medium transition-all active:scale-90 ${
                selected
                  ? 'bg-primary text-white shadow-[0_2px_8px_rgba(73,136,196,0.25)]'
                  : 'bg-grey-50 text-grey-700 hover:bg-grey-100'
              }`}
            >
              {day.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/weekday-picker.tsx
git commit -m "feat(web): add WeekdayPicker component for LONG_TERM booking"
```

---

### Task 5: CountdownTimer Component

**Files:**
- Create: `src/components/countdown-timer.tsx`

- [ ] **Step 1: Create component**

```tsx
// src/components/countdown-timer.tsx
'use client';

import { useState, useEffect } from 'react';
import { Timer } from '@phosphor-icons/react';

interface CountdownTimerProps {
  expiresAt: string;
  onExpired: () => void;
}

export function CountdownTimer({ expiresAt, onExpired }: CountdownTimerProps) {
  const [remaining, setRemaining] = useState(() => getRemaining(expiresAt));

  useEffect(() => {
    const interval = setInterval(() => {
      const r = getRemaining(expiresAt);
      setRemaining(r);
      if (r <= 0) {
        clearInterval(interval);
        onExpired();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt, onExpired]);

  if (remaining <= 0) return null;

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const urgent = remaining <= 120;

  return (
    <div
      className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
        urgent
          ? 'bg-error-light text-error'
          : 'bg-amber-50 text-amber-700'
      }`}
    >
      <Timer size={18} className="shrink-0" />
      <span>
        Hoàn tất thanh toán trong <strong>{formatted}</strong>
      </span>
    </div>
  );
}

function getRemaining(expiresAt: string): number {
  const diff = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.floor(diff / 1000));
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/countdown-timer.tsx
git commit -m "feat(web): add CountdownTimer component for payment page"
```

---

### Task 6: PaymentMethodSelector Component

**Files:**
- Create: `src/components/payment-method-selector.tsx`

- [ ] **Step 1: Create component**

```tsx
// src/components/payment-method-selector.tsx
'use client';

import { CreditCard } from '@phosphor-icons/react';

const METHODS = [
  { value: 'BANK_TRANSFER', label: 'Chuyển khoản ngân hàng', sub: 'VietQR' },
  { value: 'MOMO', label: 'MoMo', sub: 'Ví MoMo' },
  { value: 'ZALOPAY', label: 'ZaloPay', sub: 'Ví ZaloPay' },
  { value: 'VNPAY', label: 'VNPay', sub: 'Ví VNPay' },
  { value: 'SHOPEE_PAY', label: 'ShopeePay', sub: 'Ví ShopeePay' },
] as const;

export type PaymentMethod = (typeof METHODS)[number]['value'];

interface PaymentMethodSelectorProps {
  value: PaymentMethod | null;
  onChange: (method: PaymentMethod) => void;
}

export function PaymentMethodSelector({ value, onChange }: PaymentMethodSelectorProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">
        Phương thức thanh toán
      </label>
      <div className="flex flex-col gap-2">
        {METHODS.map((method) => {
          const selected = value === method.value;
          return (
            <button
              key={method.value}
              type="button"
              onClick={() => onChange(method.value)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                selected
                  ? 'border-primary bg-primary/5 shadow-[0_0_0_1px_#4988C4]'
                  : 'border-grey-100 bg-white hover:border-grey-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  selected ? 'border-primary' : 'border-grey-300'
                }`}
              >
                {selected && <div className="w-2.5 h-2.5 rounded-full bg-primary" />}
              </div>
              <CreditCard size={20} className={selected ? 'text-primary' : 'text-grey-400'} />
              <div className="flex flex-col items-start">
                <span className="text-sm font-medium text-grey-900">{method.label}</span>
                <span className="text-xs text-grey-400">{method.sub}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/payment-method-selector.tsx
git commit -m "feat(web): add PaymentMethodSelector component"
```

---

### Task 7: Booking Route Group Layout

**Files:**
- Create: `src/app/(booking)/layout.tsx`

This layout provides authentication but NO sidebar/bottom nav. Full viewport width for the booking form.

- [ ] **Step 1: Create layout**

```tsx
// src/app/(booking)/layout.tsx
'use client';

import { useEffect } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/stores/auth-store';
import { AppHeader } from '@/components/app-header';

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const returnUrl = searchParams.toString()
        ? `${pathname}?${searchParams.toString()}`
        : pathname;
      router.replace(`/login?redirect=${encodeURIComponent(returnUrl)}`);
    }
  }, [isLoading, isAuthenticated, router, pathname, searchParams]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-grey-25">
      <AppHeader />
      <main className="pt-14 md:pt-16">
        <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `cd apps/web && npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(booking\)/layout.tsx
git commit -m "feat(web): add (booking) route group with auth-only layout"
```

---

## Phase 2: Booking Flow (sequential, depends on Phase 1)

### Task 8: MiniScheduleGrid Component

**Files:**
- Create: `src/components/mini-schedule-grid.tsx`

**Depends on:** Task 3 (ScheduleGrid types)

This is a compact version of ScheduleGrid used inside the booking form. Shows time slots for selected court+date, clickable to set start/end time.

- [ ] **Step 1: Create component**

```tsx
// src/components/mini-schedule-grid.tsx
'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { SpinnerGap } from '@phosphor-icons/react';
import { io, type Socket } from 'socket.io-client';
import { api, API_URL } from '@/lib/api';

interface TimeSlot {
  start: string;
  end: string;
  status: 'available' | 'booked' | 'pending' | 'maintenance' | 'event';
  price?: number;
}

interface MiniScheduleGridProps {
  branchId: string;
  courtId: string | null;
  date: string;
  selectedStart: string;
  selectedEnd: string;
  onSelectSlot: (start: string, end: string) => void;
}

function formatVnd(price: number) {
  return new Intl.NumberFormat('vi-VN').format(price) + 'đ';
}

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  available: { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', label: 'Trống' },
  booked: { bg: 'bg-grey-50 border-grey-100', text: 'text-grey-400', label: 'Đã đặt' },
  pending: { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', label: 'Đang chờ' },
  maintenance: { bg: 'bg-grey-50 border-grey-100', text: 'text-grey-400', label: 'Bảo trì' },
  event: { bg: 'bg-blue-50 border-blue-200', text: 'text-blue-700', label: 'Sự kiện' },
};

export function MiniScheduleGrid({
  branchId, courtId, date, selectedStart, selectedEnd, onSelectSlot,
}: MiniScheduleGridProps) {
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const fetchSchedule = useCallback(() => {
    if (!courtId || !date) { setSlots([]); return; }
    setLoading(true);
    api(`/api/v1/branches/${branchId}/courts/${courtId}/schedule?date=${date}`)
      .then(async (res) => {
        if (!res.ok) return;
        const json = await res.json();
        setSlots(json.data ?? []);
      })
      .catch(() => setSlots([]))
      .finally(() => setLoading(false));
  }, [branchId, courtId, date]);

  // Fetch schedule on court/date change
  useEffect(() => { fetchSchedule(); }, [fetchSchedule]);

  // Socket.io: join court room for real-time updates
  useEffect(() => {
    if (!courtId) return;
    const socket = io(API_URL, { transports: ['websocket'] });
    socketRef.current = socket;
    socket.emit('join', `court:${courtId}`);
    socket.on('court:schedule_update', (payload: { courtId: string; date: string }) => {
      if (payload.courtId === courtId && payload.date === date) {
        fetchSchedule();
      }
    });
    return () => {
      socket.emit('leave', `court:${courtId}`);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [courtId, date, fetchSchedule]);

  if (!courtId) {
    return <p className="text-sm text-grey-400 py-4 text-center">Chọn sân để xem lịch</p>;
  }

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <SpinnerGap className="w-5 h-5 text-primary animate-spin" />
      </div>
    );
  }

  if (slots.length === 0) {
    return <p className="text-sm text-grey-400 py-4 text-center">Không có lịch cho ngày này</p>;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Chọn giờ</label>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {slots.map((slot, idx) => {
          const style = STATUS_STYLES[slot.status] ?? STATUS_STYLES.maintenance;
          const isAvailable = slot.status === 'available';
          const isSelected = isAvailable && slot.start === selectedStart && slot.end === selectedEnd;

          return (
            <button
              key={idx}
              type="button"
              disabled={!isAvailable}
              onClick={() => isAvailable && onSelectSlot(slot.start, slot.end)}
              className={`rounded-lg border px-2 py-2 text-center transition-all ${
                isSelected
                  ? 'border-primary bg-primary/10 ring-2 ring-primary/30'
                  : isAvailable
                    ? `${style.bg} hover:ring-2 hover:ring-primary/20 cursor-pointer active:scale-95`
                    : `${style.bg} cursor-not-allowed opacity-60`
              }`}
            >
              <span className={`text-xs font-medium ${isSelected ? 'text-primary' : style.text}`}>
                {slot.start}–{slot.end}
              </span>
              {isAvailable && slot.price != null && (
                <span className={`block text-[10px] mt-0.5 ${isSelected ? 'text-primary' : 'text-emerald-600'}`}>
                  {formatVnd(slot.price)}
                </span>
              )}
              {!isAvailable && (
                <span className={`block text-[10px] mt-0.5 ${style.text}`}>{style.label}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/mini-schedule-grid.tsx
git commit -m "feat(web): add MiniScheduleGrid component for booking form"
```

---

### Task 9: BookingSummary Component

**Files:**
- Create: `src/components/booking-summary.tsx`

**Depends on:** Task 1 (booking-utils)

- [ ] **Step 1: Create component**

```tsx
// src/components/booking-summary.tsx
'use client';

import {
  calculatePrice, formatVnd, formatTimeRange,
  LONG_TERM_DISCOUNTS, type PriceBreakdown,
} from '@/lib/booking-utils';

interface BookingSummaryProps {
  branchName: string;
  courtName: string;
  bookingType: 'HOURLY' | 'EVENT' | 'LONG_TERM';
  date: string;
  startTime: string;
  endTime: string;
  defaultPrice: number;
  peakPrice?: number | null;
  offPeakPrice?: number | null;
  numCourts?: number;
  weekdays?: number[];
  durationMonths?: number;
  // Payment page extras
  voucherDiscount?: number;
  pointsDiscount?: number;
  showSubmit?: boolean;
  submitLabel?: string;
  onSubmit?: () => void;
  submitting?: boolean;
}

const WEEKDAY_SHORT: Record<number, string> = {
  1: 'CN', 2: 'T2', 3: 'T3', 4: 'T4', 5: 'T5', 6: 'T6', 7: 'T7',
};

const TYPE_LABELS: Record<string, string> = {
  HOURLY: 'Theo giờ',
  EVENT: 'Sự kiện',
  LONG_TERM: 'Dài hạn',
};

export function BookingSummary({
  branchName, courtName, bookingType, date, startTime, endTime,
  defaultPrice, peakPrice, offPeakPrice,
  numCourts = 1, weekdays = [], durationMonths = 1,
  voucherDiscount = 0, pointsDiscount = 0,
  showSubmit, submitLabel = 'Đặt sân', onSubmit, submitting,
}: BookingSummaryProps) {
  const canCalc = startTime && endTime && defaultPrice > 0;
  const breakdown: PriceBreakdown | null = canCalc
    ? calculatePrice({
        bookingType, startTime, endTime,
        defaultPrice, peakPrice, offPeakPrice,
        numCourts, weekdays, durationMonths,
      })
    : null;

  const totalDiscount = voucherDiscount + pointsDiscount;
  const finalAmount = breakdown ? Math.max(0, breakdown.total - totalDiscount) : 0;

  return (
    <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-4">
      <h3 className="text-base font-bold text-grey-900">Tóm tắt đặt sân</h3>

      {/* Basic info */}
      <div className="flex flex-col gap-2 text-sm">
        <Row label="Cơ sở" value={branchName} />
        <Row label="Sân" value={courtName} />
        <Row label="Loại" value={TYPE_LABELS[bookingType]} />
        {bookingType === 'LONG_TERM' ? (
          <>
            <Row label="Bắt đầu" value={formatDate(date)} />
            <Row label="Các ngày" value={weekdays.map((d) => WEEKDAY_SHORT[d]).join(', ') || '—'} />
            <Row label="Thời hạn" value={`${durationMonths} tháng`} />
          </>
        ) : (
          <Row label="Ngày" value={formatDate(date)} />
        )}
        <Row label="Giờ" value={startTime && endTime ? formatTimeRange(startTime, endTime) : '—'} />
      </div>

      {/* Price breakdown */}
      {breakdown && (
        <>
          <div className="h-px bg-grey-100" />
          <div className="flex flex-col gap-2 text-sm">
            <Row
              label={`${formatVnd(breakdown.pricePerHour)}/giờ × ${breakdown.hours}h${
                bookingType === 'EVENT' && numCourts > 1 ? ` × ${numCourts} sân` : ''
              }${breakdown.totalSessions ? ` × ${breakdown.totalSessions} buổi` : ''}`}
              value={formatVnd(breakdown.subtotal)}
            />
            {breakdown.discount > 0 && (
              <Row
                label={`Giảm dài hạn (${(breakdown.discountPercent * 100).toFixed(0)}%)`}
                value={`-${formatVnd(breakdown.discount)}`}
                valueClass="text-emerald-600"
              />
            )}
            {voucherDiscount > 0 && (
              <Row label="Voucher" value={`-${formatVnd(voucherDiscount)}`} valueClass="text-emerald-600" />
            )}
            {pointsDiscount > 0 && (
              <Row label="Điểm tích lũy" value={`-${formatVnd(pointsDiscount)}`} valueClass="text-emerald-600" />
            )}
            <Row label="Phí dịch vụ" value="Miễn phí" valueClass="text-emerald-600" />
          </div>

          <div className="h-px bg-grey-100" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-grey-900">Tổng cộng</span>
            <span className="text-xl font-bold text-grey-900">{formatVnd(finalAmount)}</span>
          </div>
        </>
      )}

      {showSubmit && (
        <button
          type="button"
          disabled={!breakdown || submitting}
          onClick={onSubmit}
          className="h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-colors disabled:bg-grey-100 disabled:text-grey-300 disabled:cursor-not-allowed"
        >
          {submitting ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            submitLabel
          )}
        </button>
      )}
    </div>
  );
}

function Row({
  label, value, valueClass = 'text-grey-900',
}: {
  label: string; value: string; valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-grey-500">{label}</span>
      <span className={`font-medium text-right ${valueClass}`}>{value}</span>
    </div>
  );
}

function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}
```

- [ ] **Step 2: Verify**

Run: `cd apps/web && npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/booking-summary.tsx
git commit -m "feat(web): add BookingSummary component with price breakdown"
```

---

### Task 10: BookingForm Component

**Files:**
- Create: `src/components/booking-form.tsx`

**Depends on:** Tasks 1, 2, 4, 8 (utils, DatePicker, WeekdayPicker, MiniScheduleGrid)

- [ ] **Step 1: Create component**

```tsx
// src/components/booking-form.tsx
'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { DatePicker } from '@/components/date-picker';
import { WeekdayPicker } from '@/components/weekday-picker';
import { MiniScheduleGrid } from '@/components/mini-schedule-grid';
import { DURATION_OPTIONS } from '@/lib/booking-utils';

export type BookingType = 'HOURLY' | 'EVENT' | 'LONG_TERM';

export interface BookingFormData {
  bookingType: BookingType;
  courtId: string;
  courtName: string;
  date: string;
  startTime: string;
  endTime: string;
  // EVENT
  eventName: string;
  numParticipants: number;
  numCourts: number;
  eventDescription: string;
  // LONG_TERM
  weekdays: number[];
  durationMonths: number;
}

interface Court {
  id: string;
  name: string;
  type: string;
  surface: string;
  has_lighting: boolean;
  status: string;
}

interface BookingFormProps {
  branchId: string;
  initialCourtId?: string;
  initialDate?: string;
  initialStart?: string;
  initialEnd?: string;
  courts: Court[];
  onChange: (data: BookingFormData) => void;
}

const TYPE_TABS: { value: BookingType; label: string }[] = [
  { value: 'HOURLY', label: 'Theo giờ' },
  { value: 'EVENT', label: 'Sự kiện' },
  { value: 'LONG_TERM', label: 'Dài hạn' },
];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function BookingForm({
  branchId, initialCourtId, initialDate, initialStart, initialEnd,
  courts, onChange,
}: BookingFormProps) {
  const activeCourts = courts.filter((c) => c.status === 'ACTIVE');

  const [bookingType, setBookingType] = useState<BookingType>('HOURLY');
  const [courtId, setCourtId] = useState(initialCourtId ?? activeCourts[0]?.id ?? '');
  const [date, setDate] = useState(initialDate ?? todayStr());
  const [startTime, setStartTime] = useState(initialStart ?? '');
  const [endTime, setEndTime] = useState(initialEnd ?? '');

  // EVENT fields
  const [eventName, setEventName] = useState('');
  const [numParticipants, setNumParticipants] = useState(1);
  const [numCourts, setNumCourts] = useState(1);
  const [eventDescription, setEventDescription] = useState('');

  // LONG_TERM fields
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [durationMonths, setDurationMonths] = useState(3);

  const courtName = activeCourts.find((c) => c.id === courtId)?.name ?? '';

  // Emit changes
  useEffect(() => {
    onChange({
      bookingType, courtId, courtName, date, startTime, endTime,
      eventName, numParticipants, numCourts, eventDescription,
      weekdays, durationMonths,
    });
  }, [
    bookingType, courtId, courtName, date, startTime, endTime,
    eventName, numParticipants, numCourts, eventDescription,
    weekdays, durationMonths,
  ]);

  return (
    <div className="flex flex-col gap-6">
      {/* Booking type tabs */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Loại đặt sân</label>
        <div className="flex gap-2">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setBookingType(tab.value)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all active:scale-95 ${
                bookingType === tab.value
                  ? 'bg-primary text-white shadow-[0_2px_8px_rgba(73,136,196,0.25)]'
                  : 'bg-grey-50 text-grey-700 hover:bg-grey-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Court selector */}
      {activeCourts.length > 1 && (
        <div className="flex flex-col gap-2">
          <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Chọn sân</label>
          <div className="flex flex-wrap gap-2">
            {activeCourts.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setCourtId(c.id); setStartTime(''); setEndTime(''); }}
                className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-colors ${
                  courtId === c.id
                    ? 'bg-primary text-white'
                    : 'bg-grey-50 text-grey-700 hover:bg-grey-100'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Date */}
      <DatePicker
        label={bookingType === 'LONG_TERM' ? 'Ngày bắt đầu' : 'Ngày'}
        value={date}
        onChange={(d) => { setDate(d); setStartTime(''); setEndTime(''); }}
        minDate={todayStr()}
      />

      {/* Schedule grid for time selection */}
      <MiniScheduleGrid
        branchId={branchId}
        courtId={courtId}
        date={date}
        selectedStart={startTime}
        selectedEnd={endTime}
        onSelectSlot={(start, end) => { setStartTime(start); setEndTime(end); }}
      />

      {/* EVENT fields */}
      {bookingType === 'EVENT' && (
        <div className="flex flex-col gap-4 p-4 rounded-2xl bg-grey-25 border border-grey-100">
          <h4 className="text-sm font-bold text-grey-900">Thông tin sự kiện</h4>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-grey-400">Tên sự kiện</label>
            <input
              type="text"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              placeholder="VD: Giải đấu giao lưu Q1"
              className="h-12 rounded-xl border border-grey-100 px-3 text-sm outline-none transition-shadow hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-grey-400">Số người tham gia</label>
              <input
                type="number"
                min={1}
                value={numParticipants}
                onChange={(e) => setNumParticipants(Math.max(1, Number(e.target.value)))}
                className="h-12 rounded-xl border border-grey-100 px-3 text-sm outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-grey-400">Số sân cần</label>
              <input
                type="number"
                min={1}
                value={numCourts}
                onChange={(e) => setNumCourts(Math.max(1, Number(e.target.value)))}
                className="h-12 rounded-xl border border-grey-100 px-3 text-sm outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-grey-400">Mô tả (tùy chọn)</label>
            <textarea
              value={eventDescription}
              onChange={(e) => setEventDescription(e.target.value)}
              rows={3}
              className="rounded-xl border border-grey-100 px-3 py-2.5 text-sm outline-none transition-shadow resize-none focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
            />
          </div>
        </div>
      )}

      {/* LONG_TERM fields */}
      {bookingType === 'LONG_TERM' && (
        <div className="flex flex-col gap-4 p-4 rounded-2xl bg-grey-25 border border-grey-100">
          <h4 className="text-sm font-bold text-grey-900">Thông tin dài hạn</h4>
          <WeekdayPicker value={weekdays} onChange={setWeekdays} />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Thời hạn</label>
            <div className="flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDurationMonths(opt.value)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium transition-all active:scale-95 ${
                    durationMonths === opt.value
                      ? 'bg-primary text-white shadow-[0_2px_8px_rgba(73,136,196,0.25)]'
                      : 'bg-white text-grey-700 border border-grey-100 hover:bg-grey-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `cd apps/web && npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/components/booking-form.tsx
git commit -m "feat(web): add BookingForm component with type selector and conditional fields"
```

---

### Task 11: Booking Page

**Files:**
- Create: `src/app/(booking)/booking/[branchId]/page.tsx`

**Depends on:** Tasks 7, 9, 10 (layout, BookingSummary, BookingForm)

- [ ] **Step 1: Create page**

```tsx
// src/app/(booking)/booking/[branchId]/page.tsx
'use client';

import { useEffect, useState, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SpinnerGap, CaretLeft } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { calculatePrice, formatVnd } from '@/lib/booking-utils';
import { BookingForm, type BookingFormData } from '@/components/booking-form';
import { BookingSummary } from '@/components/booking-summary';

interface Branch {
  id: string;
  name: string;
  default_price: number;
  peak_price: number | null;
  off_peak_price: number | null;
  courts: Array<{
    id: string;
    name: string;
    type: string;
    surface: string;
    has_lighting: boolean;
    status: string;
  }>;
}

export default function BookingPage({ params }: { params: Promise<{ branchId: string }> }) {
  const { branchId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [branch, setBranch] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<BookingFormData | null>(null);

  // Pre-fill from query params
  const initialCourtId = searchParams.get('courtId') ?? undefined;
  const initialDate = searchParams.get('date') ?? undefined;
  const initialStart = searchParams.get('start') ?? undefined;
  const initialEnd = searchParams.get('end') ?? undefined;

  useEffect(() => {
    api(`/api/v1/branches/${branchId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = await res.json();
        setBranch(json.data);
      })
      .catch(() => {
        toast.error('Không thể tải thông tin cơ sở');
        router.push('/branches');
      })
      .finally(() => setLoading(false));
  }, [branchId, router]);

  async function handleSubmit() {
    if (!formData || !branch) return;

    const { bookingType, courtId, date, startTime, endTime } = formData;
    if (!courtId || !startTime || !endTime) {
      toast.error('Vui lòng chọn sân và giờ');
      return;
    }
    if (bookingType === 'EVENT' && !formData.eventName.trim()) {
      toast.error('Vui lòng nhập tên sự kiện');
      return;
    }
    if (bookingType === 'LONG_TERM' && formData.weekdays.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 ngày trong tuần');
      return;
    }

    setSubmitting(true);

    const body: Record<string, unknown> = {
      booking_type: bookingType,
      court_id: courtId,
      branch_id: branchId,
      start_time: startTime,
      end_time: endTime,
    };

    if (bookingType === 'HOURLY' || bookingType === 'EVENT') {
      body.date = date;
    }

    if (bookingType === 'EVENT') {
      body.event = {
        event_name: formData.eventName,
        num_participants: formData.numParticipants,
        num_courts: formData.numCourts,
        description: formData.eventDescription || undefined,
      };
    }

    if (bookingType === 'LONG_TERM') {
      body.long_term = {
        weekdays: formData.weekdays,
        duration_months: formData.durationMonths,
        start_date: date,
      };
    }

    try {
      const res = await api('/api/v1/bookings', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      const json = await res.json();

      if (!res.ok) {
        const code = json.error?.code;
        if (code === 'SLOT_TAKEN') {
          toast.error('Khung giờ này vừa được đặt. Vui lòng chọn khung giờ khác');
        } else {
          toast.error(json.error?.message ?? 'Đã xảy ra lỗi');
        }
        setSubmitting(false);
        return;
      }

      router.push(`/booking/${json.data.id}/payment`);
    } catch {
      toast.error('Đã xảy ra lỗi. Vui lòng thử lại');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!branch) return null;

  return (
    <div className="flex flex-col gap-6">
      {/* Back link */}
      <a
        href={`/branches/${branchId}`}
        className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit"
      >
        <CaretLeft size={16} />
        Quay lại {branch.name}
      </a>

      <h1 className="text-2xl font-bold text-grey-900">Đặt sân</h1>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Form */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-2xl border border-grey-100 p-5">
            <BookingForm
              branchId={branchId}
              initialCourtId={initialCourtId}
              initialDate={initialDate}
              initialStart={initialStart}
              initialEnd={initialEnd}
              courts={branch.courts}
              onChange={setFormData}
            />
          </div>
        </div>

        {/* Summary — desktop sticky, mobile fixed bottom */}
        <div className="hidden lg:block w-80 shrink-0">
          <div className="sticky top-24">
            {formData && (
              <BookingSummary
                branchName={branch.name}
                courtName={formData.courtName}
                bookingType={formData.bookingType}
                date={formData.date}
                startTime={formData.startTime}
                endTime={formData.endTime}
                defaultPrice={branch.default_price}
                peakPrice={branch.peak_price}
                offPeakPrice={branch.off_peak_price}
                numCourts={formData.numCourts}
                weekdays={formData.weekdays}
                durationMonths={formData.durationMonths}
                showSubmit
                submitLabel="Đặt sân"
                onSubmit={handleSubmit}
                submitting={submitting}
              />
            )}
          </div>
        </div>
      </div>

      {/* Mobile fixed bottom bar */}
      {formData && (
        <div className="fixed bottom-0 left-0 right-0 lg:hidden bg-white/80 backdrop-blur-xl border-t border-white/20 px-4 py-3 z-30">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col">
              <span className="text-xs text-grey-400">Tổng cộng</span>
              <span className="text-lg font-bold text-grey-900">
                {formData.startTime && formData.endTime
                  ? formatVnd(calculatePrice({
                      bookingType: formData.bookingType,
                      startTime: formData.startTime,
                      endTime: formData.endTime,
                      defaultPrice: branch.default_price,
                      peakPrice: branch.peak_price,
                      offPeakPrice: branch.off_peak_price,
                      numCourts: formData.numCourts,
                      weekdays: formData.weekdays,
                      durationMonths: formData.durationMonths,
                    }).total)
                  : '—'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!formData.startTime || !formData.endTime || submitting}
              className="h-12 px-8 rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-colors disabled:bg-grey-100 disabled:text-grey-300"
            >
              {submitting ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                'Đặt sân'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `cd apps/web && npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(booking\)/booking/\[branchId\]/page.tsx
git commit -m "feat(web): add booking page with form and summary"
```

---

## Phase 3: Payment Components (parallelizable)

### Task 12: VoucherInput Component

**Files:**
- Create: `src/components/voucher-input.tsx`

- [ ] **Step 1: Create component**

```tsx
// src/components/voucher-input.tsx
'use client';

import { useState } from 'react';
import { Tag, SpinnerGap, X, WarningCircle } from '@phosphor-icons/react';
import { api } from '@/lib/api';

interface VoucherResult {
  valid: boolean;
  code: string;
  name?: string;
  discountAmount: number;
  message: string;
}

interface VoucherInputProps {
  bookingId: string;
  onApply: (result: VoucherResult) => void;
  onRemove: () => void;
  applied: VoucherResult | null;
}

export function VoucherInput({ bookingId, onApply, onRemove, applied }: VoucherInputProps) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleApply() {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;

    setLoading(true);
    setError('');

    try {
      const res = await api('/api/v1/payments/vouchers/validate', {
        method: 'POST',
        body: JSON.stringify({ code: trimmed, booking_id: bookingId }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error?.message ?? 'Mã voucher không hợp lệ');
        setLoading(false);
        return;
      }

      const data = json.data;
      if (!data.valid) {
        setError(data.message);
        setLoading(false);
        return;
      }

      onApply({
        valid: true,
        code: data.code,
        name: data.name,
        discountAmount: data.discount_amount,
        message: data.message,
      });
      setCode('');
    } catch {
      setError('Đã xảy ra lỗi. Vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  }

  if (applied) {
    return (
      <div className="flex flex-col gap-2">
        <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Mã giảm giá</label>
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5">
          <Tag size={16} className="text-emerald-600 shrink-0" />
          <div className="flex-1 min-w-0">
            <span className="text-sm font-medium text-emerald-700">{applied.code}</span>
            <span className="text-xs text-emerald-600 ml-2">{applied.message}</span>
          </div>
          <button
            type="button"
            onClick={onRemove}
            className="shrink-0 w-6 h-6 rounded-full hover:bg-emerald-100 flex items-center justify-center transition-colors"
          >
            <X size={14} className="text-emerald-600" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">Mã giảm giá</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => { setCode(e.target.value); setError(''); }}
          placeholder="Nhập mã voucher"
          className="flex-1 h-12 rounded-xl border border-grey-100 px-3 text-sm outline-none transition-shadow hover:shadow-[0_0_0_1px_rgba(9,25,72,0.16)] focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
        />
        <button
          type="button"
          onClick={handleApply}
          disabled={!code.trim() || loading}
          className="h-12 px-4 rounded-xl bg-grey-50 text-sm font-medium text-grey-700 hover:bg-grey-100 transition-colors disabled:text-grey-300 disabled:cursor-not-allowed shrink-0"
        >
          {loading ? <SpinnerGap className="w-4 h-4 animate-spin" /> : 'Áp dụng'}
        </button>
      </div>
      {error && (
        <div className="flex items-center gap-1.5 text-xs text-error">
          <WarningCircle size={14} className="shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/voucher-input.tsx
git commit -m "feat(web): add VoucherInput component with validation"
```

---

### Task 13: PointsRedeemer Component

**Files:**
- Create: `src/components/points-redeemer.tsx`

- [ ] **Step 1: Create component**

```tsx
// src/components/points-redeemer.tsx
'use client';

import { Coins, WarningCircle } from '@phosphor-icons/react';
import { formatVnd } from '@/lib/booking-utils';

interface PointsRedeemerProps {
  availablePoints: number;
  maxRedeemable: number;
  value: number;
  onChange: (points: number) => void;
  error?: string;
}

const POINTS_TO_VND = 100; // 10 points = 1,000đ → 1 point = 100đ

export function PointsRedeemer({
  availablePoints, maxRedeemable, value, onChange, error,
}: PointsRedeemerProps) {
  if (availablePoints <= 0) return null;

  const maxUsable = Math.min(availablePoints, maxRedeemable);
  const vndValue = value * POINTS_TO_VND;

  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-grey-400 uppercase tracking-wide">
        Điểm tích lũy
      </label>
      <div className="flex items-center gap-2 text-sm text-grey-500">
        <Coins size={16} className="text-amber-500" />
        <span>Bạn có <strong className="text-grey-900">{availablePoints}</strong> điểm (tương đương {formatVnd(availablePoints * POINTS_TO_VND)})</span>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={maxUsable}
          step={10}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 h-2 bg-grey-100 rounded-full appearance-none cursor-pointer accent-primary"
        />
        <div className="flex items-center gap-1.5 shrink-0">
          <input
            type="number"
            min={0}
            max={maxUsable}
            step={10}
            value={value}
            onChange={(e) => {
              const v = Math.min(maxUsable, Math.max(0, Number(e.target.value)));
              onChange(v);
            }}
            className="w-20 h-9 rounded-lg border border-grey-100 px-2 text-sm text-center outline-none focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]"
          />
          <span className="text-xs text-grey-400">điểm</span>
        </div>
      </div>
      {value > 0 && (
        <p className="text-xs text-emerald-600">Giảm {formatVnd(vndValue)}</p>
      )}
      {error && (
        <div className="flex items-center gap-1.5 text-xs text-error">
          <WarningCircle size={14} className="shrink-0" />
          {error}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/components/points-redeemer.tsx
git commit -m "feat(web): add PointsRedeemer component with slider and input"
```

---

## Phase 4: Pages (sequential)

### Task 14: Payment Page

**Files:**
- Create: `src/app/(booking)/booking/[id]/payment/page.tsx`

**Depends on:** Tasks 5, 9, 11, 12, 13, 6 (CountdownTimer, BookingSummary, VoucherInput, PointsRedeemer, PaymentMethodSelector)

- [ ] **Step 1: Create page**

```tsx
// src/app/(booking)/booking/[id]/payment/page.tsx
'use client';

import { useEffect, useState, useCallback, use } from 'react';
import { useRouter } from 'next/navigation';
import { SpinnerGap, CaretLeft } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { formatVnd } from '@/lib/booking-utils';
import { CountdownTimer } from '@/components/countdown-timer';
import { BookingSummary } from '@/components/booking-summary';
import { VoucherInput } from '@/components/voucher-input';
import { PointsRedeemer } from '@/components/points-redeemer';
import { PaymentMethodSelector, type PaymentMethod } from '@/components/payment-method-selector';

interface Booking {
  id: string;
  booking_type: 'HOURLY' | 'EVENT' | 'LONG_TERM';
  branch: { id: string; name: string };
  court: { id: string; name: string };
  date: string | null;
  start_time: string;
  end_time: string;
  total_amount: number;
  service_fee: number;
  status: string;
  expires_at: string;
  event?: { event_name: string; num_courts: number } | null;
  long_term?: { weekdays: number[]; duration_months: number; start_date: string } | null;
}

interface VoucherResult {
  valid: boolean;
  code: string;
  name?: string;
  discountAmount: number;
  message: string;
}

interface LoyaltyInfo {
  active_points: number;
}

function PaymentSummary({
  booking, voucherDiscount, pointsDiscount, onSubmit, submitting, submitDisabled,
}: {
  booking: Booking; voucherDiscount: number; pointsDiscount: number;
  onSubmit: () => void; submitting: boolean; submitDisabled: boolean;
}) {
  const finalAmount = Math.max(0, booking.total_amount - voucherDiscount - pointsDiscount);
  const displayDate = booking.date ?? booking.long_term?.start_date ?? '';

  return (
    <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-4">
      <h3 className="text-base font-bold text-grey-900">Tóm tắt đặt sân</h3>
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between"><span className="text-grey-500">Cơ sở</span><span className="font-medium text-grey-900">{booking.branch.name}</span></div>
        <div className="flex justify-between"><span className="text-grey-500">Sân</span><span className="font-medium text-grey-900">{booking.court.name}</span></div>
        <div className="flex justify-between"><span className="text-grey-500">Ngày</span><span className="font-medium text-grey-900">{displayDate ? displayDate.split('-').reverse().join('/') : '—'}</span></div>
        <div className="flex justify-between"><span className="text-grey-500">Giờ</span><span className="font-medium text-grey-900">{booking.start_time} – {booking.end_time}</span></div>
      </div>
      <div className="h-px bg-grey-100" />
      <div className="flex flex-col gap-2 text-sm">
        <div className="flex justify-between"><span className="text-grey-500">Giá gốc</span><span className="font-medium text-grey-900">{formatVnd(booking.total_amount)}</span></div>
        {voucherDiscount > 0 && <div className="flex justify-between"><span className="text-grey-500">Voucher</span><span className="font-medium text-emerald-600">-{formatVnd(voucherDiscount)}</span></div>}
        {pointsDiscount > 0 && <div className="flex justify-between"><span className="text-grey-500">Điểm tích lũy</span><span className="font-medium text-emerald-600">-{formatVnd(pointsDiscount)}</span></div>}
        <div className="flex justify-between"><span className="text-grey-500">Phí dịch vụ</span><span className="font-medium text-emerald-600">Miễn phí</span></div>
      </div>
      <div className="h-px bg-grey-100" />
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-grey-900">Tổng thanh toán</span>
        <span className="text-xl font-bold text-grey-900">{formatVnd(finalAmount)}</span>
      </div>
      <button
        type="button"
        disabled={submitDisabled || submitting}
        onClick={onSubmit}
        className="h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center hover:bg-primary-pressed transition-colors disabled:bg-grey-100 disabled:text-grey-300 disabled:cursor-not-allowed"
      >
        {submitting ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Thanh toán'}
      </button>
    </div>
  );
}

export default function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = use(params);
  const router = useRouter();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [loyalty, setLoyalty] = useState<LoyaltyInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [voucher, setVoucher] = useState<VoucherResult | null>(null);
  const [pointsToUse, setPointsToUse] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);

  useEffect(() => {
    Promise.all([
      api(`/api/v1/bookings/${bookingId}`).then((r) => r.json()),
      api('/api/v1/loyalty/me/points').then((r) => r.json()).catch(() => ({ data: null })),
    ])
      .then(([bookingJson, loyaltyJson]) => {
        const b = bookingJson.data;
        if (!b || b.status !== 'PENDING') {
          toast.error('Booking không hợp lệ hoặc đã hết hạn');
          router.push('/branches');
          return;
        }
        setBooking(b);
        if (loyaltyJson.data) {
          setLoyalty(loyaltyJson.data);
        }
      })
      .catch(() => {
        toast.error('Không thể tải thông tin booking');
        router.push('/branches');
      })
      .finally(() => setLoading(false));
  }, [bookingId, router]);

  const handleExpired = useCallback(() => {
    toast.error('Phiên đặt sân đã hết hạn');
    router.push('/branches');
  }, [router]);

  async function handleSubmit() {
    if (!paymentMethod || !booking) {
      toast.error('Vui lòng chọn phương thức thanh toán');
      return;
    }

    setSubmitting(true);

    try {
      const res = await api(`/api/v1/payments/${bookingId}/create`, {
        method: 'POST',
        body: JSON.stringify({
          method: paymentMethod,
          voucher_code: voucher?.code ?? undefined,
          points_to_use: pointsToUse > 0 ? pointsToUse : undefined,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        const code = json.error?.code;
        if (code === 'BOOKING_EXPIRED') {
          handleExpired();
          return;
        }
        if (code === 'ALREADY_PAID') {
          router.push(`/booking/${bookingId}/success`);
          return;
        }
        if (code === 'PAYMENT_EXISTS') {
          toast.warning('Giao dịch đang xử lý. Vui lòng đợi.');
          setSubmitting(false);
          return;
        }
        toast.error(json.error?.message ?? 'Thanh toán thất bại');
        setSubmitting(false);
        return;
      }

      // Redirect to PayOS payment URL
      const paymentUrl = json.data.payment_url;
      if (paymentUrl) {
        window.location.href = paymentUrl;
      }
    } catch {
      toast.error('Đã xảy ra lỗi. Vui lòng thử lại');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!booking) return null;

  const voucherDiscount = voucher?.discountAmount ?? 0;
  const pointsDiscount = pointsToUse * 100; // 10 points = 1,000đ → 1 point = 100đ
  const maxPointsVnd = Math.max(0, booking.total_amount - voucherDiscount);
  const maxPointsRedeemable = Math.floor(maxPointsVnd / 100);

  return (
    <div className="flex flex-col gap-6">
      {/* Back */}
      <button
        onClick={() => router.back()}
        className="flex items-center gap-1.5 text-sm text-grey-500 hover:text-primary transition-colors w-fit"
      >
        <CaretLeft size={16} />
        Quay lại
      </button>

      <h1 className="text-2xl font-bold text-grey-900">Thanh toán</h1>

      {/* Countdown */}
      <CountdownTimer expiresAt={booking.expires_at} onExpired={handleExpired} />

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Payment form */}
        <div className="flex-1 min-w-0 flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-6">
            <VoucherInput
              bookingId={bookingId}
              applied={voucher}
              onApply={(v) => { setVoucher(v); setPointsToUse(0); }}
              onRemove={() => { setVoucher(null); setPointsToUse(0); }}
            />

            {loyalty && loyalty.active_points > 0 && (
              <PointsRedeemer
                availablePoints={loyalty.active_points}
                maxRedeemable={maxPointsRedeemable}
                value={pointsToUse}
                onChange={setPointsToUse}
              />
            )}

            <PaymentMethodSelector value={paymentMethod} onChange={setPaymentMethod} />
          </div>

          {/* Mobile submit */}
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!paymentMethod || submitting}
            className="lg:hidden h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-colors disabled:bg-grey-100 disabled:text-grey-300"
          >
            {submitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              `Thanh toán ${formatVnd(Math.max(0, booking.total_amount - voucherDiscount - pointsDiscount))}`
            )}
          </button>
        </div>

        {/* Summary — desktop */}
        <div className="hidden lg:block w-80 shrink-0">
          <div className="sticky top-24">
            <PaymentSummary
              booking={booking}
              voucherDiscount={voucherDiscount}
              pointsDiscount={pointsDiscount}
              onSubmit={handleSubmit}
              submitting={submitting}
              submitDisabled={!paymentMethod}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify**

Run: `cd apps/web && npx tsc --noEmit`

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(booking\)/booking/\[id\]/payment/page.tsx
git commit -m "feat(web): add payment page with voucher, points, and method selection"
```

---

### Task 15: Success Page

**Files:**
- Create: `src/app/(booking)/booking/[id]/success/page.tsx`

- [ ] **Step 1: Create page**

```tsx
// src/app/(booking)/booking/[id]/success/page.tsx
'use client';

import { useEffect, useState, useRef, use } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle, SpinnerGap, Clock, CalendarCheck } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { formatVnd } from '@/lib/booking-utils';

type Status = 'polling' | 'success' | 'timeout';

interface BookingDetail {
  id: string;
  branch: { name: string };
  court: { name: string };
  date: string | null;
  start_time: string;
  end_time: string;
  final_amount: number;
  booking_type: string;
  long_term?: { start_date: string } | null;
}

export default function SuccessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = use(params);
  const router = useRouter();
  const [status, setStatus] = useState<Status>('polling');
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const pollCount = useRef(0);

  useEffect(() => {
    const interval = setInterval(async () => {
      pollCount.current += 1;

      try {
        const res = await api(`/api/v1/payments/${bookingId}/status`);
        const json = await res.json();

        if (json.data?.payment_status === 'COMPLETED') {
          clearInterval(interval);
          // Fetch booking detail for confirmation
          const bRes = await api(`/api/v1/bookings/${bookingId}`);
          const bJson = await bRes.json();
          setBooking(bJson.data);
          setStatus('success');
          return;
        }
      } catch {
        // keep polling
      }

      if (pollCount.current >= 15) { // 15 × 2s = 30s
        clearInterval(interval);
        setStatus('timeout');
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [bookingId]);

  if (status === 'polling') {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <SpinnerGap className="w-10 h-10 text-primary animate-spin" />
        <p className="text-grey-500 text-sm">Đang xác nhận thanh toán...</p>
      </div>
    );
  }

  if (status === 'timeout') {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 max-w-md mx-auto text-center">
        <Clock size={48} className="text-amber-400" />
        <h2 className="text-xl font-bold text-grey-900">Thanh toán đang được xử lý</h2>
        <p className="text-sm text-grey-500">
          Bạn sẽ nhận thông báo khi thanh toán hoàn tất.
        </p>
        <a
          href="/history"
          className="h-12 px-6 rounded-[14px] bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-pressed transition-colors"
        >
          Xem lịch sử đặt sân
        </a>
      </div>
    );
  }

  const displayDate = booking?.date ?? booking?.long_term?.start_date ?? '';

  return (
    <div className="flex flex-col items-center justify-center py-16 gap-6 max-w-md mx-auto text-center">
      <CheckCircle size={64} weight="fill" className="text-emerald-500" />
      <h2 className="text-2xl font-bold text-grey-900">Đặt sân thành công!</h2>

      {booking && (
        <div className="w-full bg-white rounded-2xl border border-grey-100 p-5 flex flex-col gap-3 text-left">
          <div className="flex items-center gap-2 text-sm">
            <CalendarCheck size={18} className="text-primary shrink-0" />
            <span className="font-medium text-grey-900">{booking.branch.name}</span>
          </div>
          <div className="flex flex-col gap-1.5 text-sm text-grey-500 pl-[26px]">
            <p>Sân: <span className="text-grey-900">{booking.court.name}</span></p>
            <p>Ngày: <span className="text-grey-900">{formatDateVn(displayDate)}</span></p>
            <p>Giờ: <span className="text-grey-900">{booking.start_time} – {booking.end_time}</span></p>
            <p>Thanh toán: <span className="text-grey-900 font-medium">{formatVnd(booking.final_amount)}</span></p>
          </div>
        </div>
      )}

      <div className="flex gap-3 w-full">
        <a
          href={`/history/${bookingId}`}
          className="flex-1 h-12 rounded-[14px] border border-grey-100 text-grey-700 font-bold text-sm flex items-center justify-center hover:bg-grey-50 transition-colors"
        >
          Xem chi tiết
        </a>
        <a
          href="/branches"
          className="flex-1 h-12 rounded-[14px] bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-pressed transition-colors"
        >
          Đặt sân tiếp
        </a>
      </div>
    </div>
  );
}

function formatDateVn(dateStr: string): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/app/\(booking\)/booking/\[id\]/success/page.tsx
git commit -m "feat(web): add booking success page with payment polling"
```

---

### Task 16: Cancel Page

**Files:**
- Create: `src/app/(booking)/booking/[id]/cancel/page.tsx`

- [ ] **Step 1: Create page**

```tsx
// src/app/(booking)/booking/[id]/cancel/page.tsx
'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { Warning, SpinnerGap } from '@phosphor-icons/react';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';
import { CountdownTimer } from '@/components/countdown-timer';

interface BookingInfo {
  id: string;
  status: string;
  expires_at: string;
  branch: { id: string };
}

export default function CancelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: bookingId } = use(params);
  const router = useRouter();

  const [booking, setBooking] = useState<BookingInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [expired, setExpired] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    api(`/api/v1/bookings/${bookingId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const json = await res.json();
        const b = json.data;
        setBooking(b);
        if (b.status === 'CANCELLED' || new Date(b.expires_at) < new Date()) {
          setExpired(true);
        }
      })
      .catch(() => {
        toast.error('Không thể tải thông tin booking');
        router.push('/branches');
      })
      .finally(() => setLoading(false));
  }, [bookingId, router]);

  async function handleCancel() {
    setCancelling(true);
    try {
      const res = await api(`/api/v1/bookings/${bookingId}/cancel`, { method: 'POST' });
      if (!res.ok) {
        const json = await res.json();
        toast.error(json.error?.message ?? 'Không thể hủy booking');
        setCancelling(false);
        return;
      }
      toast.success('Booking đã được hủy');
      router.push('/branches');
    } catch {
      toast.error('Đã xảy ra lỗi');
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <SpinnerGap className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (expired || !booking) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 max-w-md mx-auto text-center">
        <Warning size={48} className="text-grey-400" />
        <h2 className="text-xl font-bold text-grey-900">Phiên đặt sân đã hết hạn</h2>
        <a
          href="/branches"
          className="h-12 px-6 rounded-[14px] bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-pressed transition-colors"
        >
          Đặt sân mới
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 gap-6 max-w-md mx-auto text-center">
      <Warning size={48} className="text-amber-400" />
      <h2 className="text-xl font-bold text-grey-900">Thanh toán chưa hoàn tất</h2>
      <p className="text-sm text-grey-500">
        Bạn có thể thử lại hoặc hủy đặt sân.
      </p>

      {booking.expires_at && (
        <CountdownTimer expiresAt={booking.expires_at} onExpired={() => setExpired(true)} />
      )}

      {/* Confirmation dialog */}
      {showConfirm && (
        <div className="w-full bg-error-light border border-error/20 rounded-2xl p-4 text-left">
          <p className="text-sm text-error font-medium mb-3">
            Chính sách không hoàn tiền. Bạn có chắc chắn muốn hủy không?
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowConfirm(false)}
              className="flex-1 h-10 rounded-xl border border-grey-100 text-sm font-medium text-grey-700 hover:bg-white transition-colors"
            >
              Không
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={cancelling}
              className="flex-1 h-10 rounded-xl bg-error text-white text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
            >
              {cancelling ? 'Đang hủy...' : 'Xác nhận hủy'}
            </button>
          </div>
        </div>
      )}

      {!showConfirm && (
        <div className="flex gap-3 w-full">
          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            className="flex-1 h-12 rounded-[14px] border border-grey-100 text-grey-700 font-bold text-sm flex items-center justify-center hover:bg-grey-50 transition-colors"
          >
            Hủy đặt sân
          </button>
          <a
            href={`/booking/${bookingId}/payment`}
            className="flex-1 h-12 rounded-[14px] bg-primary text-white font-bold text-sm flex items-center justify-center hover:bg-primary-pressed transition-colors"
          >
            Thử lại
          </a>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/app/\(booking\)/booking/\[id\]/cancel/page.tsx
git commit -m "feat(web): add booking cancel page with confirmation dialog"
```

---

## Phase 5: Integration

### Task 17: Branch Detail Page — Slot Click + Auth Gate

**Files:**
- Modify: `src/app/(public)/branches/[id]/page.tsx`

**Depends on:** Task 3 (ScheduleGrid with onSlotClick)

- [ ] **Step 1: Import useAuthStore and useRouter**

At the top of `src/app/(public)/branches/[id]/page.tsx`, add `useRouter` and `useAuthStore`:

```tsx
import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
```

And import the auth store:

```tsx
import { useAuthStore } from '@/stores/auth-store';
```

- [ ] **Step 2: Add router and auth inside the component**

After the existing state declarations in `BranchDetailPage`, add:

```tsx
const router = useRouter();
const { isAuthenticated } = useAuthStore();
```

- [ ] **Step 3: Add slot click handler**

Add a function before the `return`:

```tsx
function handleSlotClick(slot: { start: string; end: string }) {
  const bookingUrl = `/booking/${id}?courtId=${selectedCourtId}&date=${selectedDate}&start=${slot.start}&end=${slot.end}`;
  if (!isAuthenticated) {
    router.push(`/login?redirect=${encodeURIComponent(bookingUrl)}`);
    return;
  }
  router.push(bookingUrl);
}
```

- [ ] **Step 4: Pass onSlotClick to ScheduleGrid**

Replace `<ScheduleGrid slots={slots} />` with:

```tsx
<ScheduleGrid slots={slots} onSlotClick={handleSlotClick} />
```

- [ ] **Step 5: Update the "Đặt sân ngay" CTA link with auth gate**

Replace the existing CTA `<a>` at the bottom of the schedule panel:

```tsx
<button
  type="button"
  onClick={() => {
    const bookingUrl = `/booking/${id}`;
    if (!isAuthenticated) {
      router.push(`/login?redirect=${encodeURIComponent(bookingUrl)}`);
      return;
    }
    router.push(bookingUrl);
  }}
  className="h-12 rounded-[14px] bg-primary text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-primary-pressed transition-colors w-full"
>
  <CheckSquare size={20} />
  Đặt sân ngay
</button>
```

- [ ] **Step 6: Verify**

Run: `cd apps/web && npx tsc --noEmit`

- [ ] **Step 7: Commit**

```bash
git add apps/web/src/app/\(public\)/branches/\[id\]/page.tsx
git commit -m "feat(web): wire schedule slot clicks to booking page with auth gate"
```

---

## Phase 6: Smoke Test

### Task 18: End-to-End Verification

- [ ] **Step 1: Start dev servers**

Run: `cd /home/eddiesngu/Desktop/Dang/Nhung && pnpm dev:apps`

- [ ] **Step 2: Verify routes load**

Open in browser and confirm no crashes:
- `http://localhost:3000/branches` — existing, should still work
- `http://localhost:3000/branches/{any-id}` — click an available slot → should redirect to login (if not logged in) or booking page
- `http://localhost:3000/booking/{branch-id}` — booking form should render with court selector, date picker, schedule grid
- `http://localhost:3000/booking/{branch-id}?courtId=xxx&date=2026-03-28&start=08:00&end=09:00` — form should pre-fill

- [ ] **Step 3: Verify TypeScript**

Run: `cd apps/web && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Commit any fixes**

If any TypeScript errors or runtime issues found, fix and commit.

---

## Parallelism Guide

For subagent-driven execution:

| Phase | Tasks | Can Parallelize? |
|-------|-------|-----------------|
| 1 | Tasks 1-7 | All 7 in parallel |
| 2 | Tasks 8-11 | 8 and 9 in parallel, then 10, then 11 |
| 3 | Tasks 12-13 | Both in parallel |
| 4 | Tasks 14-16 | All 3 in parallel (each only depends on Phase 1 components) |
| 5 | Task 17 | Alone |
| 6 | Task 18 | Alone (requires all previous) |
