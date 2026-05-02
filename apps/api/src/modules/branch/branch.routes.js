import { Router } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuth } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { uploadLimiter, geocodeLimiter } from '../../middleware/rate-limit.js';
import { branchImageUpload } from '../../middleware/upload.js';
import { courtRoutes } from '../court/court.routes.js';
import { branchReviewsQuery } from '../review/review.validation.js';
import * as reviewCtrl from '../review/review.controller.js';
import {
  createBranchDraftSchema,
  updateBranchSchema,
  searchBranchSchema,
  branchesMapQuerySchema,
  geocodeSearchSchema,
  updateOwnerBranchStatusSchema,
} from './branch.validation.js';
import * as ctrl from './branch.controller.js';

export const branchRoutes = Router();

const idParam = { params: z.object({ id: z.string().uuid() }) };

// Static paths — must come before /:id
branchRoutes.get('/', validate({ query: searchBranchSchema }), ctrl.searchBranches);
branchRoutes.get('/web-home', ctrl.getWebHomeContent);
branchRoutes.get('/locations', ctrl.getLocations);
branchRoutes.get('/map', validate({ query: branchesMapQuerySchema }), ctrl.getMapBranches);
branchRoutes.get('/me', authenticate, authorize('OWNER'), ctrl.getOwnerBranches);
branchRoutes.get(
  '/geocode/search',
  authenticate,
  authorize('OWNER'),
  geocodeLimiter,
  validate({ query: geocodeSearchSchema }),
  ctrl.geocodeSearch,
);

// Parameterized paths
branchRoutes.get('/:id', optionalAuth, validate(idParam), ctrl.getBranchById);
branchRoutes.post(
  '/',
  authenticate,
  authorize('OWNER'),
  validate({ body: createBranchDraftSchema }),
  ctrl.createDraft,
);
branchRoutes.get('/:id/draft', authenticate, authorize('OWNER'), validate(idParam), ctrl.getDraft);
branchRoutes.patch(
  '/:id',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: updateBranchSchema }),
  ctrl.updateBranch,
);
branchRoutes.patch(
  '/:id/submit',
  authenticate,
  authorize('OWNER'),
  validate(idParam),
  ctrl.submitBranch,
);
branchRoutes.patch(
  '/:id/status',
  authenticate,
  authorize('OWNER'),
  validate({ ...idParam, body: updateOwnerBranchStatusSchema }),
  ctrl.updateOwnerBranchStatus,
);
branchRoutes.delete(
  '/:id',
  authenticate,
  authorize('OWNER'),
  validate(idParam),
  ctrl.deleteBranch,
);
branchRoutes.post(
  '/:id/images',
  authenticate,
  authorize('OWNER'),
  uploadLimiter,
  validate(idParam),
  branchImageUpload,
  ctrl.uploadImages,
);

// Public reviews for a branch
branchRoutes.get(
  '/:branchId/reviews',
  validate({ query: branchReviewsQuery }),
  reviewCtrl.listBranchReviews,
);

// Mount court sub-routes
branchRoutes.use('/:branchId/courts', courtRoutes);
