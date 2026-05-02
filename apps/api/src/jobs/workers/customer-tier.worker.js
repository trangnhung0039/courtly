import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { notify } from '../../modules/notification/notification.service.js';
import { env } from '../../config/env.js';

/** @typedef {import('@prisma/client').CustomerTier} CustomerTier */

/** @type {{ tier: CustomerTier; min: number }[]} */
const TIER_THRESHOLDS = [
  { tier: 'PLATINUM', min: 5000 },
  { tier: 'GOLD', min: 2500 },
  { tier: 'SILVER', min: 1000 },
  { tier: 'BRONZE', min: 0 },
];

/** @param {number} totalPoints @returns {CustomerTier} */
function tierFromPoints(totalPoints) {
  for (const { tier, min } of TIER_THRESHOLDS) {
    if (totalPoints >= min) return tier;
  }
  return 'BRONZE';
}

export function startCustomerTierWorker() {
  return new Worker(
    'tier',
    async (job) => {
      if (job.name !== 'customer-recalculate') return;

      const records = await db.customerTierRecord.findMany({
        select: {
          userId: true,
          tier: true,
          totalPoints: true,
        },
      });

      let changed = 0;

      for (const record of records) {
        const newTier = tierFromPoints(record.totalPoints);
        if (newTier === record.tier) continue;

        await db.customerTierRecord.update({
          where: { userId: record.userId },
          data: { tier: newTier },
        });

        await notify({
          userId: record.userId,
          type: 'TIER_CHANGE',
          title: 'Thay doi hang thanh vien',
          message:
            `Hang cua ban da thay doi tu ${record.tier} sang ${newTier}.`,
        });

        changed++;
      }

      if (changed > 0) {
        console.log(
          `Recalculated ${changed} customer tier(s)`,
        );
      }
    },
    { connection: { url: env.REDIS_URL } },
  );
}
