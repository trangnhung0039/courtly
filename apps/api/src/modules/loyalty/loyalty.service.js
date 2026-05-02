import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';

const TIER_THRESHOLDS = [
  { tier: 'PLATINUM', min: 5000 },
  { tier: 'GOLD', min: 2500 },
  { tier: 'SILVER', min: 1000 },
  { tier: 'BRONZE', min: 0 },
];

const POINTS_TO_VND = 1000;

const BADGE_METADATA = {
  trusted: {
    key: 'trusted',
    name: 'Đáng Tin Cậy',
    description: 'Điểm uy tín từ 80 trở lên và hơn 10 lần đặt sân hoàn thành',
  },
  frequent: {
    key: 'frequent',
    name: 'Người Chơi Thường Xuyên',
    description: 'Hơn 20 booking trong 3 tháng gần nhất',
  },
  vip: {
    key: 'vip',
    name: 'VIP',
    description: 'Hạng thành viên Bạch Kim',
  },
};

async function getLoyaltyPointsSummary(userId) {
  const tierRecord = await db.customerTierRecord.findUnique({
    where: { userId },
  });

  const tier = tierRecord?.tier ?? 'BRONZE';
  const activePoints = tierRecord?.activePoints ?? 0;
  const totalPoints = tierRecord?.totalPoints ?? 0;

  const nextTierInfo = getNextTier(totalPoints);

  const now = new Date();
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

  const expiringSoon = await db.loyaltyPointsLog.aggregate({
    where: {
      userId,
      points: { gt: 0 },
      expiresAt: { gt: now, lte: thirtyDaysFromNow },
    },
    _sum: { points: true },
    _min: { expiresAt: true },
  });

  return {
    tier,
    active_points: activePoints,
    total_points: totalPoints,
    next_tier: nextTierInfo.next_tier,
    points_to_next_tier: nextTierInfo.points_to_next_tier,
    points_expiring_soon: expiringSoon._sum.points
      ? {
          points: expiringSoon._sum.points,
          expires_at: expiringSoon._min.expiresAt.toISOString(),
        }
      : null,
  };
}

export async function getLoyaltyDashboard(userId) {
  const summary = await getLoyaltyPointsSummary(userId);

  const recentHistory = await db.loyaltyPointsLog.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });

  return {
    ...summary,
    history: recentHistory.map(formatPointsLog),
  };
}

export async function getLoyaltyPointsPage(userId, { page = 1, limit = 20 }) {
  const summary = await getLoyaltyPointsSummary(userId);
  const where = { userId };

  const [items, total] = await Promise.all([
    db.loyaltyPointsLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.loyaltyPointsLog.count({ where }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    data: {
      ...summary,
      history: items.map(formatPointsLog),
    },
    meta: { page, limit, total, totalPages },
  };
}

export async function getPointsHistory(userId, { page = 1, limit = 20 }) {
  const where = { userId };

  const [items, total] = await Promise.all([
    db.loyaltyPointsLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.loyaltyPointsLog.count({ where }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    data: items.map(formatPointsLog),
    meta: { page, limit, total, totalPages },
  };
}

export async function redeemPoints(userId, bookingId, { points }) {
  if (points <= 0) {
    throw new AppError('Số điểm phải lớn hơn 0', 400, 'INVALID_POINTS');
  }

  const booking = await db.booking.findUnique({
    where: { id: bookingId },
  });

  if (!booking) {
    throw new AppError('Booking không tồn tại', 404, 'BOOKING_NOT_FOUND');
  }

  if (booking.customerId !== userId) {
    throw new AppError('Bạn không có quyền thao tác booking này', 403, 'FORBIDDEN');
  }

  if (booking.status !== 'PENDING') {
    throw new AppError(
      'Chỉ có thể sử dụng điểm cho booking đang chờ thanh toán',
      400,
      'INVALID_BOOKING_STATUS',
    );
  }

  const tierRecord = await db.customerTierRecord.findUnique({
    where: { userId },
  });

  const activePoints = tierRecord?.activePoints ?? 0;
  if (activePoints < points) {
    throw new AppError(
      `Bạn chỉ có ${activePoints} điểm khả dụng`,
      400,
      'INSUFFICIENT_POINTS',
    );
  }

  const discount = points * POINTS_TO_VND;
  const maxDiscount = booking.finalAmount;
  const actualDiscount = Math.min(discount, maxDiscount);
  const actualPoints = Math.ceil(actualDiscount / POINTS_TO_VND);

  const result = await db.$transaction(async (tx) => {
    await tx.loyaltyPointsLog.create({
      data: {
        userId,
        points: -actualPoints,
        source: 'REDEEM',
        bookingId,
        note: `Sử dụng điểm - Booking #${bookingId.substring(0, 8)}`,
      },
    });

    await tx.customerTierRecord.update({
      where: { userId },
      data: {
        activePoints: { decrement: actualPoints },
      },
    });

    const updated = await tx.booking.update({
      where: { id: bookingId },
      data: {
        pointsUsed: actualPoints,
        discountAmount: { increment: actualDiscount },
        finalAmount: { decrement: actualDiscount },
      },
    });

    return updated;
  });

  return {
    points_used: actualPoints,
    discount_amount: actualPoints * POINTS_TO_VND,
    new_final_amount: result.finalAmount,
  };
}

export function calculateBadges({
  reputationScore,
  totalCompleted,
  tier,
  bookingsLast90Days,
}) {
  const badges = [];
  if (reputationScore >= 80 && totalCompleted >= 10) badges.push('trusted');
  if (bookingsLast90Days >= 20) badges.push('frequent');
  if (tier === 'PLATINUM') badges.push('vip');
  return badges;
}

function mapBadgeKeysToObjects(keys) {
  return keys.map((k) => BADGE_METADATA[k]).filter(Boolean);
}

async function countBookingsLast90Days(userId) {
  const since = new Date();
  since.setDate(since.getDate() - 90);
  return db.booking.count({
    where: { customerId: userId, createdAt: { gte: since } },
  });
}

export async function getReputation(userId) {
  const [record, bookingsLast90Days] = await Promise.all([
    db.customerTierRecord.findUnique({ where: { userId } }),
    countBookingsLast90Days(userId),
  ]);

  if (!record) {
    const keys = calculateBadges({
      reputationScore: 100,
      totalCompleted: 0,
      tier: 'BRONZE',
      bookingsLast90Days,
    });
    return {
      reputation_score: 100,
      on_time_rate: 100,
      cancellation_rate: 0,
      total_completed: 0,
      total_reviews: 0,
      badges: mapBadgeKeysToObjects(keys),
    };
  }

  const keys = calculateBadges({
    reputationScore: record.reputationScore,
    totalCompleted: record.totalCompleted,
    tier: record.tier,
    bookingsLast90Days,
  });

  return {
    reputation_score: record.reputationScore,
    on_time_rate: Number(record.onTimeRate),
    cancellation_rate: Number(record.cancellationRate),
    total_completed: record.totalCompleted,
    total_reviews: record.totalReviews,
    badges: mapBadgeKeysToObjects(keys),
  };
}

function getNextTier(totalPoints) {
  for (const { tier, min } of TIER_THRESHOLDS) {
    if (totalPoints >= min) {
      const idx = TIER_THRESHOLDS.findIndex((t) => t.tier === tier);
      if (idx === 0) {
        return { next_tier: null, points_to_next_tier: 0 };
      }
      const next = TIER_THRESHOLDS[idx - 1];
      return {
        next_tier: next.tier,
        points_to_next_tier: next.min - totalPoints,
      };
    }
  }
  return { next_tier: 'SILVER', points_to_next_tier: 1000 - totalPoints };
}

function formatPointsLog(log) {
  const note = log.note ?? '';
  return {
    id: log.id,
    points: log.points,
    source: log.source,
    description: note,
    note,
    created_at: log.createdAt.toISOString(),
    expires_at: log.expiresAt?.toISOString() ?? null,
  };
}
