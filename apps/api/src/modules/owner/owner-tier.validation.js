import { z } from 'zod';

export const updateBrandingSchema = z.object({
  display_name: z.string().min(2).max(100).optional(),
  tagline: z.string().max(80).optional(),
  brand_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Mã màu phải có dạng #RRGGBB').optional(),
  logo_url: z.string().url().optional(),
  banner_url: z.string().url().optional(),
  announcement: z.string().max(500).optional().nullable(),
  show_rating: z.boolean().optional(),
  show_booking_count: z.boolean().optional(),
  website: z.string().url().max(255).optional().nullable(),
  facebook: z.string().max(100).optional().nullable(),
  instagram: z.string().max(100).optional().nullable(),
  phone: z.string().regex(/^0[3-9]\d{7,8}$/, 'SĐT không hợp lệ').optional().nullable(),
});

export const createPromotionSchema = z.object({
  code: z.string().min(4).max(20).toUpperCase(),
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  type: z.enum(['PERCENT', 'FIXED']),
  value: z.number().int().positive(),
  target_tiers: z.array(z.enum(['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'])).default([]),
  scope: z.enum(['CURRENT_BRANCH', 'ALL_BRANCHES', 'SPECIFIC_BRANCHES']).default('CURRENT_BRANCH'),
  branch_ids: z.array(z.string().uuid()).optional(),
  min_order_amount: z.number().int().min(0).default(0),
  max_uses: z.number().int().positive().optional(),
  uses_per_user: z.number().int().positive().default(1),
  start_date: z.string().date(),
  end_date: z.string().date(),
  auto_apply: z.boolean().default(false),
  max_discount: z.number().int().positive().optional(),
  combinable: z.boolean().default(false),
}).refine(
  (data) => data.type !== 'PERCENT' || data.value <= 50,
  { path: ['value'], message: 'Phần trăm giảm giá tối đa 50%' },
).refine(
  (data) => new Date(data.end_date) > new Date(data.start_date),
  { path: ['end_date'], message: 'Ngày kết thúc phải sau ngày bắt đầu' },
).refine(
  (data) => new Date(data.start_date) >= new Date(new Date().toISOString().split('T')[0]),
  { path: ['start_date'], message: 'Ngày bắt đầu phải từ hôm nay trở đi' },
);

export const updatePromotionSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  value: z.number().int().positive().optional(),
  target_tiers: z.array(z.enum(['BRONZE', 'SILVER', 'GOLD', 'PLATINUM'])).optional(),
  scope: z.enum(['CURRENT_BRANCH', 'ALL_BRANCHES', 'SPECIFIC_BRANCHES']).optional(),
  branch_ids: z.array(z.string().uuid()).optional(),
  min_order_amount: z.number().int().min(0).optional(),
  max_uses: z.number().int().positive().optional().nullable(),
  uses_per_user: z.number().int().positive().optional(),
  end_date: z.string().date().optional(),
  auto_apply: z.boolean().optional(),
  max_discount: z.number().int().positive().optional().nullable(),
  combinable: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'PAUSED']).optional(),
});

export const promotionListQuerySchema = z.object({
  status: z.enum(['all', 'active', 'paused', 'expired']).default('all'),
});
