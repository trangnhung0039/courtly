# Booking & Payment Flow — Customer Web App

**Date:** 2026-03-28
**Status:** Approved
**Scope:** apps/web — 4 new pages, 8 new components, updates to existing components

## Decisions

| Decision | Choice | Reason |
|----------|--------|--------|
| Booking types | All 3 (HOURLY, EVENT, LONG_TERM) | Ship full spec |
| Entry point | Both schedule grid click + CTA button | UX: click available slot → pre-fill; CTA → blank form |
| Data passing | URL query params | Survives refresh, shareable |
| Payment page | Separate page `/booking/[id]/payment` | PayOS returnUrl/cancelUrl need distinct landing pages |
| Form layout | Single-page form + sticky summary panel | 3 types share 80% fields; wizard overkill for HOURLY |
| Form architecture | Single form, conditional sections per type | Avoids duplicating court/date/time logic |
| Route group | New `(booking)` group with minimal auth layout | `(main)` has sidebar that constrains width; booking needs full viewport |
| Auto-apply voucher | Deferred | Backend endpoint for listing applicable vouchers does not exist yet |

## Route Group: `(booking)`

Booking pages need full viewport width (2-column form + summary). The existing `(main)` layout constrains content with sidebar + `md:ml-60`. Create a new `(booking)` route group with:

- `apps/web/src/app/(booking)/layout.tsx` — authenticated layout, header only (no sidebar, no bottom nav)
- Auth gate: redirect to `/login?redirect=...` preserving full URL with query params
- Max-width 1200px, px-6 md:px-8

## Pages

### 1. Booking Page (`/booking/[branchId]`)

**Route:** `apps/web/src/app/(booking)/booking/[branchId]/page.tsx`

**Layout:**
- Desktop: 2 columns — form left (flex-1), summary right (w-80, sticky top-24)
- Mobile: 1 column, fixed bottom bar showing total + "Tiếp tục" button

**Entry points & pre-fill:**
- From schedule grid slot click: `/booking/[branchId]?courtId=xxx&date=2026-03-28&start=08:00&end=09:00`
- From "Đặt sân ngay" CTA: `/booking/[branchId]` (blank form)

**Auth gate:** Unauthenticated users redirect to `/login?redirect=/booking/[branchId]?...` → return after login with pre-fill preserved.

**Form structure:**

1. **Booking type selector** — 3 horizontal pills: "Theo giờ" (default) | "Sự kiện" | "Dài hạn"

2. **Common fields (always visible):**
   - Court selector (pills, fetched from branch detail API)
   - Date picker (existing DatePicker component, add `minDate` prop = today). HOURLY/EVENT: single date. LONG_TERM: start date
   - Start time + end time (select or click on mini schedule grid)
   - Mini schedule grid showing realtime availability for selected court+date

**Real-time schedule updates:**
- Join socket room `court:{courtId}` when a court is selected
- On `court:schedule_update` event → re-fetch schedule for selected court+date
- Leave room on court change or unmount

3. **EVENT-only fields** (visible when type = EVENT):
   - Event name (text input, required)
   - Number of participants (number input, required, >0)
   - Number of courts needed (number input, required, ≥1)
   - Description (textarea, optional)

4. **LONG_TERM-only fields** (visible when type = LONG_TERM):
   - Weekday picker (multi-select pills: T2, T3, T4, T5, T6, T7, CN)
   - Duration select (1/3/6/12 months)
   - Display discount info: 3mo→10%, 6mo→15%, 12mo→20%

**Summary panel:**
- Branch name + court name
- HOURLY/EVENT: date + time range. LONG_TERM: start_date, weekdays, duration (top-level `date` is null for LONG_TERM)
- Unit price (auto-detect peak/off-peak/default by selected time)
- Price calculation breakdown
- LONG_TERM: total sessions, discount %, discounted price
- EVENT: × number of courts
- Service fee (Miễn phí)
- **Total** (bold, large)
- "Đặt sân" button → `POST /api/v1/bookings` → redirect to `/booking/[id]/payment`

**Error handling:**
- `SLOT_TAKEN` → toast + highlight slot red on grid
- `COURT_LOCKED` / `BRANCH_INACTIVE` → disable court pill
- `OUTSIDE_HOURS` → disable out-of-range slots
- `SLOT_MAINTENANCE` → shown on grid, not clickable

### 2. Payment Page (`/booking/[id]/payment`)

**Route:** `apps/web/src/app/(booking)/booking/[id]/payment/page.tsx`

**Entry:** Redirect from booking page after creating PENDING booking. Fetches booking detail from `GET /api/v1/bookings/:id`.

**Layout:**
- Desktop: 2 columns — payment form left, booking summary right (sticky)
- Mobile: 1 column, summary on top, form below

**Countdown timer:**
- Banner at top showing countdown from `expires_at`. Format: "Hoàn tất thanh toán trong **09:32**"
- When expired → redirect to booking page + toast "Phiên đặt sân đã hết hạn"

**Payment form:**

1. **Voucher section:**
   - Text input + "Áp dụng" button
   - Calls `POST /api/v1/payments/vouchers/validate` → shows preview: "Giảm 10% (tối đa 15.000đ)" or error
   - Applied: show tag with remove button, update summary

2. **Points redemption:**
   - Shows "Bạn có X điểm (tương đương Y₫)"
   - Slider or number input to select points (10 points = 1.000đ)
   - Applied AFTER voucher, updates summary realtime
   - Hidden if user has 0 points

3. **Payment method:**
   - Radio list with logos: Chuyển khoản (VietQR) | MoMo | ZaloPay | VNPay | ShopeePay

4. **"Thanh toán" button:**
   - Calls `POST /api/v1/payments/:bookingId/create` with method, voucher_code, points_to_use
   - Receives `payment_url` → redirect to PayOS
   - Loading spinner on button during API call

**Booking summary (right panel):**
- Branch name, court name
- Date, time, booking type
- Original price
- Voucher discount (if applied, shown as -15.000đ)
- Points discount (if applied)
- Service fee
- **Total payment** (bold)

**Error handling:**
- `BOOKING_EXPIRED` → redirect to branch detail + toast
- `INVALID_VOUCHER` / `VOUCHER_EXPIRED` / `VOUCHER_USED` → error below voucher input
- `VOUCHER_MIN_ORDER` → specific error message
- `INSUFFICIENT_POINTS` → error + reset slider
- `PAYMENT_EXISTS` → disable "Thanh toán" button, show "Giao dịch đang xử lý. Vui lòng đợi."
- `ALREADY_PAID` → redirect to `/booking/[id]/success`
- `PAYMENT_FAILED` → toast + allow retry

### 3. Success Page (`/booking/[id]/success`)

**Route:** `apps/web/src/app/(booking)/booking/[id]/success/page.tsx`

PayOS returnUrl landing page.

**Flow:**
1. On load → poll `GET /api/v1/payments/:bookingId/status` every 2 seconds (max 30 seconds)
2. **Pending:** Spinner + "Đang xác nhận thanh toán..."
3. **Success** (payment_status = COMPLETED): Show confirmation card
4. **Timeout** (30s no confirmation): "Thanh toán đang được xử lý. Bạn sẽ nhận thông báo khi hoàn tất." + link to history

**Confirmation card:**
- Large green check circle icon
- "Đặt sân thành công!"
- Branch name, court, date, time
- Amount paid
- Booking short ID
- 2 buttons: "Xem chi tiết booking" → `/history/[id]` | "Đặt sân tiếp" → `/branches`

### 4. Cancel Page (`/booking/[id]/cancel`)

**Route:** `apps/web/src/app/(booking)/booking/[id]/cancel/page.tsx`

PayOS cancelUrl landing page.

**Display:**
- Yellow warning icon
- "Thanh toán chưa hoàn tất"
- Show remaining lock time (if booking not yet expired)
- 2 buttons: "Thử lại" → `/booking/[id]/payment` | "Hủy đặt sân" → confirmation dialog first ("Chính sách không hoàn tiền. Bạn có chắc chắn muốn hủy không?") → call cancel API + redirect `/branches`
- If booking expired → "Phiên đặt sân đã hết hạn" + "Đặt sân mới" button only

## Component Architecture

### New Components

| Component | File | Description |
|-----------|------|-------------|
| `BookingForm` | `components/booking-form.tsx` | Main form: type selector, court/date/time, conditional sections |
| `BookingSummary` | `components/booking-summary.tsx` | Price summary panel. Used on booking + payment pages |
| `MiniScheduleGrid` | `components/mini-schedule-grid.tsx` | Small schedule grid in booking form, clickable to select time |
| `CountdownTimer` | `components/countdown-timer.tsx` | 10-minute countdown on payment page |
| `PaymentMethodSelector` | `components/payment-method-selector.tsx` | Radio list with payment method logos |
| `VoucherInput` | `components/voucher-input.tsx` | Input + validate + discount preview |
| `PointsRedeemer` | `components/points-redeemer.tsx` | Slider/input for selecting points to use |
| `WeekdayPicker` | `components/weekday-picker.tsx` | Multi-select pills T2-CN for LONG_TERM |

### Updated Components

| Component | Change |
|-----------|--------|
| `ScheduleGrid` | Add `onSlotClick` prop, hover state for available slots. Add `pending` status ("Đang chờ TT") and `event` status ("Sự kiện") — currently only handles available/booked/maintenance |
| `DatePicker` | Add `minDate` prop to disable past dates |

### Shared Logic

**`lib/booking-utils.ts`** — Client-side price calculation (preview only, server is source of truth):

```
calculatePrice({ booking_type, hours, default_price, peak_price, off_peak_price, start_time, num_courts, duration_months })
```

- Peak hours: 17:00-21:00
- HOURLY: `price × hours`
- EVENT: `price × hours × num_courts`
- LONG_TERM: `price × hours × sessions_per_month × months × (1 - discount)`
- Discount: 1mo→0%, 3mo→10%, 6mo→15%, 12mo→20%

**Note:** Pricing uses `start_time` to determine the rate for the entire booking duration. Bookings that cross peak/off-peak boundaries use a single rate. This matches backend behavior.

## API Calls

All through existing `lib/api.ts` wrapper:

| Method | Endpoint | Used by |
|--------|----------|---------|
| `GET` | `/api/v1/branches/:id` | Booking page (fetch courts, prices) |
| `GET` | `/api/v1/branches/:id/courts/:courtId/schedule?date=` | Mini schedule grid |
| `POST` | `/api/v1/bookings` | Booking page submit |
| `GET` | `/api/v1/bookings/:id` | Payment, success, cancel pages |
| `POST` | `/api/v1/bookings/:id/cancel` | Cancel page |
| `POST` | `/api/v1/payments/:bookingId/create` | Payment page submit |
| `GET` | `/api/v1/payments/:bookingId/status` | Success page polling |
| `POST` | `/api/v1/payments/vouchers/validate` | Payment page voucher input |

## Design Tokens

Following existing design system from CLAUDE.md:

- **Buttons:** Primary (bg-primary, h-12, rounded-[14px], font-bold). Loading = SpinnerGap
- **Cards/Panels:** bg-white, border border-grey-100, rounded-2xl, p-5
- **Pills/Tabs:** bg-primary text-white (selected) | bg-grey-50 text-grey-700 (unselected), rounded-xl, px-3 py-1.5
- **Inputs:** h-12, rounded-xl, border grey-100, focus ring 3-layer
- **Error text:** text-red text-xs, WarningCircle icon 16px
- **Icons:** Phosphor Icons, 20px inline
- **Responsive:** Mobile-first, single column ≤lg, 2 columns lg+
