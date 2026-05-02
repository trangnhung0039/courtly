import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';
import { redis } from '../../lib/redis.js';
import { getIO } from '../../lib/socket.js';
import { emitScheduleUpdate } from '../booking/booking.service.js';
import { creditOwnerBookingEarning } from '../payment/payment.service.js';

function emitSocket(event, room, payload) {
  try {
    const io = getIO();
    io.to(room).emit(event, payload);
  } catch {
    // ignore
  }
}

function extractTime(dateObj) {
  if (!dateObj) return null;
  return dateObj.toISOString().slice(11, 16);
}

/** @typedef {'points_desc' | 'points_asc' | 'reputation_desc'} CustomerSortKey */
/** @typedef {'bookings_desc' | 'rating_desc' | 'fill_rate_desc'} OwnerSortKey */

// ─── Customer Rankings ─────────────────────────────────

/** @type {Record<CustomerSortKey, import('@prisma/client').Prisma.CustomerTierRecordOrderByWithRelationInput>} */
const CUSTOMER_SORT_MAP = {
  points_desc: { activePoints: 'desc' },
  points_asc: { activePoints: 'asc' },
  reputation_desc: { reputationScore: 'desc' },
};

/**
 * @param {{
 *   tier?: import('@prisma/client').CustomerTier;
 *   search?: string;
 *   sort?: CustomerSortKey;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function getCustomerRankings({
  tier,
  search,
  sort = 'points_desc',
  page = 1,
  limit = 20,
}) {
  /** @type {import('@prisma/client').Prisma.CustomerTierRecordWhereInput} */
  const where = {};
  if (tier) where.tier = tier;
  if (search) {
    where.user = {
      is: {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      },
    };
  }

  const orderBy = CUSTOMER_SORT_MAP[sort] ?? { activePoints: 'desc' };

  const [items, total, tierCounts] = /** @type {[
    Array<import('@prisma/client').CustomerTierRecord & {
      user: {
        id: string;
        fullName: string;
        email: string;
        phone: string | null;
        avatarUrl: string | null;
        status: import('@prisma/client').UserStatus;
      };
    }>,
    number,
    Array<{ tier: import('@prisma/client').CustomerTier; _count: number }>
  ]} */ (await Promise.all([
    db.customerTierRecord.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatarUrl: true,
            status: true,
          },
        },
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.customerTierRecord.count({ where }),
    db.customerTierRecord.groupBy({
      by: ['tier'],
      _count: true,
    }),
  ]));

  const stats = { BRONZE: 0, SILVER: 0, GOLD: 0, PLATINUM: 0 };
  for (const row of tierCounts) {
    stats[row.tier] = row._count;
  }

  const data = items.map((r) => ({
    user_id: r.userId,
    full_name: r.user.fullName,
    email: r.user.email,
    phone: r.user.phone,
    avatar_url: r.user.avatarUrl,
    status: r.user.status,
    tier: r.tier,
    total_points: r.totalPoints,
    active_points: r.activePoints,
    reputation_score: r.reputationScore,
    total_completed: r.totalCompleted,
    total_reviews: r.totalReviews,
  }));

  return {
    data,
    meta: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
      stats,
    },
  };
}

// ─── Adjust Customer Points ────────────────────────────

export async function adjustCustomerPoints(userId, adminId, { points, note }) {
  const tierRecord = await db.customerTierRecord.findUnique({
    where: { userId },
  });
  if (!tierRecord) {
    throw new AppError(
      'Không tìm thấy hồ sơ tier của khách hàng',
      404,
      'TIER_RECORD_NOT_FOUND',
    );
  }

  const newActivePoints = tierRecord.activePoints + points;
  if (newActivePoints < 0) {
    throw new AppError(
      'Điểm tích cực không thể âm sau điều chỉnh',
      400,
      'INSUFFICIENT_POINTS',
    );
  }

  const result = await db.$transaction(async (tx) => {
    await tx.loyaltyPointsLog.create({
      data: {
        userId,
        points,
        source: 'ADMIN_ADJUST',
        note: `[Admin: ${adminId}] ${note}`,
      },
    });

    /** @type {import('@prisma/client').Prisma.CustomerTierRecordUpdateInput} */
    const updateData = { activePoints: { increment: points } };
    if (points > 0) {
      updateData.totalPoints = { increment: points };
    }

    return tx.customerTierRecord.update({
      where: { userId },
      data: updateData,
    });
  });

  return {
    user_id: result.userId,
    active_points: result.activePoints,
    total_points: result.totalPoints,
    adjusted_by: points,
  };
}

// ─── Owner Rankings ────────────────────────────────────

/** @type {Record<OwnerSortKey, import('@prisma/client').Prisma.OwnerTierRecordOrderByWithRelationInput>} */
const OWNER_SORT_MAP = {
  bookings_desc: { monthlyBookings: 'desc' },
  rating_desc: { avgRating: 'desc' },
  fill_rate_desc: { fillRate: 'desc' },
};

/**
 * @param {{
 *   tier?: import('@prisma/client').OwnerTier;
 *   search?: string;
 *   sort?: OwnerSortKey;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function getOwnerRankings({
  tier,
  search,
  sort = 'bookings_desc',
  page = 1,
  limit = 20,
}) {
  /** @type {import('@prisma/client').Prisma.OwnerTierRecordWhereInput} */
  const where = {};
  if (tier) where.tier = tier;
  if (search) {
    where.user = {
      is: {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      },
    };
  }

  const orderBy = OWNER_SORT_MAP[sort] ?? { monthlyBookings: 'desc' };

  const [items, total, tierCounts] = /** @type {[
    Array<import('@prisma/client').OwnerTierRecord & {
      user: {
        id: string;
        fullName: string;
        email: string;
        phone: string | null;
        avatarUrl: string | null;
        status: import('@prisma/client').UserStatus;
      };
    }>,
    number,
    Array<{ tier: import('@prisma/client').OwnerTier; _count: number }>
  ]} */ (await Promise.all([
    db.ownerTierRecord.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatarUrl: true,
            status: true,
          },
        },
      },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.ownerTierRecord.count({ where }),
    db.ownerTierRecord.groupBy({
      by: ['tier'],
      _count: true,
    }),
  ]));

  const stats = { STARTER: 0, PARTNER: 0, PREMIUM: 0, ELITE: 0 };
  for (const row of tierCounts) {
    stats[row.tier] = row._count;
  }

  const data = items.map((r) => ({
    user_id: r.userId,
    full_name: r.user.fullName,
    email: r.user.email,
    phone: r.user.phone,
    avatar_url: r.user.avatarUrl,
    status: r.user.status,
    tier: r.tier,
    monthly_bookings: r.monthlyBookings,
    avg_rating: Number(r.avgRating),
    fill_rate: Number(r.fillRate),
    cancellation_rate: Number(r.cancellationRate),
    fee_percent: Number(r.feePercent),
    subscription_plan: r.subscriptionPlan,
  }));

  return {
    data,
    meta: {
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
      stats,
    },
  };
}

// ─── Reports ───────────────────────────────────────────

/**
 * @param {{
 *   status?: import('@prisma/client').ReportStatus;
 *   branch_id?: string;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function listReports({
  status,
  branch_id,
  page = 1,
  limit = 20,
}) {
  /** @type {import('@prisma/client').Prisma.ReportWhereInput} */
  const where = {};
  if (status) where.status = status;
  if (branch_id) where.branchId = branch_id;

  const [items, total] = await Promise.all([
    db.report.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        customer: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
        resolver: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.report.count({ where }),
  ]);

  const data = items.map((r) => ({
    id: r.id,
    reason: r.reason,
    description: r.description,
    status: r.status,
    created_at: r.createdAt.toISOString(),
    branch: { id: r.branch.id, name: r.branch.name },
    customer: {
      id: r.customer.id,
      full_name: r.customer.fullName,
      avatar_url: r.customer.avatarUrl,
    },
    resolved_by: r.resolver
      ? { id: r.resolver.id, full_name: r.resolver.fullName }
      : null,
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

/** @param {string} reportId @param {string} adminId @param {{ action: 'resolve' | 'dismiss' }} input */
export async function handleReport(reportId, adminId, { action }) {
  /** @type {Record<'resolve' | 'dismiss', import('@prisma/client').ReportStatus>} */
  const STATUS_MAP = { resolve: 'RESOLVED', dismiss: 'DISMISSED' };

  const { count } = await db.report.updateMany({
    where: { id: reportId, status: 'PENDING' },
    data: {
      status: STATUS_MAP[action],
      resolvedBy: adminId,
    },
  });

  if (count === 0) {
    const existing = await db.report.findUnique({
      where: { id: reportId },
    });
    if (!existing) {
      throw new AppError(
        'Báo cáo không tồn tại',
        404,
        'REPORT_NOT_FOUND',
      );
    }
    throw new AppError(
      'Báo cáo này đã được xử lý',
      409,
      'ALREADY_HANDLED',
    );
  }

  const report = await db.report.findUnique({
    where: { id: reportId },
  });
  if (!report) {
    throw new AppError(
      'Báo cáo không tồn tại',
      404,
      'REPORT_NOT_FOUND',
    );
  }

  return {
    id: report.id,
    status: report.status,
    resolved_by: adminId,
  };
}

// ─── Court Lock/Unlock ─────────────────────────────────

/** @param {string} courtId @param {{ action: 'lock' | 'unlock'; reason?: string | null }} input */
export async function toggleCourtLock(courtId, { action, reason }) {
  const court = await db.court.findUnique({ where: { id: courtId } });
  if (!court) {
    throw new AppError('Sân không tồn tại', 404, 'COURT_NOT_FOUND');
  }

  if (action === 'lock' && court.status === 'LOCKED') {
    throw new AppError('Sân đã bị khóa', 409, 'ALREADY_LOCKED');
  }
  if (action === 'unlock' && court.status === 'ACTIVE') {
    throw new AppError('Sân đang hoạt động', 409, 'ALREADY_ACTIVE');
  }

  const updated = await db.court.update({
    where: { id: courtId },
    data: {
      status: action === 'lock' ? 'LOCKED' : 'ACTIVE',
      lockReason: action === 'lock' ? reason : null,
    },
  });

  return {
    id: updated.id,
    name: updated.name,
    status: updated.status,
    lock_reason: updated.lockReason,
  };
}

// ─── Review Hide/Unhide ────────────────────────────────

/** @param {string} reviewId @param {string} adminId @param {{ action: 'hide' | 'unhide' }} input */
export async function toggleReviewHidden(reviewId, adminId, { action }) {
  const review = await db.review.findUnique({ where: { id: reviewId } });
  if (!review) {
    throw new AppError(
      'Đánh giá không tồn tại',
      404,
      'REVIEW_NOT_FOUND',
    );
  }

  if (action === 'hide' && review.isHidden) {
    throw new AppError('Đánh giá đã bị ẩn', 409, 'ALREADY_HIDDEN');
  }
  if (action === 'unhide' && !review.isHidden) {
    throw new AppError('Đánh giá đang hiển thị', 409, 'ALREADY_VISIBLE');
  }

  const isHidden = action === 'hide';

  const updated = await db.$transaction(async (tx) => {
    const result = await tx.review.update({
      where: { id: reviewId },
      data: {
        isHidden,
        hiddenBy: isHidden ? adminId : null,
      },
    });

    await recalculateBranchRating(tx, result.branchId);

    return result;
  });

  return {
    id: updated.id,
    is_hidden: updated.isHidden,
    branch_id: updated.branchId,
  };
}

/** @param {import('@prisma/client').Prisma.TransactionClient} tx @param {string} branchId */
async function recalculateBranchRating(tx, branchId) {
  const aggregate = await tx.review.aggregate({
    where: { branchId, isHidden: false },
    _avg: { rating: true },
    _count: true,
  });

  await tx.branch.update({
    where: { id: branchId },
    data: {
      avgRating: aggregate._avg.rating ?? 0,
      totalReviews: aggregate._count,
    },
  });
}

// ─── Income Stats ──────────────────────────────────────

/**
 * @param {{
 *   from?: Date | string;
 *   to?: Date | string;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function getIncomeStats({
  from,
  to,
  page = 1,
  limit = 10,
}) {
  /** @type {import('@prisma/client').Prisma.BookingWhereInput} */
  const bookingWhere = { status: 'COMPLETED' };
  if (from || to) {
    bookingWhere.completedAt = {};
    if (from) bookingWhere.completedAt.gte = from;
    if (to) bookingWhere.completedAt.lte = to;
  }

  const [totals, topOwners, recentTransactions] = await Promise.all([
    db.booking.aggregate({
      where: bookingWhere,
      _sum: { serviceFee: true, finalAmount: true },
      _count: true,
    }),

    db.booking.groupBy({
      by: ['branchId'],
      where: /** @type {any} */ (bookingWhere),
      _sum: { serviceFee: true },
      _count: true,
      orderBy: { _sum: { serviceFee: 'desc' } },
      take: 10,
    }),

    db.booking.findMany({
      where: bookingWhere,
      select: {
        id: true,
        serviceFee: true,
        finalAmount: true,
        completedAt: true,
        branch: { select: { id: true, name: true } },
        customer: {
          select: { id: true, fullName: true },
        },
      },
      orderBy: { completedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  const branchIds = topOwners.map((o) => o.branchId);
  const branches = branchIds.length > 0
    ? await db.branch.findMany({
        where: { id: { in: branchIds } },
        select: {
          id: true,
          name: true,
          owner: { select: { id: true, fullName: true } },
        },
      })
    : [];

  const branchMap = new Map(branches.map((b) => [b.id, b]));

  return {
    data: {
      total_service_fees: totals._sum.serviceFee ?? 0,
      total_revenue: totals._sum.finalAmount ?? 0,
      transaction_count: totals._count,
      top_owners: topOwners.map((o) => {
        const branch = branchMap.get(o.branchId);
        return {
          branch_id: o.branchId,
          branch_name: branch?.name ?? null,
          owner_id: branch?.owner?.id ?? null,
          owner_name: branch?.owner?.fullName ?? null,
          total_fees: o._sum.serviceFee ?? 0,
          booking_count: o._count,
        };
      }),
      recent_transactions: recentTransactions.map((b) => ({
        booking_id: b.id,
        service_fee: b.serviceFee,
        final_amount: b.finalAmount,
        completed_at: b.completedAt?.toISOString() ?? null,
        branch: { id: b.branch.id, name: b.branch.name },
        customer: {
          id: b.customer.id,
          full_name: b.customer.fullName,
        },
      })),
    },
  };
}

// ─── Admin list: Courts / Reviews (hỗ trợ UI quản trị) ─

/**
 * @param {{
 *   status?: import('@prisma/client').CourtStatus;
 *   search?: string;
 *   branch_id?: string;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function listCourtsAdmin({
  status,
  search,
  branch_id,
  page = 1,
  limit = 20,
}) {
  /** @type {import('@prisma/client').Prisma.CourtWhereInput} */
  const where = {};
  if (status) where.status = status;
  if (branch_id) where.branchId = branch_id;
  if (search?.trim()) {
    where.name = { contains: search.trim(), mode: 'insensitive' };
  }

  const [items, total] = /** @type {[
    Array<import('@prisma/client').Court & {
      branch: {
        id: string;
        name: string;
        owner: { id: string; fullName: string };
      };
    }>,
    number
  ]} */ (await Promise.all([
    db.court.findMany({
      where,
      include: {
        branch: {
          select: {
            id: true,
            name: true,
            owner: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.court.count({ where }),
  ]));

  const data = items.map((c) => ({
    id: c.id,
    name: c.name,
    court_type: c.courtType,
    surface_type: c.surfaceType,
    status: c.status,
    lock_reason: c.lockReason,
    branch: {
      id: c.branch.id,
      name: c.branch.name,
      owner: { id: c.branch.owner.id, full_name: c.branch.owner.fullName },
    },
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

/**
 * @param {{
 *   visibility?: 'all' | 'hidden' | 'visible';
 *   branch_id?: string;
 *   search?: string;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function listReviewsAdmin({
  visibility = 'all',
  branch_id,
  search,
  page = 1,
  limit = 20,
}) {
  /** @type {import('@prisma/client').Prisma.ReviewWhereInput} */
  const where = {};
  if (branch_id) where.branchId = branch_id;
  if (visibility === 'hidden') where.isHidden = true;
  if (visibility === 'visible') where.isHidden = false;
  if (search?.trim()) {
    where.comment = { contains: search.trim(), mode: 'insensitive' };
  }

  const [items, total] = /** @type {[
    Array<import('@prisma/client').Review & {
      branch: { id: string; name: string };
      customer: { id: string; fullName: string; email: string };
    }>,
    number
  ]} */ (await Promise.all([
    db.review.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        customer: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.review.count({ where }),
  ]));

  const data = items.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    is_hidden: r.isHidden,
    created_at: r.createdAt.toISOString(),
    branch: { id: r.branch.id, name: r.branch.name },
    customer: {
      id: r.customer.id,
      full_name: r.customer.fullName,
      email: r.customer.email,
    },
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

/**
 * @param {{
 *   status?: import('@prisma/client').PaymentStatus;
 *   search?: string;
 *   page?: number;
 *   limit?: number;
 * }} query
 */
export async function listPaymentsAdmin({
  status,
  search,
  page = 1,
  limit = 20,
}) {
  /** @type {import('@prisma/client').Prisma.PaymentWhereInput} */
  const where = {
    bookingId: { not: null },
  };
  if (status) where.status = status;
  if (search?.trim()) {
    where.OR = [
      { transactionCode: { contains: search.trim(), mode: 'insensitive' } },
      { checkoutInvoiceNumber: { contains: search.trim(), mode: 'insensitive' } },
      { booking: { customer: { fullName: { contains: search.trim(), mode: 'insensitive' } } } },
      { booking: { customer: { email: { contains: search.trim(), mode: 'insensitive' } } } },
    ];
  }

  const [items, total] = /** @type {[
    Array<import('@prisma/client').Payment & {
      booking: import('@prisma/client').Booking & {
        customer: { id: string; fullName: string; email: string };
        branch: { id: string; name: string };
        court: { id: string; name: string };
      };
    }>,
    number
  ]} */ (await Promise.all([
    db.payment.findMany({
      where,
      include: {
        booking: {
          include: {
            customer: { select: { id: true, fullName: true, email: true } },
            branch: { select: { id: true, name: true } },
            court: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.payment.count({ where }),
  ]));

  const data = items.map((p) => ({
    id: p.id,
    booking_id: p.bookingId,
    amount: p.amount,
    method: p.method,
    status: p.status,
    transaction_code: p.transactionCode,
    invoice_number: p.checkoutInvoiceNumber,
    paid_at: p.paidAt?.toISOString() ?? null,
    created_at: p.createdAt.toISOString(),
    customer: p.booking.customer,
    branch: p.booking.branch,
    court: p.booking.court,
    booking_date: p.booking.date?.toISOString().slice(0, 10) ?? null,
    booking_start: extractTime(p.booking.startTime),
  }));

  return {
    data,
    meta: { total, page, limit, total_pages: Math.ceil(total / limit) },
  };
}

/**
 * @param {string} paymentId
 */
export async function approvePaymentAdmin(paymentId) {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          customer: { select: { id: true, fullName: true, email: true } },
          branch: { select: { id: true, ownerId: true, name: true } },
          court: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!payment || !payment.booking) {
    throw new AppError('Không tìm thấy giao dịch thanh toán', 404, 'NOT_FOUND');
  }

  if (payment.status === 'COMPLETED') {
    throw new AppError('Giao dịch đã được thanh toán rồi', 400, 'ALREADY_PAID');
  }

  const { booking } = payment;

  await db.$transaction(async (tx) => {
    // 1. Update Payment status
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'COMPLETED',
        paidAt: new Date(),
        transactionCode: `ADMIN_MANUAL_${Date.now()}`,
      },
    });

    // 2. Update Booking status
    await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: 'CONFIRMED',
      },
    });

    // 3. Notifications
    await tx.notification.create({
      data: {
        userId: booking.customerId,
        type: 'payment_confirmed',
        title: 'Thanh toán được xác nhận (bởi Admin)',
        message: `Đặt sân ${booking.court.name} tại ${booking.branch.name} đã được Admin xác nhận thanh toán thủ công.`,
        data: {
          booking_id: booking.id,
          court_name: booking.court.name,
          branch_name: booking.branch.name,
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: booking.branch.ownerId,
        type: 'booking_new',
        title: 'Booking mới (Admin duyệt)',
        message: `Admin đã duyệt thanh toán thủ công cho ${booking.customer.fullName} tại sân ${booking.court.name}.`,
        data: {
          booking_id: booking.id,
          branch_id: booking.branchId,
          customer_name: booking.customer.fullName,
          court_name: booking.court.name,
        },
      },
    });

    // 4. Credit Owner if booking is COMPLETED (rare for manual approve but good for consistency)
    if (booking.status === 'COMPLETED') {
      await creditOwnerBookingEarning(tx, booking);
    }
  });

  // 5. Invalidate cache & Socket.io
  const startStr = extractTime(booking.startTime);
  const d = booking.date?.toISOString().slice(0, 10);

  if (d) {
    if (startStr) {
      await redis.del(`booking_lock:${booking.courtId}:${d}:${startStr}`).catch(() => {});
    }
    await redis.del(`schedule:${booking.courtId}:${d}`).catch(() => {});
    emitScheduleUpdate(booking.courtId, d);
  }

  emitSocket('payment:confirmed', `user:${booking.customerId}`, {
    booking_id: booking.id,
    payment_id: payment.id,
    status: 'COMPLETED',
  });

  emitSocket('booking:new', `owner:${booking.branch.ownerId}`, {
    booking_id: booking.id,
    court_name: booking.court.name,
    customer_name: booking.customer.fullName,
  });

  return { success: true, message: 'Duyệt thanh toán thành công' };
}

/**
 * @param {string} paymentId
 */
export async function cancelPaymentAdmin(paymentId) {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          customer: { select: { id: true, fullName: true, email: true } },
          branch: { select: { id: true, ownerId: true, name: true } },
          court: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!payment || !payment.booking) {
    throw new AppError('Không tìm thấy giao dịch thanh toán', 404, 'NOT_FOUND');
  }

  const { booking } = payment;

  await db.$transaction(async (tx) => {
    // 1. Update Payment status to FAILED (mapped to "Huỷ")
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: 'FAILED',
        paidAt: null, // clear paid date if any
      },
    });

    // 2. Update Booking status to CANCELLED
    await tx.booking.update({
      where: { id: booking.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
      },
    });

    // 3. Clear sessions if LONG_TERM
    if (booking.bookingType === 'LONG_TERM') {
      await tx.bookingSession.updateMany({
        where: { bookingId: booking.id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED' },
      });
    }

    // 4. Notifications
    await tx.notification.create({
      data: {
        userId: booking.customerId,
        type: 'booking_cancelled',
        title: 'Booking đã bị huỷ bởi Admin',
        message: `Đặt sân ${booking.court.name} tại ${booking.branch.name} đã bị Admin huỷ bỏ.`,
        data: {
          booking_id: booking.id,
          court_name: booking.court.name,
          branch_name: booking.branch.name,
        },
      },
    });

    await tx.notification.create({
      data: {
        userId: booking.branch.ownerId,
        type: 'booking_cancelled',
        title: 'Booking đã bị huỷ (Admin)',
        message: `Admin đã huỷ booking #${booking.id.slice(0, 8)} của khách ${booking.customer.fullName}.`,
        data: {
          booking_id: booking.id,
          branch_id: booking.branchId,
          customer_name: booking.customer.fullName,
        },
      },
    });
  });

  // 5. Release slots & Invalidate cache
  const startStr = extractTime(booking.startTime);
  const datesToRelease = [];

  if (booking.bookingType === 'LONG_TERM') {
    const sessions = await db.bookingSession.findMany({
      where: { bookingId: booking.id },
      select: { date: true },
    });
    for (const s of sessions) {
      datesToRelease.push(s.date.toISOString().slice(0, 10));
    }
  } else if (booking.date) {
    datesToRelease.push(booking.date.toISOString().slice(0, 10));
  }

  for (const d of datesToRelease) {
    if (startStr) {
      await redis.del(`booking_lock:${booking.courtId}:${d}:${startStr}`).catch(() => {});
    }
    await redis.del(`schedule:${booking.courtId}:${d}`).catch(() => {});
    emitScheduleUpdate(booking.courtId, d);
  }

  emitSocket('booking:cancelled', `user:${booking.customerId}`, {
    booking_id: booking.id,
    payment_id: payment.id,
    status: 'CANCELLED',
  });

  emitSocket('booking:cancelled', `owner:${booking.branch.ownerId}`, {
    booking_id: booking.id,
  });

  return { success: true, message: 'Đã huỷ giao dịch và giải phóng sân' };
}


