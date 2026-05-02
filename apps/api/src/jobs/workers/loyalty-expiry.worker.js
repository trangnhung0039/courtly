import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { notify } from '../../modules/notification/notification.service.js';
import { env } from '../../config/env.js';

export function startLoyaltyExpiryWorker() {
  return new Worker(
    'loyalty',
    async (job) => {
      if (job.name !== 'check-expiry') return;

      const now = new Date();

      const expiredLogs = await db.loyaltyPointsLog.findMany({
        where: {
          points: { gt: 0 },
          expiresAt: { lt: now },
          source: { not: 'EXPIRED' },
        },
        select: { id: true, userId: true, points: true },
      });

      for (const log of expiredLogs) {
        await db.$transaction(async (tx) => {
          await tx.loyaltyPointsLog.create({
            data: {
              userId: log.userId,
              points: -log.points,
              source: 'EXPIRED',
              note: `Hết hạn ${log.points} điểm`,
            },
          });

          await tx.customerTierRecord.update({
            where: { userId: log.userId },
            data: {
              activePoints: { decrement: log.points },
            },
          });
        });

        await notify({
          userId: log.userId,
          type: 'POINTS_EXPIRED',
          title: 'Điểm thưởng đã hết hạn',
          message: `${log.points} điểm của bạn đã hết hạn.`,
        });
      }

      if (expiredLogs.length > 0) {
        console.log(
          `Expired ${expiredLogs.length} loyalty point log(s)`,
        );
      }
    },
    { connection: { url: env.REDIS_URL } },
  );
}
