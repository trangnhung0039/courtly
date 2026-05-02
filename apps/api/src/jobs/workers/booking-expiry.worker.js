import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { redis } from '../../lib/redis.js';
import { env } from '../../config/env.js';
import { emitScheduleUpdate } from '../../modules/booking/booking.service.js';

export function startBookingExpiryWorker() {
  return new Worker(
    'booking',
    async (job) => {
      if (job.name !== 'check-expiry') return;

      const expired = await db.booking.findMany({
        where: {
          status: 'PENDING',
          expiresAt: { lt: new Date() },
        },
        select: {
          id: true,
          courtId: true,
          date: true,
          startTime: true,
          bookingType: true,
        },
      });

      for (const b of expired) {
        await db.booking.update({
          where: { id: b.id },
          data: { status: 'CANCELLED', cancelledAt: new Date() },
        });

        if (b.bookingType === 'LONG_TERM') {
          await db.bookingSession.updateMany({
            where: { bookingId: b.id, status: 'CONFIRMED' },
            data: { status: 'CANCELLED' },
          });
          const sessions = await db.bookingSession.findMany({
            where: { bookingId: b.id },
            select: { date: true },
          });
          for (const s of sessions) {
            const d = s.date.toISOString().slice(0, 10);
            await redis.del(`schedule:${b.courtId}:${d}`);
            emitScheduleUpdate(b.courtId, d);
          }
          continue;
        }

        const dateStr = b.date?.toISOString().split('T')[0];
        const timeStr = b.startTime?.toISOString().substring(11, 16);

        if (dateStr && timeStr) {
          await redis.del(
            `booking_lock:${b.courtId}:${dateStr}:${timeStr}`,
          );
        }
        if (dateStr) {
          await redis.del(`schedule:${b.courtId}:${dateStr}`);
          emitScheduleUpdate(b.courtId, dateStr);
        }
      }

      if (expired.length > 0) {
        console.log(`Expired ${expired.length} booking(s)`);
      }
    },
    { connection: { url: env.REDIS_URL } },
  );
}
