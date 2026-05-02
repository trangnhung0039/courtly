import { z } from 'zod';

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Định dạng ngày phải là YYYY-MM-DD');

export const financeReportQuerySchema = z.object({
  branch_id: z.string().uuid('branch_id không hợp lệ').optional(),
  from: dateString,
  to: dateString,
}).refine(
  (d) => new Date(d.from) <= new Date(d.to),
  { message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc' },
);

const planEnum = z.enum(
  ['STARTER', 'PARTNER', 'PREMIUM', 'ELITE'],
  { errorMap: () => ({ message: 'Gói phải là STARTER, PARTNER, PREMIUM hoặc ELITE' }) },
);

export const feeCalculateBodySchema = z.object({
  estimated_revenue: z
    .number()
    .int('Doanh thu phải là số nguyên')
    .min(0, 'Doanh thu không được âm'),
  plan: planEnum,
});

const paymentMethodEnum = z.enum(
  ['BANK_TRANSFER', 'MOMO', 'ZALOPAY', 'VNPAY', 'SHOPEE_PAY'],
  { errorMap: () => ({ message: 'Phương thức thanh toán không hợp lệ' }) },
);

export const feeUpgradeBodySchema = z.object({
  plan: planEnum,
  method: paymentMethodEnum.optional().default('BANK_TRANSFER'),
});

export const walletUpgradeBodySchema = z.object({
  plan: planEnum,
});

export const withdrawalRequestBodySchema = z.object({
  amount: z
    .number()
    .int('Số tiền rút phải là số nguyên')
    .min(1000, 'Số tiền rút tối thiểu là 1.000đ'),
  note: z
    .string()
    .max(500, 'Ghi chú tối đa 500 ký tự')
    .optional(),
});
