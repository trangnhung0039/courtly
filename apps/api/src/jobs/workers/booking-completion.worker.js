import { Worker } from 'bullmq';
import { db } from '../../lib/db.js';
import { env } from '../../config/env.js';

const PAYMENT_FEE_PERCENT = 1.5;

async function creditOwnerBookingEarning(tx, booking) {
  const existing = await tx.ownerWalletTransaction.findUnique({
    where: { bookingId: booking.id },
  });

  if (existing) {
    return;
  }

  const tierRecord = await tx.ownerTierRecord.findUnique({
    where: { userId: booking.branch.ownerId },
    select: { feePercent: true },
  });

  const platformFeePercent = tierRecord ? Number(tierRecord.feePercent) : 10;
  const platformFee = Math.round(booking.finalAmount * platformFeePercent / 100);
  const paymentFee = Math.round(booking.finalAmount * PAYMENT_FEE_PERCENT / 100);
  const ownerAmount = Math.max(0, booking.finalAmount - platformFee - paymentFee);

  if (ownerAmount < 1) {
    return;
  }

  await tx.ownerWalletTransaction.create({
    data: {
      ownerId: booking.branch.ownerId,
      type: 'BOOKING_EARNING',
      amount: ownerAmount,
      bookingId: booking.id,
      note: `Doanh thu booking ${booking.id.slice(0, 8)}`,
    },
  });

  await tx.notification.create({
    data: {
      userId: booking.branch.ownerId,
      type: 'booking_earning_available',
      title: 'Doanh thu đã được cộng',
      message: `Booking ${booking.id.slice(0, 8)} đã hoàn tất. ${ownerAmount.toLocaleString('vi-VN')}đ đã được cộng vào số dư khả dụng.`,
      data: {
        booking_id: booking.id,
        amount: ownerAmount,
      },
    },
  });
}

export function startBookingCompletionWorker() {
  return new Worker(
    'booking',
    async (job) => {
      if (job.name !== 'check-completion') return;

      const now = new Date();
      const confirmedBookings = await db.booking.findMany({
        where: {
          status: 'CONFIRMED',
          payment: { is: { status: 'COMPLETED' } },
        },
        include: {
          branch: { select: { ownerId: true } },
        },
      });

      let completedCount = 0;

      for (const booking of confirmedBookings) {
        const date = booking.date ?? booking.completedAt;
        if (!date) continue;

        const bookingEnd = new Date(date);
        bookingEnd.setUTCHours(
          booking.endTime.getUTCHours(),
          booking.endTime.getUTCMinutes(),
          0,
          0,
        );

        if (bookingEnd > now) {
          continue;
        }

        await db.$transaction(async (tx) => {
          await tx.booking.update({
            where: { id: booking.id },
            data: { status: 'COMPLETED', completedAt: now },
          });

          if (booking.bookingType === 'LONG_TERM') {
            await tx.bookingSession.updateMany({
              where: { bookingId: booking.id, status: 'CONFIRMED' },
              data: { status: 'COMPLETED' },
            });
          }

          await creditOwnerBookingEarning(tx, booking);
        });

        completedCount += 1;
      }

      if (completedCount > 0) {
        console.log(`Completed ${completedCount} booking(s)`);
      }
    },
    { connection: { url: env.REDIS_URL } },
  );
}
