import { z } from 'zod';

export const paymentMethodSchema = z.enum([
  'BANK_TRANSFER',
  'MOMO',
  'ZALOPAY',
  'VNPAY',
  'SHOPEE_PAY',
]);

export const voucherCodeSchema = z.string().min(4).max(20).optional();
