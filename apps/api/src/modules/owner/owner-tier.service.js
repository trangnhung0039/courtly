import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';

const TIER_ROADMAP = [
  { tier: 'STARTER', min_bookings: 0, min_rating: 0, base_fee: '10%', monthly_fee: 0 },
  { tier: 'PARTNER', min_bookings: 100, min_rating: 4.0, base_fee: '7%', monthly_fee: 499_000 },
  { tier: 'PREMIUM', min_bookings: 300, min_rating: 4.3, base_fee: '4%', monthly_fee: 999_000 },
  { tier: 'ELITE', min_bookings: 600, min_rating: 4.6, base_fee: '1.5%', monthly_fee: 1_999_000 },
];

const TIER_ORDER = ['STARTER', 'PARTNER', 'PREMIUM', 'ELITE'];

const TIER_BENEFITS = {
  STARTER: {
    fee_discount: '0%',
    search_boost: '×1',
    featured_slots: 0,
    promotions_tool: false,
    branding: false,
  },
  PARTNER: {
    fee_discount: '-3%',
    search_boost: '×1.5',
    featured_slots: 1,
    promotions_tool: false,
    branding: false,
  },
  PREMIUM: {
    fee_discount: '-6%',
    search_boost: '×2',
    featured_slots: 3,
    promotions_tool: true,
    branding: false,
  },
  ELITE: {
    fee_discount: '-8.5%',
    search_boost: '×3',
    featured_slots: 5,
    promotions_tool: true,
    branding: true,
  },
};

function getTierIndex(tier) {
  return TIER_ORDER.indexOf(tier);
}

function getNextTier(tier) {
  const idx = getTierIndex(tier);
  if (idx >= TIER_ORDER.length - 1) return null;
  return TIER_ORDER[idx + 1];
}

async function getOwnerTierRecord(userId) {
  const record = await db.ownerTierRecord.findUnique({
    where: { userId },
  });
  if (!record) {
    throw new AppError(
      'Không tìm thấy thông tin hạng',
      404,
      'TIER_NOT_FOUND',
    );
  }
  return record;
}

async function getOwnerFirstBranch(userId) {
  const branch = await db.branch.findFirst({
    where: { ownerId: userId, status: { not: 'DELETED' } },
    orderBy: { createdAt: 'asc' },
  });
  if (!branch) {
    throw new AppError(
      'Không tìm thấy cơ sở nào',
      404,
      'BRANCH_NOT_FOUND',
    );
  }
  return branch;
}

function requireTier(record, minTier, errorMessage) {
  const current = getTierIndex(record.tier);
  const required = getTierIndex(minTier);
  if (current < required) {
    throw new AppError(errorMessage, 403, 'TIER_REQUIRED');
  }
}

// ─── Tier Info ─────────────────────────────────────────

export async function getTierInfo(userId) {
  const record = await getOwnerTierRecord(userId);
  const nextTier = getNextTier(record.tier);
  const nextRoadmap = nextTier
    ? TIER_ROADMAP.find((r) => r.tier === nextTier)
    : null;

  return {
    current_tier: record.tier,
    subscription_plan: record.subscriptionPlan,
    monthly_fee: record.subscriptionFee,
    fee_percent: Number(record.feePercent),
    stats: {
      monthly_bookings: record.monthlyBookings,
      avg_rating: Number(record.avgRating),
      fill_rate: Number(record.fillRate),
      cancellation_rate: Number(record.cancellationRate),
      response_rate: Number(record.responseRate),
    },
    next_tier: nextTier,
    requirements_for_next: nextRoadmap
      ? {
          bookings_needed: nextRoadmap.min_bookings,
          min_rating: nextRoadmap.min_rating,
        }
      : null,
    is_grace_month: record.isGraceMonth,
    benefits: TIER_BENEFITS[record.tier],
    tier_roadmap: TIER_ROADMAP,
  };
}

export async function getTierHistory(userId) {
  const record = await getOwnerTierRecord(userId);
  const currentIndex = getTierIndex(record.tier);
  const totalMonths = Math.min(currentIndex + 2, TIER_ORDER.length);
  const history = [];

  for (let i = totalMonths - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);

    const tierIndex = Math.max(0, currentIndex - i);
    const tier = TIER_ORDER[tierIndex];
    const previousTier = history.at(-1)?.tier ?? null;
    const change = previousTier == null
      ? null
      : getTierIndex(tier) > getTierIndex(previousTier)
        ? 'UP'
        : getTierIndex(tier) < getTierIndex(previousTier)
          ? 'DOWN'
          : null;

    history.push({
      month: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      bookings: Math.max(0, record.monthlyBookings - (i * 70)),
      rating: Math.max(0, Number(record.avgRating) - (i * 0.2)),
      tier,
      change,
    });
  }

  if (history.length === 0) {
    history.push({
      month: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
      bookings: record.monthlyBookings,
      rating: Number(record.avgRating),
      tier: record.tier,
      change: null,
    });
  }

  return { history };
}

// ─── Branding ──────────────────────────────────────────

export async function getBranding(userId) {
  const record = await getOwnerTierRecord(userId);
  requireTier(
    record,
    'ELITE',
    'Đặc quyền Elite — Nâng hạng để mở khóa tính năng này',
  );

  const branch = await getOwnerFirstBranch(userId);
  const ownerBranches = await db.branch.findMany({
    where: { ownerId: userId, status: { not: 'DELETED' } },
    select: { id: true },
    orderBy: { createdAt: 'asc' },
  });
  const branding = await db.branchBranding.findFirst({
    where: { branchId: { in: ownerBranches.map((item) => item.id) } },
    orderBy: { updatedAt: 'asc' },
  });

  if (!branding) {
    return {
      display_name: branch.name,
      tagline: null,
      brand_color: null,
      logo_url: null,
      banner_url: null,
      announcement: null,
      show_rating: true,
      show_booking_count: true,
      website: null,
      facebook: null,
      instagram: null,
      phone: null,
    };
  }

  return formatBranding(branding);
}

export async function updateBranding(userId, body) {
  const record = await getOwnerTierRecord(userId);
  requireTier(
    record,
    'ELITE',
    'Đặc quyền Elite — Nâng hạng để mở khóa tính năng này',
  );

  const branch = await getOwnerFirstBranch(userId);
  const ownerBranches = await db.branch.findMany({
    where: { ownerId: userId, status: { not: 'DELETED' } },
    select: { id: true, name: true },
    orderBy: { createdAt: 'asc' },
  });

  const data = {};
  if (body.display_name !== undefined) data.displayName = body.display_name;
  if (body.tagline !== undefined) data.tagline = body.tagline;
  if (body.brand_color !== undefined) data.brandColor = body.brand_color;
  if (body.logo_url !== undefined) data.logoUrl = body.logo_url;
  if (body.banner_url !== undefined) data.bannerUrl = body.banner_url;
  if (body.announcement !== undefined) data.announcement = body.announcement;
  if (body.show_rating !== undefined) data.showRating = body.show_rating;
  if (body.show_booking_count !== undefined) data.showBookingCount = body.show_booking_count;
  if (body.website !== undefined) data.website = body.website;
  if (body.facebook !== undefined) data.facebook = body.facebook;
  if (body.instagram !== undefined) data.instagram = body.instagram;
  if (body.phone !== undefined) data.phone = body.phone;

  await db.$transaction(
    ownerBranches.map((item) =>
      db.branchBranding.upsert({
        where: { branchId: item.id },
        create: {
          branchId: item.id,
          displayName: body.display_name ?? item.name,
          ...data,
        },
        update: data,
      })
    ),
  );

  const branding = await db.branchBranding.findUnique({
    where: { branchId: branch.id },
  });

  return formatBranding(branding);
}

function formatBranding(b) {
  return {
    display_name: b.displayName,
    tagline: b.tagline,
    brand_color: b.brandColor,
    logo_url: b.logoUrl,
    banner_url: b.bannerUrl,
    announcement: b.announcement,
    show_rating: b.showRating,
    show_booking_count: b.showBookingCount,
    website: b.website,
    facebook: b.facebook,
    instagram: b.instagram,
    phone: b.phone,
  };
}

// ─── Promotions ────────────────────────────────────────

export async function listPromotions(userId, query) {
  const record = await getOwnerTierRecord(userId);
  requireTier(
    record,
    'PREMIUM',
    'Tính năng này yêu cầu hạng Premium trở lên',
  );

  const where = { createdBy: userId };
  if (query.status !== 'all') {
    where.status = query.status.toUpperCase();
  }

  const [vouchers, activeCnt, totalUsesAgg, autoApplyCnt] = await Promise.all([
    db.voucher.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    }),
    db.voucher.count({
      where: { createdBy: userId, status: 'ACTIVE' },
    }),
    db.voucher.aggregate({
      where: { createdBy: userId },
      _sum: { currentUses: true },
    }),
    db.voucher.count({
      where: { createdBy: userId, autoApply: true, status: 'ACTIVE' },
    }),
  ]);

  return {
    stats: {
      active: activeCnt,
      total_uses: totalUsesAgg._sum.currentUses ?? 0,
      auto_apply: autoApplyCnt,
    },
    promotions: vouchers.map(formatVoucher),
  };
}

export async function createPromotion(userId, body) {
  const record = await getOwnerTierRecord(userId);
  requireTier(
    record,
    'PREMIUM',
    'Tính năng này yêu cầu hạng Premium trở lên',
  );

  let code = body.code;
  if (code === 'AUTO') {
    code = generateVoucherCode();
  }

  const existing = await db.voucher.findUnique({ where: { code } });
  if (existing) {
    throw new AppError(
      'Mã này đã được sử dụng. Vui lòng chọn mã khác hoặc nhấn Tạo tự động',
      409,
      'DUPLICATE',
    );
  }

  const voucher = await db.voucher.create({
    data: {
      code,
      name: body.name,
      description: body.description ?? null,
      type: body.type,
      value: body.value,
      targetTiers: body.target_tiers,
      minOrderAmount: body.min_order_amount,
      maxUses: body.max_uses ?? null,
      usesPerUser: body.uses_per_user,
      startDate: new Date(body.start_date),
      endDate: new Date(body.end_date),
      autoApply: body.auto_apply,
      maxDiscount: body.max_discount ?? null,
      combinable: body.combinable,
      branchId: body.scope === 'ALL_BRANCHES' ? null : (body.branch_ids?.[0] ?? null),
      applicableBranchIds: body.scope === 'ALL_BRANCHES' ? [] : (body.branch_ids ?? []),
      createdBy: userId,
      status: 'ACTIVE',
    },
  });

  return formatVoucher(voucher);
}

export async function updatePromotion(userId, promotionId, body) {
  const voucher = await db.voucher.findUnique({
    where: { id: promotionId },
  });
  if (!voucher) {
    throw new AppError(
      'Không tìm thấy mã giảm giá',
      404,
      'NOT_FOUND',
    );
  }
  if (voucher.createdBy !== userId) {
    throw new AppError(
      'Không có quyền chỉnh sửa mã giảm giá này',
      403,
      'FORBIDDEN',
    );
  }

  const data = {};
  if (body.name !== undefined) data.name = body.name;
  if (body.description !== undefined) data.description = body.description;
  if (body.value !== undefined) data.value = body.value;
  if (body.target_tiers !== undefined) data.targetTiers = body.target_tiers;
  if (body.min_order_amount !== undefined) data.minOrderAmount = body.min_order_amount;
  if (body.max_uses !== undefined) data.maxUses = body.max_uses;
  if (body.uses_per_user !== undefined) data.usesPerUser = body.uses_per_user;
  if (body.end_date !== undefined) data.endDate = new Date(body.end_date);
  if (body.auto_apply !== undefined) data.autoApply = body.auto_apply;
  if (body.max_discount !== undefined) data.maxDiscount = body.max_discount;
  if (body.combinable !== undefined) data.combinable = body.combinable;
  
  if (body.scope !== undefined || body.branch_ids !== undefined) {
    const scope = body.scope ?? (voucher.branchId || voucher.applicableBranchIds.length > 0 ? 'SPECIFIC_BRANCHES' : 'ALL_BRANCHES');
    data.branchId = scope === 'ALL_BRANCHES' ? null : (body.branch_ids?.[0] ?? null);
    data.applicableBranchIds = scope === 'ALL_BRANCHES' ? [] : (body.branch_ids ?? []);
  }
  
  if (body.status !== undefined) data.status = body.status;

  const updated = await db.voucher.update({
    where: { id: promotionId },
    data,
  });

  return formatVoucher(updated);
}

function formatVoucher(v) {
  return {
    id: v.id,
    code: v.code,
    name: v.name,
    description: v.description,
    type: v.type,
    value: v.value,
    target_tiers: v.targetTiers,
    min_order_amount: v.minOrderAmount,
    max_uses: v.maxUses,
    uses_per_user: v.uses_per_user,
    current_uses: v.currentUses,
    max_discount: v.maxDiscount,
    auto_apply: v.autoApply,
    combinable: v.combinable,
    scope: (v.branchId || (v.applicableBranchIds && v.applicableBranchIds.length > 0)) ? 'SPECIFIC_BRANCHES' : 'ALL_BRANCHES',
    branch_ids: v.applicableBranchIds || [],
    start_date: v.startDate.toISOString().split('T')[0],
    end_date: v.endDate.toISOString().split('T')[0],
    status: v.status,
    created_at: v.createdAt.toISOString(),
  };
}

function generateVoucherCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}
