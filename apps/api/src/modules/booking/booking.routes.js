import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  createBookingSchema,
  myBookingsQuerySchema,
  ownerBookingsQuerySchema,
} from './booking.validation.js';
import { redeemPointsBody } from '../loyalty/loyalty.validation.js';
import { bookingReviewBody } from '../review/review.validation.js';
import * as ctrl from './booking.controller.js';

export const bookingRoutes = Router();

const idParam = { params: z.object({ id: z.string().uuid() }) };

bookingRoutes.post(
  '/',
  authenticate,
  authorize('CUSTOMER'),
  validate({ body: createBookingSchema }),
  ctrl.createBooking,
);

bookingRoutes.get(
  '/me',
  authenticate,
  authorize('CUSTOMER'),
  validate({ query: myBookingsQuerySchema }),
  ctrl.getMyBookings,
);

bookingRoutes.get(
  '/owner',
  authenticate,
  authorize('OWNER'),
  validate({ query: ownerBookingsQuerySchema }),
  ctrl.getOwnerBookings,
);

bookingRoutes.get(
  '/:id',
  authenticate,
  authorize('CUSTOMER', 'OWNER'),
  validate(idParam),
  ctrl.getBookingById,
);

bookingRoutes.post(
  '/:id/cancel',
  authenticate,
  authorize('CUSTOMER'),
  validate(idParam),
  ctrl.cancelBooking,
);

bookingRoutes.post(
  '/:id/review',
  authenticate,
  authorize('CUSTOMER'),
  validate({ ...idParam, body: bookingReviewBody }),
  ctrl.submitBookingReview,
);

bookingRoutes.post(
  '/:id/redeem-points',
  authenticate,
  authorize('CUSTOMER'),
  validate({ ...idParam, body: redeemPointsBody }),
  ctrl.redeemPoints,
);
