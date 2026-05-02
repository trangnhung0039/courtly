# Owner App — Remaining 7 Pages Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the 7 remaining Owner app pages: Finance (overview, bank, report, fees), Tier, Branding, Promotions + update sidebar navigation.

**Architecture:** Each page is a `use client` component fetching data via `api()` from `@/lib/api`. All pages follow existing patterns: stagger animations, Phosphor Icons, design system tokens (primary, grey-*, rounded-2xl, shadow-md cards). Pages gated by tier (Branding=Elite, Promotions=Premium+) show upgrade prompts for lower tiers.

**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind CSS 4, Zustand, Phosphor Icons

---

## File Structure

### New Files
- `apps/owner/src/app/(main)/finance/page.tsx` — Finance overview
- `apps/owner/src/app/(main)/finance/bank/page.tsx` — Bank account management
- `apps/owner/src/app/(main)/finance/report/page.tsx` — Revenue report
- `apps/owner/src/app/(main)/finance/fees/page.tsx` — Fee plans & calculator
- `apps/owner/src/app/(main)/tier/page.tsx` — Tier info & roadmap
- `apps/owner/src/app/(main)/branding/page.tsx` — Elite branding
- `apps/owner/src/app/(main)/promotions/page.tsx` — Promotion management

### Modified Files
- `apps/owner/src/components/app-sidebar.tsx` — Add Finance, Tier, Branding, Promotions nav groups
- `apps/owner/src/components/bottom-nav.tsx` — Update mobile nav with Finance tab

---

## Patterns (Reference for all tasks)

**Card style:** `bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)]`

**Page heading:** `<h1 className="text-2xl font-bold text-grey-900">Title</h1>`

**Button primary:** `h-12 rounded-[14px] bg-primary text-white font-bold text-base hover:bg-primary-pressed transition-colors disabled:bg-grey-25 disabled:text-grey-300`

**Button secondary:** `h-10 rounded-xl border border-grey-100 text-sm font-bold text-grey-700 hover:bg-grey-50 transition-colors`

**Input field:** `h-12 rounded-xl border border-grey-100 px-3 text-base text-grey-900 placeholder:text-grey-300 outline-none transition-shadow focus:shadow-[0_0_0_3px_rgba(73,136,196,0.32),0_0_0_2px_white,0_0_0_1px_#4988C4]`

**Stagger animation:** `className="animate-stagger-in" style={{ '--stagger-index': N } as React.CSSProperties}`

**Loading spinner:** `<SpinnerGap size={28} className="text-primary animate-spin" />`

**Status badge:** `text-xs font-medium px-2.5 py-1 rounded-full` + color classes

**API fetch pattern:**
```tsx
const [data, setData] = useState(null);
const [loading, setLoading] = useState(true);
useEffect(() => {
  async function fetch() {
    try {
      const res = await api('/api/v1/...');
      const json = await res.json();
      if (res.ok) setData(json.data);
      else toast.error(json.error?.message || 'Lỗi');
    } catch { toast.error('Lỗi kết nối'); }
    finally { setLoading(false); }
  }
  fetch();
}, []);
```

---

## Task 1: Update Sidebar & Bottom Nav

**Files:**
- Modify: `apps/owner/src/components/app-sidebar.tsx`
- Modify: `apps/owner/src/components/bottom-nav.tsx`

- [ ] **Step 1:** Update sidebar to add 3 new nav groups with icons:
  - Tài chính: CurrencyDollar → /finance, Bank → /finance/bank, ChartBar → /finance/report, CreditCard → /finance/fees
  - Hạng & Quyền lợi: Trophy → /tier, Crown → /branding, Tag → /promotions

- [ ] **Step 2:** Update bottom nav — replace Verification with Finance (CurrencyDollar → /finance) since finance is used more frequently

- [ ] **Step 3:** Verify navigation renders correctly

---

## Task 2: Finance Overview Page (`/finance`)

**Files:**
- Create: `apps/owner/src/app/(main)/finance/page.tsx`

**API:** `GET /api/v1/owner/finance/report` (no params = current month summary)

- [ ] **Step 1:** Create page with 5 summary stat cards (total revenue, bookings, platform fee, payment fee, net revenue) + 3 quick-link cards to bank/report/fees subpages

---

## Task 3: Bank Account Page (`/finance/bank`)

**Files:**
- Create: `apps/owner/src/app/(main)/finance/bank/page.tsx`

**APIs:**
- `GET /api/v1/owner/finance/bank-account`
- `POST /api/v1/owner/finance/bank-account`

- [ ] **Step 1:** Create page with bank account display (status badge, bank name, account number, holder) + add/edit form (bank select dropdown, account number input, holder name input)

Vietnamese bank list: Vietcombank, VietinBank, BIDV, Agribank, Techcombank, MB Bank, ACB, TPBank, VPBank, Sacombank, HDBank, SHB, VIB, MSB, OCB, LienVietPostBank, SeABank, Eximbank, ABBANK, BacABank, BaoVietBank, CIMB, KienlongBank, NamABank, NCB, PGBank, PublicBank, SCB, UOB, Woori

---

## Task 4: Revenue Report Page (`/finance/report`)

**Files:**
- Create: `apps/owner/src/app/(main)/finance/report/page.tsx`

**APIs:**
- `GET /api/v1/owner/finance/report?from=&to=&branch_id=`
- `GET /api/v1/owner/finance/report/export`

- [ ] **Step 1:** Create page with date range filter + branch filter → summary cards (5 metrics) + branch breakdown table + daily trend (simple bar visualization with divs, no chart library) + export Excel button

---

## Task 5: Fee Plans Page (`/finance/fees`)

**Files:**
- Create: `apps/owner/src/app/(main)/finance/fees/page.tsx`

**APIs:**
- `GET /api/v1/owner/finance/fees`
- `POST /api/v1/owner/finance/fees/calculate`
- `POST /api/v1/owner/finance/fees/upgrade`

- [ ] **Step 1:** Create page with 4 pricing tier cards (Starter/Partner/Premium/Elite) highlighting current plan + fee calculator tool (input revenue → see breakdown) + upgrade button (redirects to PayOS)

---

## Task 6: Tier Page (`/tier`)

**Files:**
- Create: `apps/owner/src/app/(main)/tier/page.tsx`

**APIs:**
- `GET /api/v1/owner/tier`
- `GET /api/v1/owner/tier/history`

- [ ] **Step 1:** Create page with current tier hero card + 5 performance stat cards (bookings, rating, fill rate, cancellation rate, response rate) + tier roadmap (4-step progress) + 6-month history table + benefits list

---

## Task 7: Branding Page (`/branding`)

**Files:**
- Create: `apps/owner/src/app/(main)/branding/page.tsx`

**API:**
- `GET /api/v1/owner/branding`
- `PATCH /api/v1/owner/branding`

- [ ] **Step 1:** Create page with tier gate (show upgrade prompt if not Elite). For Elite: form with display name, tagline (80 char limit), brand color picker (hex input + preview), logo upload, banner upload (1200x400), announcement text, toggles (show rating, show booking count), website/facebook/instagram/phone fields. Live preview card.

---

## Task 8: Promotions Page (`/promotions`)

**Files:**
- Create: `apps/owner/src/app/(main)/promotions/page.tsx`

**APIs:**
- `GET /api/v1/owner/promotions?status=`
- `POST /api/v1/owner/promotions`
- `PATCH /api/v1/owner/promotions/:id`

- [ ] **Step 1:** Create page with tier gate (Premium+ only). Stats header (active count, total uses, auto-apply count). Promotion list with status tabs (all/active/paused/expired). Create promotion form/modal (code input + auto-generate, name, type select percent/fixed, value, target tiers, min order, max uses, uses per user, date range, auto-apply toggle). Edit/pause actions on each card.
