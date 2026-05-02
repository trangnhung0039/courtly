import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { notify } from '../../modules/notification/notification.service.js';
import { env } from '../../config/env.js';

/** @typedef {import('@prisma/client').OwnerTier} OwnerTier */

/** @type {{ tier: OwnerTier; minBookings: number; minRating: number }[]} */
const OWNER_TIER_THRESHOLDS = [
  { tier: 'ELITE', minBookings: 600, minRating: 4.6 },
  { tier: 'PREMIUM', minBookings: 300, minRating: 4.3 },
  { tier: 'PARTNER', minBookings: 100, minRating: 4.0 },
  { tier: 'STARTER', minBookings: 0, minRating: 0 },
];

/** @param {number} monthlyBookings @param {number} avgRating @returns {OwnerTier} */
function tierFromMetrics(monthlyBookings, avgRating) {
  for (const t of OWNER_TIER_THRESHOLDS) {
    if (
      monthlyBookings >= t.minBookings &&
      avgRating >= t.minRating
    ) {
      return t.tier;
    }
  }
  return 'STARTER';
}

export function startOwnerTierWorker() {
  return new Worker(
    'tier',
    async (job) => {
      if (job.name !== 'owner-recalculate') return;

      const records = await db.ownerTierRecord.findMany({
        select: {
          userId: true,
          tier: true,
          monthlyBookings: true,
          avgRating: true,
          isGraceMonth: true,
        },
      });

      let changed = 0;

      for (const record of records) {
        const rating = Number(record.avgRating);
        const newTier = tierFromMetrics(
          record.monthlyBookings,
          rating,
        );

        if (newTier === record.tier) {
          if (record.isGraceMonth) {
            await db.ownerTierRecord.update({
              where: { userId: record.userId },
              data: { isGraceMonth: false },
            });
          }
          continue;
        }

        const isDowngrade =
          OWNER_TIER_THRESHOLDS.findIndex(
            (t) => t.tier === newTier,
          ) >
          OWNER_TIER_THRESHOLDS.findIndex(
            (t) => t.tier === record.tier,
          );

        if (isDowngrade && !record.isGraceMonth) {
          await db.ownerTierRecord.update({
            where: { userId: record.userId },
            data: { isGraceMonth: true },
          });

          await notify({
            userId: record.userId,
            type: 'TIER_CHANGE',
            title: 'Canh bao hang doi tac',
            message:
              `Hang cua ban co the giam tu ${record.tier} sang ${newTier} thang toi neu khong dat chi tieu.`,
          });
          continue;
        }

        await db.ownerTierRecord.update({
          where: { userId: record.userId },
          data: {
            tier: newTier,
            isGraceMonth: false,
          },
        });

        await notify({
          userId: record.userId,
          type: 'TIER_CHANGE',
          title: 'Thay doi hang doi tac',
          message:
            `Hang cua ban da thay doi tu ${record.tier} sang ${newTier}.`,
        });

        changed++;
      }

      if (changed > 0) {
        console.log(
          `Recalculated ${changed} owner tier(s)`,
        );
      }
    },
    { connection: { url: env.REDIS_URL } },
  );
}
