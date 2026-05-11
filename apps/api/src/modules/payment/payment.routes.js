import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  availableVoucherParams,
  createPaymentParams,
  createPaymentBody,
  paymentStatusParams,
  validateVoucherBody,
} from './payment.validation.js';
import * as ctrl from './payment.controller.js';

export const paymentRoutes = Router();

// Static routes first to avoid /:bookingId param conflicts
paymentRoutes.post('/webhook', ctrl.handleWebhook);

paymentRoutes.post(
  '/vouchers/validate',
  authenticate,
  authorize('CUSTOMER'),
  validate({ body: validateVoucherBody }),
  ctrl.validateVoucher,
);

// Parameterized routes
paymentRoutes.get(
  '/:bookingId/vouchers',
  authenticate,
  authorize('CUSTOMER'),
  validate({ params: availableVoucherParams }),
  ctrl.listAvailableVouchers,
);

paymentRoutes.post(
  '/:bookingId/create',
  authenticate,
  authorize('CUSTOMER'),
  validate({
    params: createPaymentParams,
    body: createPaymentBody,
  }),
  ctrl.createPayment,
);

paymentRoutes.post(
  '/:bookingId/mock-confirm',
  authenticate,
  authorize('CUSTOMER'),
  ctrl.confirmMockPayment,
);

paymentRoutes.get(
  '/:bookingId/status',
  authenticate,
  authorize('CUSTOMER', 'OWNER'),
  validate({ params: paymentStatusParams }),
  ctrl.getPaymentStatus,
);
