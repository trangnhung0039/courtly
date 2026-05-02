import { z } from 'zod';
import { bookingTypeSchema, timeSchema, dateSchema } from '../schemas/booking.js';
import { paymentMethodSchema, voucherCodeSchema } from '../schemas/payment.js';

export const createBookingSchema = z.object({
  booking_type: bookingTypeSchema,
  court_id: z.string().uuid(),
  branch_id: z.string().uuid(),
  date: dateSchema.optional(),
  start_time: timeSchema,
  end_time: timeSchema,
  event: z.object({
    event_name: z.string().min(1).max(200),
    num_participants: z.number().int().positive(),
    num_courts: z.number().int().min(1),
    description: z.string().max(1000).optional(),
  }).optional(),
  long_term: z.object({
    weekdays: z.array(z.number().int().min(1).max(7)).min(1),
    duration_months: z.union([
      z.literal(1),
      z.literal(3),
      z.literal(6),
      z.literal(12),
    ]),
    start_date: dateSchema,
  }).optional(),
});

export const createPaymentSchema = z.object({
  method: paymentMethodSchema,
  voucher_code: voucherCodeSchema,
  points_to_use: z.number().int().min(0).optional(),
});
