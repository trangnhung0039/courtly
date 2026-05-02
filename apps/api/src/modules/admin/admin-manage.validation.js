import { z } from 'zod';

// ─── Rankings ──────────────────────────────────────────

export const customerRankingsQuerySchema = z.object({
  tier: z.enum(['BRONZE', 'SILVER', 'GOLD', 'PLATINUM']).optional(),
  search: z.string().max(100).optional(),
  sort: z.enum(['points_desc', 'points_asc', 'reputation_desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adjustPointsSchema = z.object({
  points: z.number().int().refine((v) => v !== 0, {
    message: 'Điểm điều chỉnh không được bằng 0',
  }),
  note: z.string().min(1, 'Ghi chú là bắt buộc').max(500),
});

export const ownerRankingsQuerySchema = z.object({
  tier: z.enum(['STARTER', 'PARTNER', 'PREMIUM', 'ELITE']).optional(),
  search: z.string().max(100).optional(),
  sort: z.enum(['bookings_desc', 'rating_desc', 'fill_rate_desc']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// ─── Reports ───────────────────────────────────────────

export const reportsQuerySchema = z.object({
  status: z.enum(['PENDING', 'RESOLVED', 'DISMISSED']).optional(),
  branch_id: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const handleReportSchema = z.object({
  action: z.enum(['resolve', 'dismiss']),
  note: z.string().max(1000).optional(),
});

// ─── Courts ────────────────────────────────────────────

export const adminCourtsQuerySchema = z.object({
  status: z.enum(['ACTIVE', 'LOCKED']).optional(),
  search: z.string().max(100).optional(),
  branch_id: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const adminReviewsQuerySchema = z.object({
  visibility: z.enum(['all', 'hidden', 'visible']).optional().default('all'),
  branch_id: z.string().uuid().optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const courtLockSchema = z.object({
  action: z.enum(['lock', 'unlock']),
  reason: z.string().max(500).optional(),
}).refine(
  (d) => d.action === 'unlock' || (d.reason && d.reason.trim().length > 0),
  { message: 'Lý do khóa là bắt buộc', path: ['reason'] },
);

// ─── Reviews ───────────────────────────────────────────

export const reviewHideSchema = z.object({
  action: z.enum(['hide', 'unhide']),
});

// ─── Income Stats ──────────────────────────────────────

export const incomeStatsQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

// ─── Payments ──────────────────────────────────────────

export const adminPaymentsQuerySchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED', 'FAILED']).optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

