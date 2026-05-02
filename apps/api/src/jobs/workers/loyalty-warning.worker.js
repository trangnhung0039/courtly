import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { notify } from '../../modules/notification/notification.service.js';
import { env } from '../../config/env.js';

export function startLoyaltyWarningWorker() {
  return new Worker(
    'loyalty',
    async (job) => {
      if (job.name !== 'expiry-warning') return;

      const now = new Date();
      const thirtyDays = new Date();
      thirtyDays.setDate(thirtyDays.getDate() + 30);

      const expiring = await db.loyaltyPointsLog.groupBy({
        by: ['userId'],
        where: {
          points: { gt: 0 },
          expiresAt: { gt: now, lte: thirtyDays },
        },
        _sum: { points: true },
      });

      for (const group of expiring) {
        const total = group._sum.points ?? 0;
        if (total <= 0) continue;

        await notify({
          userId: group.userId,
          type: 'POINTS_EXPIRING',
          title: 'Điểm thưởng sắp hết hạn',
          message:
            `${total} điểm của bạn sẽ hết hạn trong 30 ngày tới.`,
        });
      }

      if (expiring.length > 0) {
        console.log(
          `Sent expiry warning to ${expiring.length} user(s)`,
        );
      }
    },
    { connection: { url: env.REDIS_URL } },
  );
}
