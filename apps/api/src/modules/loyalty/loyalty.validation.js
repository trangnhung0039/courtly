import { z } from 'zod';

export const pointsHistoryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const redeemPointsBody = z.object({
  points: z
    .number()
    .int('Số điểm phải là số nguyên')
    .min(1, 'Số điểm tối thiểu là 1'),
});
