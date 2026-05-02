# Branch & Court Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement Branch & Court module — owner creates/manages branches + courts, customer searches and views schedules.

**Architecture:** Backend follows existing module pattern (routes → controller → service → Prisma). Draft wizard uses Branch table with status=DRAFT and progressive PATCH. Schedule slots computed on-the-fly from branch config + maintenance overlay. Frontend uses App Router + Zustand stores.

**Tech Stack:** Express.js (ESM), Prisma, Redis, Zod, Cloudinary, Nominatim geocoding, Next.js 15, React 19, Tailwind CSS 4, Zustand, Leaflet (mini map only)

**Spec:** `docs/superpowers/specs/2026-03-26-branch-court-module-design.md`

---

## File Structure

### Backend — New/Modified Files

| File | Action | Responsibility |
|------|--------|----------------|
| `apps/api/prisma/schema.prisma` | Modify | Add slotDuration, peakHours, wizardStep; nullable fields for draft |
| `packages/shared/src/constants/branch.js` | Create | AMENITIES, COURT_TYPES, SURFACE_TYPES, SLOT_DURATIONS, labels |
| `packages/shared/src/constants/index.js` | Modify | Re-export branch constants |
| `packages/shared/src/schemas/branch.js` | Modify | Expand amenities, add court/schedule schemas |
| `packages/shared/src/validation/branch.js` | Create | createBranchSchema, updateBranchSchema, searchBranchSchema, etc. |
| `packages/shared/src/validation/index.js` | Modify | Re-export branch validation |
| `apps/api/src/modules/branch/branch.validation.js` | Create | Re-export from shared + backend-only schemas |
| `apps/api/src/modules/branch/branch.service.js` | Create | CRUD, search, draft logic, geocode proxy, image upload |
| `apps/api/src/modules/branch/branch.controller.js` | Create | Request handling for all branch endpoints |
| `apps/api/src/modules/branch/branch.routes.js` | Modify | Wire routes + middleware + court sub-router |
| `apps/api/src/modules/court/court.validation.js` | Create | Court + maintenance + schedule validation |
| `apps/api/src/modules/court/court.service.js` | Create | CRUD, lock/unlock, schedule generation, maintenance |
| `apps/api/src/modules/court/court.controller.js` | Create | Request handling for court endpoints |
| `apps/api/src/modules/court/court.routes.js` | Modify | Wire routes (mergeParams for branchId) |
| `apps/api/src/middleware/rate-limit.js` | Modify | Add geocodeLimiter |
| `apps/api/src/app.js` | Modify | Remove standalone court routes mount (courts are branch-scoped) |

### Owner Frontend — New Files

| File | Responsibility |
|------|----------------|
| `apps/owner/src/lib/api.ts` | API client (copy from web, adjust port) |
| `apps/owner/src/stores/auth-store.ts` | Auth state (copy from web, adjust for OWNER role) |
| `apps/owner/src/app/(main)/layout.tsx` | Main layout with sidebar + header |
| `apps/owner/src/components/owner-header.tsx` | Owner app header |
| `apps/owner/src/components/owner-sidebar.tsx` | Owner app sidebar |
| `apps/owner/src/components/owner-bottom-nav.tsx` | Mobile bottom nav |
| `apps/owner/src/stores/sidebar-store.ts` | Sidebar collapse state |
| `apps/owner/src/app/(main)/branches/page.tsx` | Branch list page |
| `apps/owner/src/app/(main)/branches/new/page.tsx` | Branch wizard page |
| `apps/owner/src/components/branch-wizard/step-basic.tsx` | Wizard step 1 |
| `apps/owner/src/components/branch-wizard/step-address.tsx` | Wizard step 2 |
| `apps/owner/src/components/branch-wizard/step-courts.tsx` | Wizard step 3 |
| `apps/owner/src/components/branch-wizard/step-confirm.tsx` | Wizard step 4 |
| `apps/owner/src/stores/branch-wizard-store.ts` | Wizard UI state |
| `apps/owner/src/app/(main)/branches/[id]/page.tsx` | Branch detail/edit |
| `apps/owner/src/app/(main)/branches/[id]/courts/page.tsx` | Court management |
| `apps/owner/src/app/(main)/branches/[id]/schedule/page.tsx` | Schedule + maintenance |
| `apps/owner/src/components/schedule-grid.tsx` | Schedule grid component (shared) |
| `apps/owner/src/components/image-uploader.tsx` | Multi-image upload component |

### Customer Frontend — New Files

| File | Responsibility |
|------|----------------|
| `apps/web/src/app/(main)/branches/page.tsx` | Branch search page |
| `apps/web/src/app/(main)/branches/[id]/page.tsx` | Branch detail page |
| `apps/web/src/components/branch-card.tsx` | Branch card for search results |
| `apps/web/src/components/branch-filters.tsx` | Search filters sidebar/sheet |
| `apps/web/src/components/schedule-grid.tsx` | Read-only schedule grid |

---

## Group 1: Schema & Shared Package (Tasks 1-3)

### Task 1: Update Prisma Schema

**Files:**
- Modify: `apps/api/prisma/schema.prisma`

- [ ] **Step 1: Add new fields and make draft-required fields nullable**

In the `Branch` model, add 3 new fields and change 9 fields to nullable:

```prisma
model Branch {
  // ... existing fields, change these to nullable:
  address       String?      @db.VarChar(255)          // was String
  city          String?      @db.VarChar(50)            // was String
  district      String?      @db.VarChar(50)            // was String
  openingHour   DateTime?    @map("opening_hour") @db.Time()   // was DateTime
  closingHour   DateTime?    @map("closing_hour") @db.Time()   // was DateTime
  defaultPrice  Int?         @map("default_price")      // was Int
  contactName   String?      @map("contact_name") @db.VarChar(100)  // was String
  contactPhone  String?      @map("contact_phone") @db.VarChar(11)  // was String
  contactEmail  String?      @map("contact_email") @db.VarChar(255) // was String

  // ADD these 3 new fields (after closingHour):
  slotDuration  Int          @default(60) @map("slot_duration")
  peakHours     Json         @default("[]") @map("peak_hours") @db.JsonB
  wizardStep    Int          @default(1) @map("wizard_step")
}
```

- [ ] **Step 2: Push schema changes**

Run: `cd apps/api && pnpm db:push`
Expected: Schema synced, no errors

- [ ] **Step 3: Generate Prisma client**

Run: `cd apps/api && pnpm db:generate`
Expected: Prisma Client generated

- [ ] **Step 4: Commit**

```bash
git add apps/api/prisma/schema.prisma
git commit -m "feat(schema): add branch draft fields, slot duration, peak hours"
```

---

### Task 2: Add Branch Constants to Shared Package

**Files:**
- Create: `packages/shared/src/constants/branch.js`
- Modify: `packages/shared/src/constants/index.js`

- [ ] **Step 1: Create branch constants**

```javascript
// packages/shared/src/constants/branch.js

/** @type {const} */
export const AMENITIES = [
  'parking', 'changing_room', 'shower', 'lighting',
  'air_conditioning', 'wifi', 'pro_shop', 'canteen',
  'locker', 'water_dispenser',
];

export const AMENITY_LABELS = {
  parking: 'Bãi đỗ xe',
  changing_room: 'Phòng thay đồ',
  shower: 'Nhà tắm',
  lighting: 'Hệ thống đèn',
  air_conditioning: 'Điều hòa',
  wifi: 'WiFi',
  pro_shop: 'Cửa hàng dụng cụ',
  canteen: 'Căn-tin',
  locker: 'Tủ khóa',
  water_dispenser: 'Máy nước',
};

/** @type {const} */
export const COURT_TYPES = ['single', 'double', 'multi'];

export const COURT_TYPE_LABELS = {
  single: 'Đơn',
  double: 'Đôi',
  multi: 'Đa năng',
};

/** @type {const} */
export const SURFACE_TYPES = ['pvc', 'wood', 'concrete', 'synthetic'];

export const SURFACE_TYPE_LABELS = {
  pvc: 'PVC',
  wood: 'Gỗ',
  concrete: 'Bê tông',
  synthetic: 'Nhựa tổng hợp',
};

export const SLOT_DURATIONS = [30, 60, 90, 120];

export const COURT_STATUS = {
  ACTIVE: 'ACTIVE',
  LOCKED: 'LOCKED',
};
```

- [ ] **Step 2: Re-export from constants index**

Add to `packages/shared/src/constants/index.js`:
```javascript
export * from './branch.js';
```

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/constants/branch.js packages/shared/src/constants/index.js
git commit -m "feat(shared): add branch, court, amenity constants"
```

---

### Task 3: Add Branch Validation Schemas to Shared Package

**Files:**
- Modify: `packages/shared/src/schemas/branch.js`
- Create: `packages/shared/src/validation/branch.js`
- Modify: `packages/shared/src/validation/index.js`

- [ ] **Step 1: Expand base schemas**

Replace `packages/shared/src/schemas/branch.js`:

```javascript
import { z } from 'zod';
import { AMENITIES, COURT_TYPES, SURFACE_TYPES, SLOT_DURATIONS } from '../constants/branch.js';

export const branchNameSchema = z.string().min(2).max(150);

export const addressSchema = z.string().min(5).max(255);

export const amenitiesSchema = z.array(z.enum(AMENITIES));

export const courtTypeSchema = z.enum(COURT_TYPES);

export const surfaceTypeSchema = z.enum(SURFACE_TYPES);

export const slotDurationSchema = z.number().refine(
  (v) => SLOT_DURATIONS.includes(v),
  { message: 'Slot duration phải là 30, 60, 90, hoặc 120 phút' },
);

export const timeSchema = z.string().regex(
  /^([01]\d|2[0-3]):[0-5]\d$/,
  'Định dạng giờ phải là HH:mm',
);

export const peakHourRangeSchema = z.object({
  start: timeSchema,
  end: timeSchema,
}).refine((data) => data.start < data.end, {
  message: 'Giờ bắt đầu phải trước giờ kết thúc',
});

export const peakHoursSchema = z.array(peakHourRangeSchema).max(3);

export const courtSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(50),
  court_type: courtTypeSchema,
  surface_type: surfaceTypeSchema,
  has_lighting: z.boolean().default(false),
});

export const operatingDaysSchema = z.array(
  z.number().int().min(1).max(7),
).min(1).max(7);
```

- [ ] **Step 2: Create branch validation schemas**

Create `packages/shared/src/validation/branch.js`:

```javascript
import { z } from 'zod';
import {
  branchNameSchema, addressSchema, amenitiesSchema,
  courtSchema, slotDurationSchema, peakHoursSchema,
  operatingDaysSchema, timeSchema,
} from '../schemas/branch.js';
import { phoneSchema, emailSchema } from '../schemas/user.js';

// Step 1: POST /branches (create draft)
export const createBranchDraftSchema = z.object({
  name: branchNameSchema,
  brand_name: z.string().max(150).optional(),
  description: z.string().max(2000).optional(),
  amenities: amenitiesSchema.default([]),
});

// Step 2: PATCH address & contact
export const updateBranchAddressSchema = z.object({
  address: addressSchema,
  city: z.string().min(1).max(50),
  district: z.string().min(1).max(50),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  contact_name: z.string().min(2).max(100),
  contact_phone: phoneSchema,
  contact_email: emailSchema,
});

// Step 3: PATCH courts & pricing
export const updateBranchCourtsSchema = z.object({
  courts: z.array(courtSchema).min(1, 'Phải có ít nhất 1 sân'),
  default_price: z.number().int().positive('Giá phải lớn hơn 0'),
  peak_price: z.number().int().positive().optional().nullable(),
  off_peak_price: z.number().int().positive().optional().nullable(),
  peak_hours: peakHoursSchema.default([]),
  slot_duration: slotDurationSchema.default(60),
  opening_hour: timeSchema,
  closing_hour: timeSchema,
  has_break: z.boolean().default(false),
  break_start: timeSchema.optional().nullable(),
  break_end: timeSchema.optional().nullable(),
  operating_days: operatingDaysSchema,
}).refine((data) => data.opening_hour < data.closing_hour, {
  message: 'Giờ mở cửa phải trước giờ đóng cửa',
  path: ['closing_hour'],
}).refine((data) => {
  if (data.has_break) return data.break_start && data.break_end;
  return true;
}, {
  message: 'Phải có giờ nghỉ khi bật nghỉ giữa ngày',
  path: ['break_start'],
});

// Step 4: Submit (DRAFT → PENDING)
export const submitBranchSchema = z.object({
  status: z.literal('PENDING'),
});

// General update (for ACTIVE branches)
export const updateBranchSchema = z.object({
  name: branchNameSchema.optional(),
  brand_name: z.string().max(150).optional().nullable(),
  description: z.string().max(2000).optional().nullable(),
  amenities: amenitiesSchema.optional(),
  address: addressSchema.optional(),
  city: z.string().min(1).max(50).optional(),
  district: z.string().min(1).max(50).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  default_price: z.number().int().positive().optional(),
  peak_price: z.number().int().positive().optional().nullable(),
  off_peak_price: z.number().int().positive().optional().nullable(),
  peak_hours: peakHoursSchema.optional(),
  slot_duration: slotDurationSchema.optional(),
  opening_hour: timeSchema.optional(),
  closing_hour: timeSchema.optional(),
  has_break: z.boolean().optional(),
  break_start: timeSchema.optional().nullable(),
  break_end: timeSchema.optional().nullable(),
  operating_days: operatingDaysSchema.optional(),
  contact_name: z.string().min(2).max(100).optional(),
  contact_phone: phoneSchema.optional(),
  contact_email: emailSchema.optional(),
});

// Search params
export const searchBranchSchema = z.object({
  city: z.string().optional(),
  district: z.string().optional(),
  min_price: z.coerce.number().int().positive().optional(),
  max_price: z.coerce.number().int().positive().optional(),
  min_rating: z.coerce.number().min(0).max(5).optional(),
  amenities: z.string().optional(),
  search: z.string().max(150).optional(),
  sort: z.enum([
    'avg_rating', '-avg_rating',
    'default_price', '-default_price',
  ]).default('-avg_rating'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// Geocode
export const geocodeSearchSchema = z.object({
  q: z.string().min(2).max(200),
});

// Court create (standalone)
export const createCourtSchema = z.object({
  name: z.string().min(1).max(50),
  court_type: z.enum(['single', 'double', 'multi']),
  surface_type: z.enum(['pvc', 'wood', 'concrete', 'synthetic']),
  has_lighting: z.boolean().default(false),
});

// Court update
export const updateCourtSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  court_type: z.enum(['single', 'double', 'multi']).optional(),
  surface_type: z.enum(['pvc', 'wood', 'concrete', 'synthetic']).optional(),
  has_lighting: z.boolean().optional(),
});

// Court lock/unlock
export const courtStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'LOCKED']),
  lock_reason: z.string().max(500).optional().nullable(),
}).refine((data) => {
  if (data.status === 'LOCKED') return !!data.lock_reason;
  return true;
}, {
  message: 'Phải có lý do khi khóa sân',
  path: ['lock_reason'],
});

// Schedule query
export const scheduleQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

// Maintenance
export const maintenanceSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: timeSchema,
  end_time: timeSchema,
  action: z.enum(['add', 'remove']),
}).refine((data) => data.start_time < data.end_time, {
  message: 'Giờ bắt đầu phải trước giờ kết thúc',
  path: ['end_time'],
});
```

- [ ] **Step 3: Re-export from validation index**

Add to `packages/shared/src/validation/index.js`:
```javascript
export * from './branch.js';
```

- [ ] **Step 4: Verify build**

Run: `cd packages/shared && node -e "import('./src/index.js').then(() => console.log('OK'))"`
Expected: `OK`

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/schemas/branch.js packages/shared/src/validation/branch.js packages/shared/src/validation/index.js
git commit -m "feat(shared): add branch, court, schedule validation schemas"
```

---

## Group 2: Backend Branch Module (Tasks 4-7)

### Task 4: Branch Service — Core CRUD + Search

**Files:**
- Create: `apps/api/src/modules/branch/branch.service.js`

- [ ] **Step 1: Create branch service with helper + create draft**

```javascript
// apps/api/src/modules/branch/branch.service.js
import crypto from 'node:crypto';
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { AppError } from '../../lib/error.js';

function formatBranch(branch) {
  return {
    id: branch.id,
    name: branch.name,
    brand_name: branch.brandName,
    address: branch.address,
    city: branch.city,
    district: branch.district,
    lat: branch.lat ? Number(branch.lat) : null,
    lng: branch.lng ? Number(branch.lng) : null,
    description: branch.description,
    amenities: branch.amenities,
    images: branch.images,
    opening_hour: branch.openingHour
      ? branch.openingHour.toISOString().slice(11, 16) : null,
    closing_hour: branch.closingHour
      ? branch.closingHour.toISOString().slice(11, 16) : null,
    has_break: branch.hasBreak,
    break_start: branch.breakStart
      ? branch.breakStart.toISOString().slice(11, 16) : null,
    break_end: branch.breakEnd
      ? branch.breakEnd.toISOString().slice(11, 16) : null,
    operating_days: branch.operatingDays,
    default_price: branch.defaultPrice,
    peak_price: branch.peakPrice,
    off_peak_price: branch.offPeakPrice,
    peak_hours: branch.peakHours,
    slot_duration: branch.slotDuration,
    avg_rating: Number(branch.avgRating),
    total_reviews: branch.totalReviews,
    total_bookings: branch.totalBookings,
    total_courts: branch.totalCourts,
    status: branch.status,
    wizard_step: branch.wizardStep,
    contact_name: branch.contactName,
    contact_phone: branch.contactPhone,
    contact_email: branch.contactEmail,
    created_at: branch.createdAt.toISOString(),
  };
}

function formatBranchCard(branch) {
  return {
    id: branch.id,
    name: branch.name,
    address: branch.address,
    city: branch.city,
    district: branch.district,
    images: branch.images,
    default_price: branch.defaultPrice,
    avg_rating: Number(branch.avgRating),
    total_reviews: branch.totalReviews,
    total_courts: branch.totalCourts,
    amenities: branch.amenities,
  };
}

function timeToDate(timeStr) {
  return new Date(`1970-01-01T${timeStr}:00.000Z`);
}

async function invalidateBranchCaches(branchId) {
  const keys = [];
  for await (const key of redis.scanIterator({
    MATCH: 'branches:list:*', COUNT: 100,
  })) {
    keys.push(key);
  }
  for await (const key of redis.scanIterator({
    MATCH: 'branches:map:*', COUNT: 100,
  })) {
    keys.push(key);
  }
  keys.push(`branch:${branchId}`, 'branches:locations');
  if (keys.length > 0) await redis.del(keys);
}

// ─── Create Draft (Step 1) ──────────────────────────────

export async function createDraft(ownerId, data) {
  const branch = await db.branch.create({
    data: {
      ownerId,
      name: data.name,
      brandName: data.brand_name ?? null,
      description: data.description ?? null,
      amenities: data.amenities ?? [],
      status: 'DRAFT',
      wizardStep: 1,
    },
  });

  return { id: branch.id, status: 'DRAFT', wizard_step: 1 };
}

// ─── Update Draft (Steps 2-3) ───────────────────────────

export async function updateBranch(branchId, ownerId, data, step) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
    include: { courts: true },
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError(
      'Bạn không có quyền truy cập cơ sở này', 403, 'FORBIDDEN',
    );
  }

  const updateData = {};

  // Step 2 fields
  if (data.address !== undefined) updateData.address = data.address;
  if (data.city !== undefined) updateData.city = data.city;
  if (data.district !== undefined) updateData.district = data.district;
  if (data.lat !== undefined) updateData.lat = data.lat;
  if (data.lng !== undefined) updateData.lng = data.lng;
  if (data.contact_name !== undefined) {
    updateData.contactName = data.contact_name;
  }
  if (data.contact_phone !== undefined) {
    updateData.contactPhone = data.contact_phone;
  }
  if (data.contact_email !== undefined) {
    updateData.contactEmail = data.contact_email;
  }

  // Step 3 fields
  if (data.default_price !== undefined) {
    updateData.defaultPrice = data.default_price;
  }
  if (data.peak_price !== undefined) updateData.peakPrice = data.peak_price;
  if (data.off_peak_price !== undefined) {
    updateData.offPeakPrice = data.off_peak_price;
  }
  if (data.peak_hours !== undefined) updateData.peakHours = data.peak_hours;
  if (data.slot_duration !== undefined) {
    updateData.slotDuration = data.slot_duration;
  }
  if (data.opening_hour !== undefined) {
    updateData.openingHour = timeToDate(data.opening_hour);
  }
  if (data.closing_hour !== undefined) {
    updateData.closingHour = timeToDate(data.closing_hour);
  }
  if (data.has_break !== undefined) updateData.hasBreak = data.has_break;
  if (data.break_start !== undefined) {
    updateData.breakStart = data.break_start
      ? timeToDate(data.break_start) : null;
  }
  if (data.break_end !== undefined) {
    updateData.breakEnd = data.break_end
      ? timeToDate(data.break_end) : null;
  }
  if (data.operating_days !== undefined) {
    updateData.operatingDays = data.operating_days;
  }

  // General fields
  if (data.name !== undefined) updateData.name = data.name;
  if (data.brand_name !== undefined) updateData.brandName = data.brand_name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.amenities !== undefined) updateData.amenities = data.amenities;

  // Track wizard step
  if (step && branch.status === 'DRAFT') {
    updateData.wizardStep = Math.max(branch.wizardStep, step);
  }

  // Handle courts array (step 3)
  if (data.courts) {
    const existingIds = branch.courts.map((c) => c.id);
    const incomingIds = data.courts.filter((c) => c.id).map((c) => c.id);
    const toDelete = existingIds.filter((id) => !incomingIds.includes(id));
    const toCreate = data.courts.filter((c) => !c.id);
    const toUpdate = data.courts.filter(
      (c) => c.id && existingIds.includes(c.id),
    );

    await db.$transaction(async (tx) => {
      if (toDelete.length > 0) {
        await tx.court.deleteMany({
          where: { id: { in: toDelete }, branchId },
        });
      }
      for (const court of toCreate) {
        await tx.court.create({
          data: {
            branchId,
            name: court.name,
            courtType: court.court_type,
            surfaceType: court.surface_type,
            hasLighting: court.has_lighting ?? false,
          },
        });
      }
      for (const court of toUpdate) {
        await tx.court.update({
          where: { id: court.id },
          data: {
            name: court.name,
            courtType: court.court_type,
            surfaceType: court.surface_type,
            hasLighting: court.has_lighting ?? false,
          },
        });
      }
      await tx.branch.update({
        where: { id: branchId },
        data: {
          ...updateData,
          totalCourts: data.courts.length,
        },
      });
    });
  } else {
    await db.branch.update({
      where: { id: branchId },
      data: updateData,
    });
  }

  await invalidateBranchCaches(branchId);

  const updated = await db.branch.findUnique({
    where: { id: branchId },
    include: { courts: true },
  });
  return formatBranch(updated);
}

// ─── Submit Draft (Step 4: DRAFT → PENDING) ─────────────

export async function submitBranch(branchId, ownerId) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
    include: { courts: true },
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError(
      'Bạn không có quyền truy cập cơ sở này', 403, 'FORBIDDEN',
    );
  }
  if (branch.status !== 'DRAFT') {
    throw new AppError(
      'Chỉ có thể gửi duyệt cơ sở ở trạng thái nháp', 400, 'VALIDATION_ERROR',
    );
  }

  // Validate all required fields
  const missing = [];
  if (!branch.name) missing.push('name');
  if (!branch.address) missing.push('address');
  if (!branch.city) missing.push('city');
  if (!branch.district) missing.push('district');
  if (!branch.defaultPrice || branch.defaultPrice <= 0) {
    missing.push('default_price');
  }
  if (!branch.openingHour) missing.push('opening_hour');
  if (!branch.closingHour) missing.push('closing_hour');
  if (!branch.operatingDays?.length) missing.push('operating_days');
  if (!branch.contactName) missing.push('contact_name');
  if (!branch.contactPhone) missing.push('contact_phone');
  if (!branch.contactEmail) missing.push('contact_email');
  if (branch.courts.length === 0) missing.push('courts');

  if (missing.length > 0) {
    throw new AppError(
      `Thiếu thông tin bắt buộc: ${missing.join(', ')}`,
      400,
      'VALIDATION_ERROR',
    );
  }

  await db.branch.update({
    where: { id: branchId },
    data: { status: 'PENDING', wizardStep: 4 },
  });

  // Notify all admins
  const admins = await db.user.findMany({
    where: { role: 'ADMIN', status: 'ACTIVE' },
    select: { id: true },
  });
  if (admins.length > 0) {
    await db.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        type: 'BRANCH_PENDING',
        title: 'Cơ sở mới chờ duyệt',
        message: `${branch.name} vừa được gửi duyệt`,
        data: { branchId: branch.id },
      })),
    });
  }

  await invalidateBranchCaches(branchId);

  return {
    id: branch.id,
    status: 'PENDING',
    message: 'Cơ sở đang chờ Admin phê duyệt',
  };
}

// ─── Get Draft (resume wizard) ──────────────────────────

export async function getDraft(branchId, ownerId) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
    include: { courts: true },
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError(
      'Bạn không có quyền truy cập cơ sở này', 403, 'FORBIDDEN',
    );
  }
  if (branch.status !== 'DRAFT') {
    throw new AppError('Cơ sở không ở trạng thái nháp', 400, 'VALIDATION_ERROR');
  }

  const formatted = formatBranch(branch);
  formatted.courts = branch.courts.map((c) => ({
    id: c.id,
    name: c.name,
    court_type: c.courtType,
    surface_type: c.surfaceType,
    has_lighting: c.hasLighting,
  }));
  return formatted;
}

// ─── Owner's Branches ───────────────────────────────────

export async function getOwnerBranches(ownerId) {
  const branches = await db.branch.findMany({
    where: {
      ownerId,
      status: { not: 'DELETED' },
    },
    orderBy: { createdAt: 'desc' },
  });
  return branches.map(formatBranch);
}

// ─── Branch Detail (public) ─────────────────────────────

export async function getBranchById(branchId) {
  const cached = await redis.get(`branch:${branchId}`);
  if (cached) return JSON.parse(cached);

  const branch = await db.branch.findUnique({
    where: { id: branchId },
    include: {
      courts: { where: { status: 'ACTIVE' } },
      branchBranding: true,
    },
  });

  if (!branch || branch.status !== 'ACTIVE') {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }

  const formatted = formatBranch(branch);
  formatted.courts = branch.courts.map((c) => ({
    id: c.id,
    name: c.name,
    court_type: c.courtType,
    surface_type: c.surfaceType,
    has_lighting: c.hasLighting,
    status: c.status,
  }));

  if (branch.branchBranding) {
    formatted.branding = {
      tagline: branch.branchBranding.tagline,
      color: branch.branchBranding.brandColor,
      logo_url: branch.branchBranding.logoUrl,
      banner_url: branch.branchBranding.bannerUrl,
      announcement: branch.branchBranding.announcement,
      show_rating: branch.branchBranding.showRating,
      show_booking_count: branch.branchBranding.showBookingCount,
      website: branch.branchBranding.website,
      facebook: branch.branchBranding.facebook,
      instagram: branch.branchBranding.instagram,
    };
  }

  await redis.set(`branch:${branchId}`, JSON.stringify(formatted), {
    EX: 300,
  });
  return formatted;
}

// ─── Search Branches (public) ───────────────────────────

export async function searchBranches(query) {
  const queryHash = crypto
    .createHash('md5')
    .update(JSON.stringify(query))
    .digest('hex');
  const cacheKey = `branches:list:${queryHash}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const where = { status: 'ACTIVE' };

  if (query.city) where.city = query.city;
  if (query.district) where.district = query.district;
  if (query.search) {
    where.name = { contains: query.search, mode: 'insensitive' };
  }
  if (query.min_price || query.max_price) {
    where.defaultPrice = {};
    if (query.min_price) where.defaultPrice.gte = query.min_price;
    if (query.max_price) where.defaultPrice.lte = query.max_price;
  }
  if (query.min_rating) {
    where.avgRating = { gte: query.min_rating };
  }
  if (query.amenities) {
    const list = query.amenities.split(',').map((a) => a.trim());
    where.amenities = { array_contains: list };
  }

  const [sortField, sortDir] = query.sort.startsWith('-')
    ? [query.sort.slice(1), 'desc']
    : [query.sort, 'asc'];

  const orderByMap = {
    avg_rating: { avgRating: sortDir },
    default_price: { defaultPrice: sortDir },
  };

  const skip = (query.page - 1) * query.limit;

  const [branches, total] = await Promise.all([
    db.branch.findMany({
      where,
      orderBy: orderByMap[sortField] ?? { avgRating: 'desc' },
      skip,
      take: query.limit,
    }),
    db.branch.count({ where }),
  ]);

  const result = {
    data: branches.map(formatBranchCard),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };

  await redis.set(cacheKey, JSON.stringify(result), { EX: 120 });
  return result;
}

// ─── Map Branches ───────────────────────────────────────

export async function getMapBranches({ lat, lng, radius = 10 }) {
  const cacheKey = `branches:map:${lat}:${lng}:${radius}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  // Haversine approximation: 1 degree ≈ 111km
  const degRange = radius / 111;

  const branches = await db.branch.findMany({
    where: {
      status: 'ACTIVE',
      lat: {
        gte: lat - degRange,
        lte: lat + degRange,
      },
      lng: {
        gte: lng - degRange,
        lte: lng + degRange,
      },
    },
    take: 200,
    select: {
      id: true,
      name: true,
      lat: true,
      lng: true,
      avgRating: true,
      defaultPrice: true,
      address: true,
    },
  });

  const data = branches.map((b) => ({
    id: b.id,
    name: b.name,
    lat: Number(b.lat),
    lng: Number(b.lng),
    avg_rating: Number(b.avgRating),
    default_price: b.defaultPrice,
    address: b.address,
  }));

  await redis.set(cacheKey, JSON.stringify(data), { EX: 120 });
  return data;
}

// ─── Locations (for customer filter) ────────────────────

export async function getLocations() {
  const cached = await redis.get('branches:locations');
  if (cached) return JSON.parse(cached);

  const raw = await db.branch.findMany({
    where: { status: 'ACTIVE' },
    select: { city: true, district: true },
    distinct: ['city', 'district'],
    orderBy: [{ city: 'asc' }, { district: 'asc' }],
  });

  const grouped = {};
  for (const row of raw) {
    if (!row.city || !row.district) continue;
    if (!grouped[row.city]) grouped[row.city] = [];
    grouped[row.city].push(row.district);
  }

  const data = Object.entries(grouped).map(([city, districts]) => ({
    city,
    districts,
  }));

  await redis.set('branches:locations', JSON.stringify(data), { EX: 600 });
  return data;
}

// ─── Soft Delete ────────────────────────────────────────

export async function deleteBranch(branchId, ownerId) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError(
      'Bạn không có quyền truy cập cơ sở này', 403, 'FORBIDDEN',
    );
  }

  const futureBookings = await db.booking.count({
    where: {
      branchId,
      status: { in: ['PENDING', 'CONFIRMED'] },
      date: { gte: new Date() },
    },
  });

  if (futureBookings > 0) {
    throw new AppError(
      `Cơ sở có ${futureBookings} booking chưa hoàn thành. Không thể xóa`,
      400,
      'BRANCH_HAS_BOOKINGS',
    );
  }

  await db.branch.update({
    where: { id: branchId },
    data: { status: 'DELETED' },
  });

  await invalidateBranchCaches(branchId);
  return { message: 'Đã xóa cơ sở' };
}

// ─── Geocode Proxy ──────────────────────────────────────

export async function geocodeSearch(query) {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'json');
  url.searchParams.set('countrycodes', 'vn');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('limit', '5');

  const res = await fetch(url.toString(), {
    headers: { 'User-Agent': 'Courtly/1.0' },
  });

  if (!res.ok) {
    throw new AppError(
      'Không thể tìm kiếm địa chỉ', 502, 'INTERNAL_ERROR',
    );
  }

  const results = await res.json();

  return results.map((r) => ({
    display_name: r.display_name,
    address: [
      r.address.road,
      r.address.house_number,
    ].filter(Boolean).join(' ') || r.display_name.split(',')[0],
    city: r.address.city || r.address.state || '',
    district: r.address.suburb
      || r.address.county
      || r.address.city_district || '',
    lat: Number(r.lat),
    lng: Number(r.lon),
  }));
}

// ─── Image Upload ───────────────────────────────────────

export async function uploadBranchImages(branchId, ownerId, files) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
  });

  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError(
      'Bạn không có quyền truy cập cơ sở này', 403, 'FORBIDDEN',
    );
  }

  const { cloudinary } = await import('../../lib/cloudinary.js');

  const uploadPromises = files.map(
    (file) => new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `courtly/branches/${branchId}`,
          transformation: [
            { width: 1200, quality: 'auto', fetch_format: 'auto' },
          ],
        },
        (error, result) => (error ? reject(error) : resolve(result)),
      );
      stream.end(file.buffer);
    }),
  );

  const results = await Promise.all(uploadPromises);
  const urls = results.map((r) => r.secure_url);

  await db.branch.update({
    where: { id: branchId },
    data: { images: { push: urls } },
  });

  await invalidateBranchCaches(branchId);
  return { urls };
}
```

- [ ] **Step 2: Verify syntax**

Run: `cd apps/api && node -c src/modules/branch/branch.service.js`
Expected: No syntax errors

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/modules/branch/branch.service.js
git commit -m "feat(api): add branch service — CRUD, search, draft, geocode, upload"
```

---

### Task 5: Branch Controller

**Files:**
- Create: `apps/api/src/modules/branch/branch.controller.js`

- [ ] **Step 1: Create controller**

Follow existing pattern from `auth.controller.js` — controller calls service, wraps in `{ data }`.

```javascript
// apps/api/src/modules/branch/branch.controller.js
import * as branchService from './branch.service.js';
import { AppError } from '../../lib/error.js';

export async function createDraft(req, res, next) {
  try {
    const data = await branchService.createDraft(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateBranch(req, res, next) {
  try {
    const step = req.query.step ? Number(req.query.step) : null;
    const data = await branchService.updateBranch(
      req.params.id, req.user.sub, req.body, step,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function submitBranch(req, res, next) {
  try {
    const data = await branchService.submitBranch(
      req.params.id, req.user.sub,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getDraft(req, res, next) {
  try {
    const data = await branchService.getDraft(
      req.params.id, req.user.sub,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getOwnerBranches(req, res, next) {
  try {
    const data = await branchService.getOwnerBranches(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getBranchById(req, res, next) {
  try {
    const data = await branchService.getBranchById(req.params.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function searchBranches(req, res, next) {
  try {
    const result = await branchService.searchBranches(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getMapBranches(req, res, next) {
  try {
    const data = await branchService.getMapBranches({
      lat: Number(req.query.lat),
      lng: Number(req.query.lng),
      radius: req.query.radius ? Number(req.query.radius) : 10,
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getLocations(req, res, next) {
  try {
    const data = await branchService.getLocations();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deleteBranch(req, res, next) {
  try {
    const data = await branchService.deleteBranch(
      req.params.id, req.user.sub,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function geocodeSearch(req, res, next) {
  try {
    const data = await branchService.geocodeSearch(req.query.q);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function uploadImages(req, res, next) {
  try {
    if (!req.files?.length) {
      throw new AppError('Vui lòng chọn ít nhất 1 ảnh', 400, 'INVALID_FILE');
    }
    const data = await branchService.uploadBranchImages(
      req.params.id, req.user.sub, req.files,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/modules/branch/branch.controller.js
git commit -m "feat(api): add branch controller"
```

---

### Task 6: Branch Validation (backend re-exports) + Geocode Rate Limiter

**Files:**
- Create: `apps/api/src/modules/branch/branch.validation.js`
- Modify: `apps/api/src/middleware/rate-limit.js`

- [ ] **Step 1: Create branch validation re-exports**

```javascript
// apps/api/src/modules/branch/branch.validation.js
export {
  createBranchDraftSchema,
  updateBranchSchema,
  searchBranchSchema,
  geocodeSearchSchema,
} from '@courtly/shared/validation';
```

- [ ] **Step 2: Add geocodeLimiter to rate-limit.js**

Add to `apps/api/src/middleware/rate-limit.js`:

```javascript
export const geocodeLimiter = rateLimit({
  windowMs: 1000,
  max: 1,
  keyGenerator: (req) => req.user?.sub || req.ip,
  message: {
    error: {
      code: 'RATE_LIMITED',
      message: 'Quá nhanh. Vui lòng chờ 1 giây.',
    },
  },
});
```

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/modules/branch/branch.validation.js apps/api/src/middleware/rate-limit.js
git commit -m "feat(api): add branch validation re-exports and geocode rate limiter"
```

---

### Task 7: Branch Routes

**Files:**
- Modify: `apps/api/src/modules/branch/branch.routes.js`

- [ ] **Step 1: Wire all branch routes**

```javascript
// apps/api/src/modules/branch/branch.routes.js
import { Router } from 'express';
import { authenticate, optionalAuth } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { uploadLimiter, geocodeLimiter } from '../../middleware/rate-limit.js';
import { branchImageUpload } from '../../middleware/upload.js';
import { courtRoutes } from '../court/court.routes.js';
import {
  createBranchDraftSchema,
  updateBranchSchema,
  searchBranchSchema,
  geocodeSearchSchema,
} from './branch.validation.js';
import * as ctrl from './branch.controller.js';
import { z } from 'zod';

export const branchRoutes = Router();

const idParam = { params: z.object({ id: z.string().uuid() }) };

// Static paths MUST come before /:id to avoid matching as UUID
branchRoutes.get(
  '/',
  validate({ query: searchBranchSchema }),
  ctrl.searchBranches,
);
branchRoutes.get('/locations', ctrl.getLocations);
branchRoutes.get('/map', ctrl.getMapBranches);
branchRoutes.get(
  '/me', authenticate, authorize('OWNER'), ctrl.getOwnerBranches,
);
branchRoutes.get(
  '/geocode/search',
  authenticate,
  authorize('OWNER'),
  geocodeLimiter,
  validate({ query: geocodeSearchSchema }),
  ctrl.geocodeSearch,
);

// Parameterized routes
branchRoutes.get('/:id', validate(idParam), ctrl.getBranchById);
branchRoutes.post(
  '/',
  authenticate,
  authorize('OWNER'),
  validate({ body: createBranchDraftSchema }),
  ctrl.createDraft,
);
branchRoutes.get(
  '/:id/draft',
  authenticate,
  authorize('OWNER'),
  validate(idParam),
  ctrl.getDraft,
);
branchRoutes.patch(
  '/:id',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: updateBranchSchema }),
  ctrl.updateBranch,
);
branchRoutes.patch(
  '/:id/submit',
  authenticate,
  authorize('OWNER'),
  validate(idParam),
  ctrl.submitBranch,
);
branchRoutes.delete(
  '/:id',
  authenticate,
  authorize('OWNER'),
  validate(idParam),
  ctrl.deleteBranch,
);
branchRoutes.post(
  '/:id/images',
  authenticate,
  authorize('OWNER'),
  uploadLimiter,
  validate(idParam),
  branchImageUpload,
  ctrl.uploadImages,
);

// Mount court sub-routes under /:branchId/courts
branchRoutes.use('/:branchId/courts', courtRoutes);
```

**Important:** `/me` and `/geocode/search` routes must be declared BEFORE `/:id` to avoid matching `me` and `geocode` as UUIDs.

- [ ] **Step 2: Verify route order**

Check that specific paths (`/me`, `/locations`, `/map`, `/geocode/search`) come before parameterized `/:id`.

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/modules/branch/branch.routes.js
git commit -m "feat(api): wire branch routes with middleware"
```

---

## Group 3: Backend Court + Schedule Module (Tasks 8-10)

### Task 8: Court Service — CRUD + Lock/Unlock

**Files:**
- Create: `apps/api/src/modules/court/court.service.js`

- [ ] **Step 1: Create court service**

```javascript
// apps/api/src/modules/court/court.service.js
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { AppError } from '../../lib/error.js';

function formatCourt(court) {
  return {
    id: court.id,
    branch_id: court.branchId,
    name: court.name,
    court_type: court.courtType,
    surface_type: court.surfaceType,
    has_lighting: court.hasLighting,
    status: court.status,
    lock_reason: court.lockReason,
    created_at: court.createdAt.toISOString(),
  };
}

async function verifyOwnership(branchId, ownerId) {
  const branch = await db.branch.findUnique({
    where: { id: branchId },
    select: { ownerId: true },
  });
  if (!branch) {
    throw new AppError('Không tìm thấy cơ sở', 404, 'NOT_FOUND');
  }
  if (branch.ownerId !== ownerId) {
    throw new AppError(
      'Bạn không có quyền truy cập cơ sở này', 403, 'FORBIDDEN',
    );
  }
}

export async function listCourts(branchId) {
  const courts = await db.court.findMany({
    where: { branchId },
    orderBy: { createdAt: 'asc' },
  });
  return courts.map(formatCourt);
}

export async function createCourt(branchId, ownerId, data) {
  await verifyOwnership(branchId, ownerId);

  const court = await db.court.create({
    data: {
      branchId,
      name: data.name,
      courtType: data.court_type,
      surfaceType: data.surface_type,
      hasLighting: data.has_lighting ?? false,
    },
  });

  await db.branch.update({
    where: { id: branchId },
    data: { totalCourts: { increment: 1 } },
  });

  await redis.del(`branch:${branchId}`);
  return formatCourt(court);
}

export async function updateCourt(branchId, courtId, ownerId, data) {
  await verifyOwnership(branchId, ownerId);

  const court = await db.court.findFirst({
    where: { id: courtId, branchId },
  });
  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  const updateData = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.court_type !== undefined) updateData.courtType = data.court_type;
  if (data.surface_type !== undefined) {
    updateData.surfaceType = data.surface_type;
  }
  if (data.has_lighting !== undefined) {
    updateData.hasLighting = data.has_lighting;
  }

  const updated = await db.court.update({
    where: { id: courtId },
    data: updateData,
  });

  await redis.del(`branch:${branchId}`);
  return formatCourt(updated);
}

export async function updateCourtStatus(
  branchId, courtId, ownerId, { status, lock_reason },
) {
  await verifyOwnership(branchId, ownerId);

  const court = await db.court.findFirst({
    where: { id: courtId, branchId },
  });
  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  const updated = await db.court.update({
    where: { id: courtId },
    data: {
      status,
      lockReason: status === 'LOCKED' ? lock_reason : null,
    },
  });

  // Invalidate schedule cache for all dates
  for await (const key of redis.scanIterator({
    MATCH: `schedule:${courtId}:*`, COUNT: 100,
  })) {
    await redis.del(key);
  }
  await redis.del(`branch:${branchId}`);

  return formatCourt(updated);
}

// ─── Schedule Generation ────────────────────────────────

function generateTimeSlots(openingHour, closingHour, slotDuration, hasBreak, breakStart, breakEnd) {
  const toMinutes = (timeStr) => {
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  };
  const fromMinutes = (mins) => {
    const h = String(Math.floor(mins / 60)).padStart(2, '0');
    const m = String(mins % 60).padStart(2, '0');
    return `${h}:${m}`;
  };

  const startMin = toMinutes(openingHour);
  const endMin = toMinutes(closingHour);
  const breakStartMin = hasBreak && breakStart ? toMinutes(breakStart) : null;
  const breakEndMin = hasBreak && breakEnd ? toMinutes(breakEnd) : null;

  const slots = [];
  let current = startMin;

  while (current + slotDuration <= endMin) {
    const slotEnd = current + slotDuration;

    // Skip slots that overlap with break
    if (breakStartMin !== null && breakEndMin !== null) {
      if (current < breakEndMin && slotEnd > breakStartMin) {
        current = breakEndMin;
        continue;
      }
    }

    slots.push({
      start: fromMinutes(current),
      end: fromMinutes(slotEnd),
    });
    current = slotEnd;
  }

  return slots;
}

function isSlotInPeakHours(slotStart, peakHours) {
  if (!peakHours?.length) return false;
  return peakHours.some((ph) => slotStart >= ph.start && slotStart < ph.end);
}

export async function getSchedule(branchId, courtId, dateStr) {
  const date = dateStr || new Date().toISOString().split('T')[0];

  const cacheKey = `schedule:${courtId}:${date}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const court = await db.court.findFirst({
    where: { id: courtId, branchId },
    include: { branch: true },
  });

  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  const branch = court.branch;
  const openingHour = branch.openingHour
    ? branch.openingHour.toISOString().slice(11, 16) : '06:00';
  const closingHour = branch.closingHour
    ? branch.closingHour.toISOString().slice(11, 16) : '22:00';
  const breakStart = branch.breakStart
    ? branch.breakStart.toISOString().slice(11, 16) : null;
  const breakEnd = branch.breakEnd
    ? branch.breakEnd.toISOString().slice(11, 16) : null;

  const timeSlots = generateTimeSlots(
    openingHour,
    closingHour,
    branch.slotDuration,
    branch.hasBreak,
    breakStart,
    breakEnd,
  );

  // Fetch maintenance slots for this date
  const maintenanceSlots = await db.maintenanceSlot.findMany({
    where: {
      courtId,
      date: new Date(date),
    },
  });

  const maintenanceRanges = maintenanceSlots.map((ms) => ({
    start: ms.startTime.toISOString().slice(11, 16),
    end: ms.endTime.toISOString().slice(11, 16),
  }));

  const peakHours = branch.peakHours || [];

  const slots = timeSlots.map((slot) => {
    const isMaintenance = maintenanceRanges.some(
      (m) => slot.start >= m.start && slot.end <= m.end,
    );

    if (isMaintenance) {
      return { ...slot, status: 'maintenance' };
    }

    const isPeak = isSlotInPeakHours(slot.start, peakHours);
    const price = isPeak
      ? (branch.peakPrice ?? branch.defaultPrice)
      : (branch.offPeakPrice ?? branch.defaultPrice);

    return { ...slot, status: 'available', price };
  });

  const result = {
    court_id: courtId,
    court_name: court.name,
    date,
    opening_hour: openingHour,
    closing_hour: closingHour,
    slot_duration: branch.slotDuration,
    slots,
  };

  await redis.set(cacheKey, JSON.stringify(result), { EX: 30 });
  return result;
}

// ─── Maintenance ────────────────────────────────────────

export async function manageMaintenance(
  branchId, courtId, ownerId, data,
) {
  await verifyOwnership(branchId, ownerId);

  const court = await db.court.findFirst({
    where: { id: courtId, branchId },
    include: { branch: true },
  });
  if (!court) {
    throw new AppError('Không tìm thấy sân', 404, 'NOT_FOUND');
  }

  const date = new Date(data.date);
  const startTime = new Date(`1970-01-01T${data.start_time}:00.000Z`);
  const endTime = new Date(`1970-01-01T${data.end_time}:00.000Z`);

  // Validate alignment with slot boundaries
  const branch = court.branch
    ?? await db.branch.findUnique({ where: { id: branchId } });
  if (branch?.openingHour) {
    const openMin = branch.openingHour.getUTCHours() * 60
      + branch.openingHour.getUTCMinutes();
    const startMin = Number(data.start_time.split(':')[0]) * 60
      + Number(data.start_time.split(':')[1]);
    if ((startMin - openMin) % branch.slotDuration !== 0) {
      throw new AppError(
        'Giờ bảo trì phải trùng với ranh giới slot',
        400,
        'OUTSIDE_HOURS',
      );
    }
  }

  if (data.action === 'add') {
    // Check no confirmed bookings in this slot (Phase 2)
    const existing = await db.maintenanceSlot.findFirst({
      where: {
        courtId,
        date,
        startTime,
      },
    });
    if (existing) {
      throw new AppError(
        'Khung giờ này đã được đánh dấu bảo trì', 400, 'SLOT_TAKEN',
      );
    }

    await db.maintenanceSlot.create({
      data: {
        courtId,
        date,
        startTime,
        endTime,
        createdBy: ownerId,
      },
    });
  } else {
    const deleted = await db.maintenanceSlot.deleteMany({
      where: {
        courtId,
        date,
        startTime,
      },
    });
    if (deleted.count === 0) {
      throw new AppError(
        'Không tìm thấy slot bảo trì', 404, 'NOT_FOUND',
      );
    }
  }

  // Invalidate schedule cache
  await redis.del(`schedule:${courtId}:${data.date}`);

  return { message: data.action === 'add' ? 'Đã thêm bảo trì' : 'Đã xóa bảo trì' };
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/api/src/modules/court/court.service.js
git commit -m "feat(api): add court service — CRUD, schedule generation, maintenance"
```

---

### Task 9: Court Controller + Validation

**Files:**
- Create: `apps/api/src/modules/court/court.controller.js`
- Create: `apps/api/src/modules/court/court.validation.js`

- [ ] **Step 1: Create court validation re-exports**

```javascript
// apps/api/src/modules/court/court.validation.js
export {
  createCourtSchema,
  updateCourtSchema,
  courtStatusSchema,
  scheduleQuerySchema,
  maintenanceSchema,
} from '@courtly/shared/validation';
```

- [ ] **Step 2: Create court controller**

```javascript
// apps/api/src/modules/court/court.controller.js
import * as courtService from './court.service.js';

export async function listCourts(req, res, next) {
  try {
    const data = await courtService.listCourts(req.params.branchId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createCourt(req, res, next) {
  try {
    const data = await courtService.createCourt(
      req.params.branchId, req.user.sub, req.body,
    );
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateCourt(req, res, next) {
  try {
    const data = await courtService.updateCourt(
      req.params.branchId, req.params.id, req.user.sub, req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateCourtStatus(req, res, next) {
  try {
    const data = await courtService.updateCourtStatus(
      req.params.branchId, req.params.id, req.user.sub, req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getSchedule(req, res, next) {
  try {
    const data = await courtService.getSchedule(
      req.params.branchId, req.params.id, req.query.date,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function manageMaintenance(req, res, next) {
  try {
    const data = await courtService.manageMaintenance(
      req.params.branchId, req.params.id, req.user.sub, req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/api/src/modules/court/court.controller.js apps/api/src/modules/court/court.validation.js
git commit -m "feat(api): add court controller and validation"
```

---

### Task 10: Court Routes

**Files:**
- Modify: `apps/api/src/modules/court/court.routes.js`

- [ ] **Step 1: Wire court routes (mounted under /branches/:branchId/courts)**

```javascript
// apps/api/src/modules/court/court.routes.js
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  createCourtSchema,
  updateCourtSchema,
  courtStatusSchema,
  scheduleQuerySchema,
  maintenanceSchema,
} from './court.validation.js';
import * as ctrl from './court.controller.js';
import { z } from 'zod';

export const courtRoutes = Router({ mergeParams: true });

const idParam = { params: z.object({ id: z.string().uuid() }) };

// Public
courtRoutes.get('/', ctrl.listCourts);
courtRoutes.get(
  '/:id/schedule',
  validate({ ...idParam, query: scheduleQuerySchema }),
  ctrl.getSchedule,
);

// Owner only
courtRoutes.post(
  '/',
  authenticate,
  authorize('OWNER'),
  validate({ body: createCourtSchema }),
  ctrl.createCourt,
);
courtRoutes.patch(
  '/:id',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: updateCourtSchema }),
  ctrl.updateCourt,
);
courtRoutes.patch(
  '/:id/status',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: courtStatusSchema }),
  ctrl.updateCourtStatus,
);
courtRoutes.patch(
  '/:id/maintenance',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: maintenanceSchema }),
  ctrl.manageMaintenance,
);
```

- [ ] **Step 2: Remove standalone court routes mount from app.js**

In `apps/api/src/app.js`, remove or comment out:
```javascript
// app.use('/api/v1/courts', courtRoutes);  // Now mounted under /branches/:branchId/courts
```

Courts are always branch-scoped — the standalone `/api/v1/courts` mount is unused.

- [ ] **Step 3: Test API starts without errors**

Run: `cd apps/api && timeout 5 node src/app.js || true`
Expected: Server starts, no import errors

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/modules/court/court.routes.js apps/api/src/app.js
git commit -m "feat(api): wire court routes, remove standalone court mount"
```

---

## Group 4: Owner Frontend (Tasks 11-16)

### Task 11: Owner App — Main Layout + Auth State + API Client

**Files:**
- Create: `apps/owner/src/lib/api.ts`
- Create: `apps/owner/src/stores/auth-store.ts`
- Create: `apps/owner/src/stores/sidebar-store.ts`
- Create: `apps/owner/src/components/owner-header.tsx`
- Create: `apps/owner/src/components/owner-sidebar.tsx`
- Create: `apps/owner/src/components/owner-bottom-nav.tsx`
- Create: `apps/owner/src/app/(main)/layout.tsx`

- [ ] **Step 1: Copy and adapt API client from web app**

Copy `apps/web/src/lib/api.ts` → `apps/owner/src/lib/api.ts`. Change `API_URL` default port if needed (both point to `:3001`).

- [ ] **Step 2: Copy and adapt auth store from web app**

Copy `apps/web/src/stores/auth-store.ts` → `apps/owner/src/stores/auth-store.ts`. Same logic — owner app uses same auth API.

- [ ] **Step 3: Create sidebar store**

Copy `apps/web/src/stores/sidebar-store.ts` → `apps/owner/src/stores/sidebar-store.ts`.

- [ ] **Step 4: Create owner header, sidebar, bottom nav**

Adapt from web app equivalents (`app-header.tsx`, `app-sidebar.tsx`, `bottom-nav.tsx`). Change navigation items:
- Sidebar items: Dashboard (Home icon), Cơ sở (Buildings icon), icon links
- Bottom nav: same items for mobile
- Header: owner name + avatar + logout dropdown

- [ ] **Step 5: Create main layout**

Same pattern as `apps/web/src/app/(main)/layout.tsx` — auth guard, sidebar + header + bottom nav + main content area.

- [ ] **Step 6: Commit**

```bash
git add apps/owner/src/lib/ apps/owner/src/stores/ apps/owner/src/components/owner-*.tsx apps/owner/src/app/\(main\)/layout.tsx
git commit -m "feat(owner): add main layout, auth state, sidebar navigation"
```

---

### Task 12: Owner — Branch List Page

**Files:**
- Create: `apps/owner/src/app/(main)/branches/page.tsx`

- [ ] **Step 1: Create branch list page**

Page fetches `GET /api/v1/branches/me` and displays:
- Header: "Cơ sở của tôi" + "Thêm cơ sở" button (links to `/branches/new`)
- Card grid (responsive: 1 col mobile, 2 cols tablet, 3 cols desktop)
- Each card: name, address, status badge, total_courts, avg_rating stars
- Status badges with colors from design spec (DRAFT grey, PENDING yellow, ACTIVE green, REJECTED red, REVISION_REQUESTED orange)
- Card click → `/branches/[id]` (or `/branches/new?draft=[id]` if DRAFT)
- Empty state: "Bạn chưa có cơ sở nào" + "Thêm cơ sở" button
- Loading skeleton while fetching

- [ ] **Step 2: Commit**

```bash
git add apps/owner/src/app/\(main\)/branches/page.tsx
git commit -m "feat(owner): add branch list page"
```

---

### Task 13: Owner — Branch Wizard (4 Steps)

**Files:**
- Create: `apps/owner/src/stores/branch-wizard-store.ts`
- Create: `apps/owner/src/app/(main)/branches/new/page.tsx`
- Create: `apps/owner/src/components/branch-wizard/step-basic.tsx`
- Create: `apps/owner/src/components/branch-wizard/step-address.tsx`
- Create: `apps/owner/src/components/branch-wizard/step-courts.tsx`
- Create: `apps/owner/src/components/branch-wizard/step-confirm.tsx`
- Create: `apps/owner/src/components/image-uploader.tsx`

- [ ] **Step 1: Create wizard store**

Zustand store tracking: current step (1-4), branch ID (null until step 1 POST), loading state, error state.

```typescript
interface BranchWizardState {
  step: number;
  branchId: string | null;
  isLoading: boolean;
  error: string | null;
  setStep: (step: number) => void;
  setBranchId: (id: string) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}
```

- [ ] **Step 2: Create wizard page**

`/branches/new` page:
- Step indicator (4 dots/tabs: Thông tin, Địa chỉ, Sân & Giá, Xác nhận)
- Renders current step component
- Back/Next buttons
- On mount: check URL `?draft=ID` → load draft, set step from `wizard_step`
- Step transitions: step component calls API, on success advances step

- [ ] **Step 3: Create Step 1 — Thông tin cơ bản**

Form fields:
- `name` (text input, required)
- `brand_name` (text input, optional)
- `description` (textarea, optional)
- `amenities` (checkbox grid, 2 cols, from AMENITIES constant with AMENITY_LABELS)
- Image uploader (multi-file, max 10, drag & drop)

On submit: `POST /api/v1/branches` → save branch ID → upload images via `POST /api/v1/branches/:id/images` → advance to step 2.

- [ ] **Step 4: Create Step 2 — Địa chỉ & Bản đồ**

Form fields:
- Address search input (debounced, calls `GET /api/v1/branches/geocode/search?q=...`)
- Autocomplete dropdown showing results
- On select: auto-fill address, city, district, lat, lng
- Mini Leaflet map showing selected location marker (read-only display)
- Contact info: name, phone, email (pre-filled from auth store user data)

On submit: `PATCH /api/v1/branches/:id?step=2` with step 2 data → advance.

Dependencies: `react-leaflet`, `leaflet` packages (install if not present).

- [ ] **Step 5: Create Step 3 — Sân & Giá**

Form fields:
- Dynamic court list (add/remove rows):
  - name (text), court_type (dropdown COURT_TYPES), surface_type (dropdown SURFACE_TYPES), has_lighting (toggle)
- Opening/closing hours (time inputs HH:mm)
- Has break toggle + break start/end
- Operating days (7 checkboxes: T2-CN)
- Slot duration (dropdown: 30, 60, 90, 120 phút)
- Prices: default_price (required), peak_price (optional), off_peak_price (optional)
- Peak hours (time range, shown if peak_price filled)

On submit: `PATCH /api/v1/branches/:id?step=3` with courts array + pricing + schedule config → advance.

- [ ] **Step 6: Create Step 4 — Xác nhận**

Read-only summary of all data:
- Thông tin cơ bản section
- Địa chỉ section
- Sân list
- Giờ hoạt động + giá
- Image gallery preview

Two buttons:
- "Lưu nháp" → just save, redirect to `/branches`
- "Gửi duyệt" → `PATCH /api/v1/branches/:id/submit` → success toast → redirect to `/branches`

Show validation errors if submit fails (highlight which step has missing data).

- [ ] **Step 7: Create image uploader component**

Reusable component:
- Drag & drop zone
- File input (accept JPG/PNG, max 5MB each, max 10 files)
- Preview thumbnails with remove button
- Upload progress indicator
- Calls `POST /api/v1/branches/:id/images` with FormData

- [ ] **Step 8: Commit**

```bash
git add apps/owner/src/stores/branch-wizard-store.ts apps/owner/src/app/\(main\)/branches/new/ apps/owner/src/components/branch-wizard/ apps/owner/src/components/image-uploader.tsx
git commit -m "feat(owner): add branch creation wizard (4 steps)"
```

---

### Task 14: Owner — Branch Detail + Edit Page

**Files:**
- Create: `apps/owner/src/app/(main)/branches/[id]/page.tsx`

- [ ] **Step 1: Create branch detail page**

Fetches `GET /api/v1/branches/:id` (or draft endpoint if DRAFT).

Layout:
- Header: branch name, status badge, action buttons (Edit, Delete, View Schedule)
- Tab sections: Info, Courts, Schedule
- Info tab: display all branch data, "Edit" button opens inline edit mode
- Edit mode: same form fields as wizard steps 1-3, save via `PATCH /api/v1/branches/:id`
- Status-specific UI:
  - PENDING: "Đang chờ duyệt" banner
  - REJECTED: admin_note display + "Sửa & gửi lại" button
  - REVISION_REQUESTED: same as rejected

- [ ] **Step 2: Commit**

```bash
git add apps/owner/src/app/\(main\)/branches/\[id\]/page.tsx
git commit -m "feat(owner): add branch detail and edit page"
```

---

### Task 15: Owner — Court Management + Schedule Page

**Files:**
- Create: `apps/owner/src/app/(main)/branches/[id]/courts/page.tsx`
- Create: `apps/owner/src/app/(main)/branches/[id]/schedule/page.tsx`
- Create: `apps/owner/src/components/schedule-grid.tsx`

- [ ] **Step 1: Create court management page**

Fetches `GET /api/v1/branches/:branchId/courts`.

Layout:
- "Thêm sân" button → modal/inline form (`POST /api/v1/branches/:branchId/courts`)
- Court cards: name, type label, surface label, lighting badge, status badge
- Edit button → modal (`PATCH /api/v1/branches/:branchId/courts/:id`)
- Lock/Unlock button → confirm dialog (`PATCH .../courts/:id/status`)

- [ ] **Step 2: Create schedule grid component**

Shared schedule grid used by both owner and customer apps:

Props: `courtId`, `branchId`, `date`, `slots[]`, `editable` (maintenance toggle), `onMaintenanceToggle`

Layout:
- Vertical list of time slots
- Each slot row: time label (06:00–07:00) + status indicator + price
- Colors: available (green/primary-light), maintenance (grey), booked (red, Phase 2)
- If `editable`: click available slot → add maintenance, click maintenance → remove

- [ ] **Step 3: Create schedule page**

Layout:
- Date picker (single day)
- Court selector (tabs or dropdown for each court)
- Schedule grid component per selected court
- Maintenance toggle: click slot → `PATCH .../courts/:id/maintenance` with action add/remove
- Legend: color meanings

- [ ] **Step 4: Commit**

```bash
git add apps/owner/src/app/\(main\)/branches/\[id\]/courts/ apps/owner/src/app/\(main\)/branches/\[id\]/schedule/ apps/owner/src/components/schedule-grid.tsx
git commit -m "feat(owner): add court management and schedule pages"
```

---

## Group 5: Customer Frontend (Tasks 16-18)

### Task 16: Customer — Branch Search Page

**Files:**
- Create: `apps/web/src/app/(main)/branches/page.tsx`
- Create: `apps/web/src/components/branch-card.tsx`
- Create: `apps/web/src/components/branch-filters.tsx`

- [ ] **Step 1: Create branch card component**

Card showing: first image (or placeholder), name, address, rating stars + count, default_price formatted (VNĐ), total_courts, amenity icons (first 4).

Click → `/branches/[id]`.

Follow card design from CLAUDE.md: border grey-100, shadow-md, rounded-16px.

- [ ] **Step 2: Create branch filters component**

Desktop: sidebar (left, 280px wide).
Mobile: bottom sheet (trigger button "Bộ lọc").

Filters:
- City dropdown (fetched from `GET /api/v1/branches/locations`)
- District dropdown (dependent on selected city)
- Price range: two number inputs (min/max, VNĐ formatted)
- Min rating: star selector (1-5)
- Amenities: checkbox list with AMENITY_LABELS
- Sort: dropdown (Rating cao nhất, Giá thấp nhất, Giá cao nhất)
- "Xóa bộ lọc" reset button

On filter change → update URL search params → refetch.

- [ ] **Step 3: Create branch search page**

Layout:
- Search bar at top (text input, search icon, debounced)
- Filters sidebar (desktop) / filter button (mobile)
- Results: branch card grid (1 col mobile, 2 cols tablet, 3 cols desktop)
- Pagination at bottom (page numbers)
- Empty state: "Không tìm thấy cơ sở nào phù hợp"
- Loading skeleton grid

API: `GET /api/v1/branches?search=...&city=...&district=...&...`

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/\(main\)/branches/page.tsx apps/web/src/components/branch-card.tsx apps/web/src/components/branch-filters.tsx
git commit -m "feat(web): add branch search page with filters"
```

---

### Task 17: Customer — Branch Detail Page

**Files:**
- Create: `apps/web/src/app/(main)/branches/[id]/page.tsx`
- Create: `apps/web/src/components/schedule-grid.tsx`

- [ ] **Step 1: Create customer schedule grid**

Same visual as owner schedule grid but read-only (`editable=false`).
Shows available slots with prices, maintenance as grey unavailable.
No click interaction in Phase 1.

- [ ] **Step 2: Create branch detail page**

Fetches `GET /api/v1/branches/:id`.

Layout sections:
- **Image gallery**: carousel or grid of branch images
- **Header**: name, brand_name, address, rating stars + total_reviews
- **Info tabs**: Thông tin | Sân | Lịch
  - Thông tin: description, amenities (icons + labels), operating hours, contact info
  - Sân: court cards (name, type, surface, lighting)
  - Lịch: date picker + court selector + schedule grid (read-only)
- **Mini map**: Leaflet single marker showing branch location (if lat/lng present)
- **Reviews placeholder**: "Chưa có đánh giá" card (Phase 2)

Mobile: sections stack vertically, tabs become accordion or swipeable.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/app/\(main\)/branches/\[id\]/page.tsx apps/web/src/components/schedule-grid.tsx
git commit -m "feat(web): add branch detail page with schedule"
```

---

### Task 18: Integration Smoke Test + Learning Doc

**Files:**
- None (manual testing)
- Create: `docs/learning/05-branch-court-module.md`
- Modify: `docs/learning/README.md`

- [ ] **Step 1: Start all apps and test flows**

Run: `pnpm dev`

Test checklist:
1. Owner login → branches page (empty state) → click "Thêm cơ sở"
2. Wizard step 1: fill name, select amenities, upload image → Next
3. Wizard step 2: search address (Nominatim), verify auto-fill, fill contact → Next
4. Wizard step 3: add 2 courts, set prices, hours, slot duration → Next
5. Wizard step 4: review summary → "Gửi duyệt"
6. Branch list: new branch shows with PENDING badge
7. Customer login → `/branches` search page loads
8. Search: verify filters work (city, price, rating)
9. Click branch card → detail page loads with courts and schedule
10. Schedule: select date, see available slots with prices

- [ ] **Step 2: Write learning doc**

Create `docs/learning/05-branch-court-module.md` — tiếng Việt, dành cho người không biết lập trình. Giải thích:
- Branch & Court là gì (ví dụ cửa hàng có nhiều phòng)
- Wizard 4 bước hoạt động thế nào
- Schedule slot generation
- Search & filter
- Cập nhật `docs/learning/README.md` mục lục

- [ ] **Step 3: Final commit**

```bash
git add docs/learning/
git commit -m "docs: add branch & court module learning guide"
```
