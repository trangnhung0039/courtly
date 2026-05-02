import { z } from 'zod';

const ACCOUNT_HOLDER_RE = /^[A-Z\s]+$/;

export const bankAccountSchema = z.object({
  bank_name: z
    .string({ required_error: 'Tên ngân hàng là bắt buộc' })
    .min(1, 'Tên ngân hàng là bắt buộc')
    .max(100, 'Tên ngân hàng tối đa 100 ký tự'),
  account_number: z
    .string({ required_error: 'Số tài khoản là bắt buộc' })
    .regex(/^\d{9,19}$/, 'Số tài khoản phải gồm 9-19 chữ số'),
  account_holder: z
    .string({ required_error: 'Tên chủ tài khoản là bắt buộc' })
    .min(2, 'Tên chủ tài khoản tối thiểu 2 ký tự')
    .max(100, 'Tên chủ tài khoản tối đa 100 ký tự')
    .regex(
      ACCOUNT_HOLDER_RE,
      'Tên chủ tài khoản phải viết IN HOA, không dấu',
    ),
});
