import { db } from '../../lib/db.js';
import { AppError } from '../../lib/error.js';
import { notify } from '../notification/notification.service.js';
import { invalidateBranchCaches } from '../branch/branch.service.js';

const REVIEW_POINTS = 5;
const POINTS_EXPIRY_MONTHS = 12;

export async function createReview(customerId, { booking_id, rating, comment, images }) {
  const booking = await db.booking.findUnique({
    where: { id: booking_id },
    include: {
      branch: {
        select: { id: true, name: true, ownerId: true },
      },
      customer: { select: { fullName: true } },
    },
  });

  if (!booking) {
    throw new AppError('Booking không tồn tại', 404, 'BOOKING_NOT_FOUND');
  }

  if (booking.customerId !== customerId) {
    throw new AppError('Bạn không có quyền đánh giá booking này', 403, 'FORBIDDEN');
  }

  if (booking.status !== 'COMPLETED') {
    const now = new Date();
    const date = booking.date ?? booking.completedAt ?? booking.createdAt;
    const bookingEnd = new Date(date);
    bookingEnd.setUTCHours(
      booking.endTime.getUTCHours(),
      booking.endTime.getUTCMinutes(),
      0,
      0,
    );

    if (booking.status !== 'CONFIRMED' || bookingEnd > now) {
      throw new AppError(
        'Chỉ có thể đánh giá sau khi booking hoàn thành thời gian chơi',
        400,
        'NOT_COMPLETED',
      );
    }
  }

  const existingReview = await db.review.findUnique({
    where: { bookingId: booking_id },
  });
  if (existingReview) {
    throw new AppError(
      'Bạn đã đánh giá booking này rồi',
      400,
      'ALREADY_REVIEWED',
    );
  }

  const branchId = booking.branchId;
  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + POINTS_EXPIRY_MONTHS);

  const review = await db.$transaction(async (tx) => {
    const created = await tx.review.create({
      data: {
        bookingId: booking_id,
        customerId,
        branchId,
        rating,
        comment: comment ?? null,
        images: images ?? [],
      },
    });

    await recalculateBranchRating(tx, branchId);

    await tx.loyaltyPointsLog.create({
      data: {
        userId: customerId,
        points: REVIEW_POINTS,
        source: 'REVIEW',
        bookingId: booking_id,
        note: `Đánh giá cơ sở - ${booking.branch.name}`,
        expiresAt,
      },
    });

    await tx.customerTierRecord.upsert({
      where: { userId: customerId },
      create: {
        userId: customerId,
        activePoints: REVIEW_POINTS,
        totalPoints: REVIEW_POINTS,
      },
      update: {
        activePoints: { increment: REVIEW_POINTS },
        totalPoints: { increment: REVIEW_POINTS },
        totalReviews: { increment: 1 },
      },
    });

    return created;
  });

  const name = booking.customer?.fullName?.trim();
  const reviewMessage = name
    ? `Khách hàng ${name} đã đánh giá ${rating}★`
    : `Khách hàng đã đánh giá ${rating}★`;

  notify({
    userId: booking.branch.ownerId,
    type: 'REVIEW_NEW',
    title: 'Đánh giá mới',
    message: reviewMessage,
    data: { review_id: review.id, branch_id: branchId, rating },
  }).catch(() => {});

  invalidateBranchCaches(branchId).catch(() => {});

  return {
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    points_earned: REVIEW_POINTS,
    created_at: review.createdAt.toISOString(),
  };
}

async function recalculateBranchRating(tx, branchId) {
  const result = await tx.review.aggregate({
    where: { branchId, isHidden: false },
    _avg: { rating: true },
    _count: { rating: true },
  });

  await tx.branch.update({
    where: { id: branchId },
    data: {
      avgRating: result._avg.rating ?? 0,
      totalReviews: result._count.rating,
    },
  });
}

export async function listBranchReviews(branchId, { page = 1, limit = 20, sort = '-created_at' }) {
  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) {
    throw new AppError('Chi nhánh không tồn tại', 404, 'BRANCH_NOT_FOUND');
  }

  const orderBy = buildSort(sort);
  /** @type {import('@prisma/client').Prisma.ReviewOrderByWithRelationInput} */
  const typedOrderBy = orderBy;
  /** @type {import('@prisma/client').Prisma.ReviewWhereInput} */
  const where = { branchId, isHidden: false };

  const [items, total] = /** @type {[Array<import('@prisma/client').Review & {
    customer: { fullName: string; avatarUrl: string | null };
  }>, number]} */ (await Promise.all([
    db.review.findMany({
      where,
      include: {
        customer: {
          select: { fullName: true, avatarUrl: true },
        },
      },
      orderBy: typedOrderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.review.count({ where }),
  ]));

  const data = items.map((r) => ({
    id: r.id,
    customer_name: r.customer.fullName,
    customer_avatar: r.customer.avatarUrl,
    rating: r.rating,
    comment: r.comment,
    images: r.images,
    created_at: r.createdAt.toISOString(),
  }));

  return {
    data,
    meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

export async function listMyReviews(customerId, { page = 1, limit = 20 }) {
  const where = { customerId };

  const [items, total] = await Promise.all([
    db.review.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.review.count({ where }),
  ]);

  const data = items.map((r) => ({
    id: r.id,
    branch_id: r.branchId,
    branch_name: r.branch.name,
    rating: r.rating,
    comment: r.comment,
    images: r.images,
    is_hidden: r.isHidden,
    created_at: r.createdAt.toISOString(),
  }));

  return {
    data,
    meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

/** @param {string} sort @returns {import('@prisma/client').Prisma.ReviewOrderByWithRelationInput} */
function buildSort(sort) {
  switch (sort) {
    case 'rating':
      return { rating: 'asc' };
    case '-rating':
      return { rating: 'desc' };
    case '-created_at':
    default:
      return { createdAt: 'desc' };
  }
}
