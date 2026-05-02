import { z } from 'zod';

export const createReportSchema = z.object({
  branch_id: z.string().uuid(),
  reason: z.enum(['WRONG_INFO', 'LOW_QUALITY', 'INAPPROPRIATE', 'OTHER']),
  description: z.string().max(1000).optional(),
});
