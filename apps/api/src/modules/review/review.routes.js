import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { createReviewBody, myReviewsQuery } from './review.validation.js';
import * as ctrl from './review.controller.js';

export const reviewRoutes = Router();

reviewRoutes.post(
  '/',
  authenticate,
  authorize('CUSTOMER'),
  validate({ body: createReviewBody }),
  ctrl.createReview,
);

reviewRoutes.get(
  '/me',
  authenticate,
  authorize('CUSTOMER'),
  validate({ query: myReviewsQuery }),
  ctrl.listMyReviews,
);

// Branch reviews listed at /api/v1/branches/:branchId/reviews (see branch.routes.js)
