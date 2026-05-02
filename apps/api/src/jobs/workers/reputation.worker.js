import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { calculateBadges } from '../../modules/loyalty/loyalty.service.js';
import { env } from '../../config/env.js';

export const FREE_PAID_CANCELLATIONS = 3;

export function calculateReputationMetrics(bookings) {
  let completed = 0;
  let paidCancelled = 0;

  for (const booking of bookings) {
    const paymentStatus = booking.paymentStatus ?? booking.payment?.status ?? null;
    if (booking.status === 'COMPLETED' && paymentStatus === 'COMPLETED') {
      completed += 1;
    }
    if (booking.status === 'CANCELLED' && paymentStatus === 'COMPLETED') {
      paidCancelled += 1;
    }
  }

  const penaltyActivated = paidCancelled > FREE_PAID_CANCELLATIONS;
  const total = penaltyActivated ? completed + paidCancelled : completed;
  const cancellationRate =
    penaltyActivated && total > 0
      ? Number(((paidCancelled / total) * 100).toFixed(2))
      : 0;
  const onTimeRate =
    total > 0
      ? Number(((completed / total) * 100).toFixed(2))
      : 100;
  const reputationScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(100 - cancellationRate * 2),
    ),
  );

  return {
    total,
    completed,
    paidCancelled,
    cancellationRate,
    onTimeRate,
    reputationScore,
  };
}

export function startReputationWorker() {
  return new Worker(
    'booking',
    async (job) => {
      if (job.name !== 'recalculate-reputation') return;

      const { userId } = job.data;
      if (!userId) return;

      const bookings = await db.booking.findMany({
        where: { customerId: userId },
        select: {
          status: true,
          payment: { select: { status: true } },
        },
      });

      const {
        completed,
        cancellationRate,
        onTimeRate,
        reputationScore,
      } = calculateReputationMetrics(bookings);

      const record = await db.customerTierRecord.upsert({
        where: { userId },
        create: {
          userId,
          cancellationRate,
          onTimeRate,
          reputationScore,
          totalCompleted: completed,
        },
        update: {
          cancellationRate,
          onTimeRate,
          reputationScore,
          totalCompleted: completed,
        },
      });

      const since = new Date();
      since.setDate(since.getDate() - 90);
      const bookingsLast90Days = await db.booking.count({
        where: { customerId: userId, createdAt: { gte: since } },
      });

      const badges = calculateBadges({
        reputationScore: record.reputationScore,
        totalCompleted: record.totalCompleted,
        tier: record.tier,
        bookingsLast90Days,
      });

      await db.customerTierRecord.update({
        where: { userId },
        data: { badges },
      });
    },
    { connection: { url: env.REDIS_URL } },
  );
}
