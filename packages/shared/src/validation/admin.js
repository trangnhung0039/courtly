import { z } from 'zod';
import { ADMIN_ACTION } from '../constants/admin-action.js';

export const approvalActionSchema = z.object({
  action: z.nativeEnum(ADMIN_ACTION),
  note: z.string().max(1000).optional(),
}).refine(
  (d) => d.action === 'APPROVE' || (d.note && d.note.trim().length > 0),
  { message: 'Ghi chú là bắt buộc', path: ['note'] },
);

export const customerStatusSchema = z.object({
  status: z.enum(['LOCKED', 'ACTIVE']),
  reason: z.string().max(500).optional(),
});
