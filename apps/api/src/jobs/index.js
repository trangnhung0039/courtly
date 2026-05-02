import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { startBookingExpiryWorker } from './workers/booking-expiry.worker.js';
import { startBookingCompletionWorker } from './workers/booking-completion.worker.js';
import { startLoyaltyExpiryWorker } from './workers/loyalty-expiry.worker.js';
import { startLoyaltyWarningWorker } from './workers/loyalty-warning.worker.js';
import { startBirthdayWorker } from './workers/birthday.worker.js';
import { startCustomerTierWorker } from './workers/customer-tier.worker.js';
import { startOwnerTierWorker } from './workers/owner-tier.worker.js';
import { startReputationWorker } from './workers/reputation.worker.js';

const connection = { url: env.REDIS_URL };

export const bookingQueue = new Queue('booking', { connection });
export const loyaltyQueue = new Queue('loyalty', { connection });
export const tierQueue = new Queue('tier', { connection });
export const notificationQueue = new Queue('notification', { connection });
export const exportQueue = new Queue('export', { connection });

export function initJobs() {
  startBookingExpiryWorker();
  startBookingCompletionWorker();
  startReputationWorker();

  startLoyaltyExpiryWorker();
  startLoyaltyWarningWorker();
  startBirthdayWorker();

  startCustomerTierWorker();
  startOwnerTierWorker();

  bookingQueue.add('check-expiry', {}, { repeat: { every: 30_000 } });
  bookingQueue.add('check-completion', {}, { repeat: { every: 300_000 } });

  loyaltyQueue.add('check-expiry', {}, {
    repeat: { pattern: '0 0 * * *' },
  });

  loyaltyQueue.add('expiry-warning', {}, {
    repeat: { pattern: '0 9 * * *' },
  });

  loyaltyQueue.add('birthday', {}, {
    repeat: { pattern: '0 8 * * *' },
  });

  tierQueue.add('owner-recalculate', {}, {
    repeat: { pattern: '0 1 1 * *' },
  });

  tierQueue.add('customer-recalculate', {}, {
    repeat: { pattern: '0 2 * * *' },
  });
}
