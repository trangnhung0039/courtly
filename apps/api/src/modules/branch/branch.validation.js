import { z } from 'zod';

export {
  createBranchDraftSchema,
  updateBranchSchema,
  searchBranchSchema,
  branchesMapQuerySchema,
  geocodeSearchSchema,
} from '@courtly/shared/validation';

export const updateOwnerBranchStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE']),
});
