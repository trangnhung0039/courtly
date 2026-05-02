import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { notify } from '../../modules/notification/notification.service.js';
import { env } from '../../config/env.js';

const BASE_BIRTHDAY_POINTS = 100;

const TIER_MULTIPLIERS = {
  BRONZE: 1,
  SILVER: 1,
  GOLD: 2,
  PLATINUM: 3,
};

export function startBirthdayWorker() {
  return new Worker(
    'loyalty',
    async (job) => {
      if (job.name !== 'birthday') return;

      const now = new Date();
      const month = now.getMonth() + 1;
      const day = now.getDate();

      const users = await db.user.findMany({
        where: {
          role: 'CUSTOMER',
          status: 'ACTIVE',
          dateOfBirth: { not: null },
        },
        select: {
          id: true,
          fullName: true,
          dateOfBirth: true,
          customerTier: { select: { tier: true } },
        },
      });

      let count = 0;

      for (const user of users) {
        const dob = user.dateOfBirth;
        if (!dob) continue;

        const dobMonth = dob.getMonth() + 1;
        const dobDay = dob.getDate();
        if (dobMonth !== month || dobDay !== day) continue;

        const tier = user.customerTier?.tier ?? 'BRONZE';
        const multiplier = TIER_MULTIPLIERS[tier] ?? 1;
        const points = BASE_BIRTHDAY_POINTS * multiplier;

        const expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + 12);

        await db.$transaction(async (tx) => {
          await tx.loyaltyPointsLog.create({
            data: {
              userId: user.id,
              points,
              source: 'BIRTHDAY',
              note:
                `Sinh nhật ${user.fullName} — ${points} điểm`,
              expiresAt,
            },
          });

          await tx.customerTierRecord.upsert({
            where: { userId: user.id },
            create: {
              userId: user.id,
              activePoints: points,
              totalPoints: points,
            },
            update: {
              activePoints: { increment: points },
              totalPoints: { increment: points },
            },
          });
        });

        await notify({
          userId: user.id,
          type: 'BIRTHDAY',
          title: 'Chuc mung sinh nhat!',
          message:
            `Ban nhan duoc ${points} diem thuong sinh nhat.`,
        });

        count++;
      }

      if (count > 0) {
        console.log(
          `Awarded birthday points to ${count} user(s)`,
        );
      }
    },
    { connection: { url: env.REDIS_URL } },
  );
}
