import { z } from 'zod';

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Định dạng ngày phải là YYYY-MM-DD');

// ─── Revenue ────────────────────────────────────────────

export const revenueQuerySchema = z.object({
  from: dateString,
  to: dateString,
  owner_id: z.string().uuid('owner_id không hợp lệ').optional(),
  branch_id: z.string().uuid('branch_id không hợp lệ').optional(),
}).refine(
  (d) => new Date(d.from) <= new Date(d.to),
  { message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc' },
);

// ─── Loyalty Config ─────────────────────────────────────

const loyaltyRulesSchema = z.object({
  points_per_booking: z.number().int().min(0).optional(),
  points_per_review: z.number().int().min(0).optional(),
  points_first_booking: z.number().int().min(0).optional(),
  birthday_bonus: z.number().int().min(0).optional(),
  points_expiry_months: z.number().int().min(1).optional(),
}).optional();

const tierThresholdsSchema = z.record(
  z.object({
    min_points: z.number().int().min(0),
  }),
).optional();

export const updateLoyaltyConfigSchema = z.object({
  loyalty_rules: loyaltyRulesSchema,
  customer_tier_thresholds: tierThresholdsSchema,
  owner_tier_thresholds: z.record(
    z.object({
      min_bookings: z.number().int().min(0).optional(),
      min_rating: z.number().min(0).max(5).optional(),
      min_fill_rate: z.number().min(0).max(100).optional(),
    }),
  ).optional(),
  birthday_config: z.object({
    enabled: z.boolean().optional(),
    bonus_points: z.number().int().min(0).optional(),
    voucher_type: z.enum(['PERCENT', 'FIXED']).optional(),
    voucher_value: z.number().int().min(0).optional(),
  }).optional(),
}).refine(
  (d) => Object.keys(d).length > 0,
  { message: 'Cần ít nhất một trường để cập nhật' },
);

// ─── Fee Config ─────────────────────────────────────────

export const updateFeeConfigSchema = z.object({
  base_fees: z.record(
    z.object({
      service_fee_percent: z.number().min(0).max(100),
      subscription_fee: z.number().int().min(0),
    }),
  ).optional(),
  volume_discount_tiers: z.array(
    z.object({
      min_bookings: z.number().int().min(0),
      discount_percent: z.number().min(0).max(100),
    }),
  ).optional(),
}).refine(
  (d) => Object.keys(d).length > 0,
  { message: 'Cần ít nhất một trường để cập nhật' },
);

// ─── Fee Calculate ─────────────────────────────────────

export const feeCalculateBodySchema = z.object({
  estimated_revenue: z.number().int().min(0),
  plan: z.enum(['STARTER', 'PARTNER', 'PREMIUM', 'ELITE']),
});

// ─── Voucher ────────────────────────────────────────────

export const voucherListQuerySchema = z.object({
  status: z.enum(['ACTIVE', 'PAUSED', 'EXPIRED']).optional(),
  search: z.string().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createVoucherSchema = z.object({
  code: z
    .string()
    .min(3, 'Mã voucher tối thiểu 3 ký tự')
    .max(20, 'Mã voucher tối đa 20 ký tự')
    .regex(
      /^[A-Z0-9_-]+$/,
      'Mã voucher chỉ chứa chữ in hoa, số, dấu gạch ngang và gạch dưới',
    ),
  name: z
    .string()
    .min(1, 'Tên voucher không được để trống')
    .max(100, 'Tên voucher tối đa 100 ký tự'),
  description: z.string().max(500).optional(),
  type: z.enum(['PERCENT', 'FIXED'], {
    errorMap: () => ({ message: 'Loại voucher phải là PERCENT hoặc FIXED' }),
  }),
  value: z
    .number()
    .int('Giá trị phải là số nguyên')
    .min(1, 'Giá trị phải lớn hơn 0'),
  target_tiers: z.array(
    z.enum(['BRONZE', 'SILVER', 'GOLD', 'PLATINUM']),
  ).default([]),
  min_order_amount: z
    .number()
    .int('Số tiền tối thiểu phải là số nguyên')
    .min(0)
    .default(0),
  max_uses: z
    .number()
    .int('Số lần sử dụng phải là số nguyên')
    .min(1)
    .nullable()
    .optional(),
  uses_per_user: z
    .number()
    .int('Số lần sử dụng mỗi người phải là số nguyên')
    .min(1)
    .default(1),
  start_date: dateString,
  end_date: dateString,
  auto_apply: z.boolean().default(false),
  max_discount: z
    .number()
    .int('Giảm tối đa phải là số nguyên')
    .min(0)
    .nullable()
    .optional(),
}).refine(
  (d) => new Date(d.start_date) <= new Date(d.end_date),
  { message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc' },
).refine(
  (d) => {
    if (d.type === 'PERCENT') return d.value <= 100;
    return true;
  },
  { message: 'Giá trị phần trăm không được vượt quá 100' },
);

// ─── Web home (trang chủ khách localhost:3000) ─────────

const webHeroSlideSchema = z.object({
  image: z.string().min(1, 'URL ảnh không được để trống'),
  overlay: z.string().min(1),
  badge: z.string().max(80),
  title: z.string().max(200),
  subtitle: z.string().max(500),
  cta: z.string().max(80),
  href: z.string().min(1),
});

const webBannerIcon = z.enum(['percent', 'star', 'gift', 'lightning', 'trophy', 'confetti']);
const webBannerSchema = z.object({
  gradient: z.string().min(1),
  icon_key: webBannerIcon,
  title: z.string().max(200),
  subtitle: z.string().max(400),
  href: z.string().min(1),
});

const webCategoryIcon = z.enum([
  'racquet',
  'map_pin',
  'tag',
  'fire',
  'star',
  'storefront',
  'currency',
  'squares_four',
]);

const webCategorySchema = z.object({
  label: z.string().max(40),
  icon_key: webCategoryIcon,
  href: z.string().min(1),
});

const webCtaSchema = z.object({
  title: z.string().max(200),
  subtitle: z.string().max(500),
  primary_label: z.string().max(80),
  primary_href: z.string().min(1),
  secondary_label: z.string().max(80),
  secondary_href: z.string().min(1),
});

export const webHomeConfigSchema = z.object({
  hero_slides: z.array(webHeroSlideSchema).min(1).max(12),
  categories: z.array(webCategorySchema).min(1).max(12),
  banner_public_single: z.array(webBannerSchema).max(1),
  banner_public_double: z.array(webBannerSchema).max(2),
  banner_auth_single: z.array(webBannerSchema).max(1),
  banner_auth_double: z.array(webBannerSchema).max(2),
  cta: webCtaSchema,
});
