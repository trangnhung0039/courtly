import { z } from 'zod';
import { emailSchema, passwordSchema, phoneSchema, ownerPasswordSchema } from '../schemas/user.js';

export const registerSchema = z.object({
  full_name: z.string().min(2).max(100),
  email: emailSchema,
  phone: phoneSchema,
  password: z.string(),
  confirm_password: z.string(),
  role: z.enum(['CUSTOMER', 'OWNER']),
  agree_terms: z.literal(true, {
    errorMap: () => ({ message: 'Vui lòng đồng ý với Điều khoản dịch vụ' }),
  }),
}).superRefine((data, ctx) => {
  const schema = data.role === 'OWNER' ? ownerPasswordSchema : passwordSchema;
  const result = schema.safeParse(data.password);
  if (!result.success) {
    for (const issue of result.error.issues) {
      ctx.addIssue({ ...issue, path: ['password'] });
    }
  }
  if (data.password !== data.confirm_password) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Mật khẩu xác nhận không khớp',
      path: ['confirm_password'],
    });
  }
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resendOtpSchema = z.object({
  email: emailSchema,
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: z.string().length(6),
});

export const resetPasswordSchema = z.object({
  email: emailSchema,
  otp: z.string().length(6),
  new_password: passwordSchema,
  confirm_password: z.string(),
}).refine((data) => data.new_password === data.confirm_password, {
  message: 'Mật khẩu xác nhận không khớp',
  path: ['confirm_password'],
});

export const googleOAuthSchema = z.object({
  id_token: z.string().optional(),
  access_token: z.string().optional(),
  role: z.enum(['CUSTOMER', 'OWNER']),
}).refine(
  (data) => data.id_token || data.access_token,
  { message: 'id_token hoặc access_token là bắt buộc' },
);
