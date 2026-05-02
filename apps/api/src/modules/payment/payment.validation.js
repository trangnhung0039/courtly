import { z } from 'zod';
import { paymentMethodSchema, voucherCodeSchema } from '@courtly/shared/schemas';

export const createPaymentParams = z.object({
  bookingId: z.string().uuid(),
});

export const createPaymentBody = z.object({
  method: paymentMethodSchema,
  voucher_code: voucherCodeSchema,
  points_to_use: z.number().int().min(0).optional(),
});

export const paymentStatusParams = z.object({
  bookingId: z.string().uuid(),
});

export const availableVoucherParams = z.object({
  bookingId: z.string().uuid(),
});

export const validateVoucherBody = z.object({
  code: z.string().min(4).max(20),
  booking_id: z.string().uuid(),
});
