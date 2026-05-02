import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';
import { exportQueue } from '../../jobs/index.js';

/**
 * @typedef RevenueQuery
 * @property {string} from
 * @property {string} to
 * @property {string | undefined} [owner_id]
 * @property {string | undefined} [branch_id]
 */

/**
 * @typedef RevenueBooking
 * @property {string} id
 * @property {number} finalAmount
 * @property {number} serviceFee
 * @property {string} branchId
 * @property {{
 *   id: string;
 *   name: string;
 *   ownerId: string;
 *   owner: { id: string; fullName: string };
 * }} branch
 */

/** @typedef {'loyalty_rules' | 'customer_tier_thresholds' | 'owner_tier_thresholds' | 'birthday_config'} LoyaltyConfigKey */
/** @typedef {'base_fees' | 'volume_discount_tiers'} FeeConfigKey */
/** @typedef {Record<string, unknown>} JsonRecord */

// ─── Defaults ───────────────────────────────────────────

const DEFAULT_LOYALTY_RULES = {
  points_per_booking: 10,
  points_per_review: 5,
  points_first_booking: 50,
  birthday_bonus: 100,
  points_expiry_months: 12,
};

const DEFAULT_CUSTOMER_TIER_THRESHOLDS = {
  BRONZE: { min_points: 0 },
  SILVER: { min_points: 200 },
  GOLD: { min_points: 500 },
  PLATINUM: { min_points: 1000 },
};

const DEFAULT_OWNER_TIER_THRESHOLDS = {
  STARTER: { min_bookings: 0, min_rating: 0, min_fill_rate: 0 },
  PARTNER: { min_bookings: 50, min_rating: 3.5, min_fill_rate: 30 },
  PREMIUM: { min_bookings: 200, min_rating: 4.0, min_fill_rate: 50 },
  ELITE: { min_bookings: 500, min_rating: 4.5, min_fill_rate: 70 },
};

const DEFAULT_BIRTHDAY_CONFIG = {
  enabled: true,
  bonus_points: 100,
  voucher_type: 'PERCENT',
  voucher_value: 10,
};

const DEFAULT_BASE_FEES = {
  STARTER: { service_fee_percent: 10, subscription_fee: 0 },
  PARTNER: { service_fee_percent: 8, subscription_fee: 500000 },
  PREMIUM: { service_fee_percent: 6, subscription_fee: 1500000 },
  ELITE: { service_fee_percent: 4, subscription_fee: 3000000 },
};

const DEFAULT_VOLUME_DISCOUNT_TIERS = [
  { min_bookings: 100, discount_percent: 5 },
  { min_bookings: 300, discount_percent: 10 },
  { min_bookings: 500, discount_percent: 15 },
];

const PAYMENT_FEE_PERCENT = 1.5;

/** @param {unknown} value @returns {JsonRecord} */
function asJsonRecord(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return /** @type {JsonRecord} */ (value);
  }

  return {};
}

// ─── Revenue ────────────────────────────────────────────

/** @param {RevenueQuery} query */
export async function getRevenue({ from, to, owner_id, branch_id }) {
  const fromDate = new Date(from);
  const toDate = new Date(to);
  toDate.setHours(23, 59, 59, 999);

  /** @type {import('@prisma/client').Prisma.BookingWhereInput} */
  const bookingWhere = {
    status: 'COMPLETED',
    completedAt: { gte: fromDate, lte: toDate },
    payment: { status: 'COMPLETED' },
  };

  if (branch_id) {
    bookingWhere.branchId = branch_id;
  } else if (owner_id) {
    bookingWhere.branch = { ownerId: owner_id };
  }

  /** @type {RevenueBooking[]} */
  const bookings = await db.booking.findMany({
    where: bookingWhere,
    select: {
      id: true,
      finalAmount: true,
      serviceFee: true,
      branchId: true,
      branch: {
        select: {
          id: true,
          name: true,
          ownerId: true,
          owner: { select: { id: true, fullName: true } },
        },
      },
    },
  });

  let totalRevenue = 0;
  let totalPlatformFee = 0;
  let totalPaymentFee = 0;
  const ownerMap = new Map();

  for (const b of bookings) {
    const paymentFee = Math.round(
      b.finalAmount * PAYMENT_FEE_PERCENT / 100,
    );

    totalRevenue += b.finalAmount;
    totalPlatformFee += b.serviceFee;
    totalPaymentFee += paymentFee;

    const ownerId = b.branch.ownerId;
    if (!ownerMap.has(ownerId)) {
      ownerMap.set(ownerId, {
        owner_id: ownerId,
        owner_name: b.branch.owner.fullName,
        total_revenue: 0,
        total_platform_fee: 0,
        total_payment_fee: 0,
        total_bookings: 0,
        branches: new Map(),
      });
    }

    const ownerEntry = ownerMap.get(ownerId);
    ownerEntry.total_revenue += b.finalAmount;
    ownerEntry.total_platform_fee += b.serviceFee;
    ownerEntry.total_payment_fee += paymentFee;
    ownerEntry.total_bookings += 1;

    if (!ownerEntry.branches.has(b.branchId)) {
      ownerEntry.branches.set(b.branchId, {
        branch_id: b.branchId,
        branch_name: b.branch.name,
        total_revenue: 0,
        total_bookings: 0,
      });
    }

    const branchEntry = ownerEntry.branches.get(b.branchId);
    branchEntry.total_revenue += b.finalAmount;
    branchEntry.total_bookings += 1;
  }

  const byOwner = Array.from(ownerMap.values()).map((o) => ({
    owner_id: o.owner_id,
    owner_name: o.owner_name,
    total_revenue: o.total_revenue,
    total_platform_fee: o.total_platform_fee,
    total_payment_fee: o.total_payment_fee,
    total_bookings: o.total_bookings,
    branches: Array.from(o.branches.values()),
  }));

  return {
    from,
    to,
    total_revenue: totalRevenue,
    total_platform_fee: totalPlatformFee,
    total_payment_fee: totalPaymentFee,
    total_bookings: bookings.length,
    by_owner: byOwner,
  };
}

/** @param {string} adminId @param {RevenueQuery} query */
export async function queueRevenueExport(adminId, query) {
  await exportQueue.add('revenue-export', { adminId, ...query });
  return { message: 'Đang xử lý, sẽ gửi thông báo khi hoàn tất' };
}

// ─── Loyalty Config ─────────────────────────────────────

/** @type {LoyaltyConfigKey[]} */
const LOYALTY_CONFIG_KEYS = [
  'loyalty_rules',
  'customer_tier_thresholds',
  'owner_tier_thresholds',
  'birthday_config',
];

/** @type {Record<LoyaltyConfigKey, JsonRecord>} */
const LOYALTY_DEFAULTS = {
  loyalty_rules: DEFAULT_LOYALTY_RULES,
  customer_tier_thresholds: DEFAULT_CUSTOMER_TIER_THRESHOLDS,
  owner_tier_thresholds: DEFAULT_OWNER_TIER_THRESHOLDS,
  birthday_config: DEFAULT_BIRTHDAY_CONFIG,
};

export async function getLoyaltyConfig() {
  const rows = await db.systemConfig.findMany({
    where: { key: { in: LOYALTY_CONFIG_KEYS } },
  });

  const configMap = new Map(rows.map((r) => [r.key, r.value]));

  return {
    loyalty_rules: configMap.get('loyalty_rules')
      ?? DEFAULT_LOYALTY_RULES,
    customer_tier_thresholds: configMap.get('customer_tier_thresholds')
      ?? DEFAULT_CUSTOMER_TIER_THRESHOLDS,
    owner_tier_thresholds: configMap.get('owner_tier_thresholds')
      ?? DEFAULT_OWNER_TIER_THRESHOLDS,
    birthday_config: configMap.get('birthday_config')
      ?? DEFAULT_BIRTHDAY_CONFIG,
  };
}

/** @param {string} adminId @param {Partial<Record<LoyaltyConfigKey, JsonRecord>>} updates */
export async function updateLoyaltyConfig(adminId, updates) {
  const upserts = [];

  for (const key of LOYALTY_CONFIG_KEYS) {
    if (updates[key] === undefined) continue;

    const existing = await db.systemConfig.findUnique({
      where: { key },
    });

    const merged = {
      ...(existing ? asJsonRecord(existing.value) : LOYALTY_DEFAULTS[key]),
      ...asJsonRecord(updates[key]),
    };

    upserts.push(
      db.systemConfig.upsert({
        where: { key },
        create: {
          key,
          value: /** @type {import('@prisma/client').Prisma.InputJsonValue} */ (merged),
          updatedBy: adminId,
        },
        update: {
          value: /** @type {import('@prisma/client').Prisma.InputJsonValue} */ (merged),
          updatedBy: adminId,
        },
      }),
    );
  }

  if (upserts.length === 0) {
    throw new AppError(
      'Không có trường nào hợp lệ để cập nhật',
      400,
      'NO_VALID_FIELDS',
    );
  }

  await Promise.all(upserts);
  return getLoyaltyConfig();
}

// ─── Fee Config ─────────────────────────────────────────

/** @type {FeeConfigKey[]} */
const FEE_CONFIG_KEYS = ['base_fees', 'volume_discount_tiers'];

export async function getFeeConfig() {
  const rows = await db.systemConfig.findMany({
    where: { key: { in: FEE_CONFIG_KEYS } },
  });

  const configMap = new Map(rows.map((r) => [r.key, r.value]));

  return {
    base_fees: configMap.get('base_fees') ?? DEFAULT_BASE_FEES,
    volume_discount_tiers: configMap.get('volume_discount_tiers')
      ?? DEFAULT_VOLUME_DISCOUNT_TIERS,
    payment_fee_percent: PAYMENT_FEE_PERCENT,
  };
}

/** @param {string} adminId @param {Partial<Record<FeeConfigKey, unknown>>} updates */
export async function updateFeeConfig(adminId, updates) {
  const upserts = [];

  for (const key of FEE_CONFIG_KEYS) {
    if (updates[key] === undefined) continue;

    upserts.push(
      db.systemConfig.upsert({
        where: { key },
        create: {
          key,
          value: /** @type {import('@prisma/client').Prisma.InputJsonValue} */ (updates[key]),
          updatedBy: adminId,
        },
        update: {
          value: /** @type {import('@prisma/client').Prisma.InputJsonValue} */ (updates[key]),
          updatedBy: adminId,
        },
      }),
    );
  }

  if (upserts.length === 0) {
    throw new AppError(
      'Không có trường nào hợp lệ để cập nhật',
      400,
      'NO_VALID_FIELDS',
    );
  }

  await Promise.all(upserts);
  return getFeeConfig();
}

// ─── System Vouchers ────────────────────────────────────

/**
 * @param {{
 *   status?: import('@prisma/client').VoucherStatus;
 *   search?: string;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function listVouchers({
  status,
  search,
  page = 1,
  limit = 20,
}) {
  /** @type {import('@prisma/client').Prisma.VoucherWhereInput} */
  const where = { branchId: null };

  if (status) where.status = status;
  if (search) {
    where.OR = [
      { code: { contains: search, mode: 'insensitive' } },
      { name: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    db.voucher.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.voucher.count({ where }),
  ]);

  const data = items.map(formatVoucher);

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

/** @param {string} adminId @param {any} input */
export async function createVoucher(adminId, input) {
  const existing = await db.voucher.findUnique({
    where: { code: input.code },
  });
  if (existing) {
    throw new AppError(
      'Mã voucher đã tồn tại',
      409,
      'VOUCHER_CODE_EXISTS',
    );
  }

  const voucher = await db.voucher.create({
    data: {
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      type: input.type,
      value: input.value,
      targetTiers: input.target_tiers,
      minOrderAmount: input.min_order_amount,
      maxUses: input.max_uses ?? null,
      usesPerUser: input.uses_per_user,
      startDate: new Date(input.start_date),
      endDate: new Date(input.end_date),
      autoApply: input.auto_apply,
      maxDiscount: input.max_discount ?? null,
      branchId: null,
      createdBy: adminId,
      status: 'ACTIVE',
    },
  });

  return formatVoucher(voucher);
}

/** @param {import('@prisma/client').Voucher} v */
function formatVoucher(v) {
  return {
    id: v.id,
    code: v.code,
    name: v.name,
    description: v.description,
    type: v.type,
    value: v.value,
    min_order_amount: v.minOrderAmount,
    max_uses: v.maxUses,
    uses_per_user: v.usesPerUser,
    current_uses: v.currentUses,
    target_tiers: v.targetTiers,
    max_discount: v.maxDiscount,
    auto_apply: v.autoApply,
    combinable: v.combinable,
    start_date: v.startDate.toISOString().split('T')[0],
    end_date: v.endDate.toISOString().split('T')[0],
    status: v.status,
    created_at: v.createdAt.toISOString(),
  };
}
