import { z } from 'zod';

export const emailSchema = z.string().email().max(255);

export const passwordSchema = z
  .string()
  .min(8)
  .max(50)
  .regex(/[a-zA-Z]/, 'Phải có ít nhất 1 chữ cái')
  .regex(/[0-9]/, 'Phải có ít nhất 1 chữ số');

export const phoneSchema = z
  .string()
  .regex(/^0[3-9]\d{8,9}$/, 'Số điện thoại không đúng định dạng');

export const ownerPasswordSchema = z
  .string()
  .min(8)
  .max(50)
  .regex(/[a-z]/, 'Phải có ít nhất 1 chữ thường')
  .regex(/[A-Z]/, 'Phải có ít nhất 1 chữ hoa')
  .regex(/[0-9]/, 'Phải có ít nhất 1 chữ số')
  .regex(/[^a-zA-Z0-9]/, 'Phải có ít nhất 1 ký tự đặc biệt');
