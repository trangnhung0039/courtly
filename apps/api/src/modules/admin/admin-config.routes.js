import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  revenueQuerySchema,
  updateLoyaltyConfigSchema,
  updateFeeConfigSchema,
  feeCalculateBodySchema,
  voucherListQuerySchema,
  createVoucherSchema,
  webHomeConfigSchema,
} from './admin-config.validation.js';
import * as ctrl from './admin-config.controller.js';

export const adminConfigRoutes = Router();

adminConfigRoutes.use(authenticate);
adminConfigRoutes.use(authorize('ADMIN'));

// Revenue
adminConfigRoutes.get(
  '/revenue',
  validate({ query: revenueQuerySchema }),
  ctrl.getRevenue,
);
adminConfigRoutes.get('/revenue/export', ctrl.exportRevenue);

// Loyalty config
adminConfigRoutes.get('/config/loyalty', ctrl.getLoyaltyConfig);
adminConfigRoutes.patch(
  '/config/loyalty',
  validate({ body: updateLoyaltyConfigSchema }),
  ctrl.updateLoyaltyConfig,
);

// Fee config
adminConfigRoutes.get('/config/fees', ctrl.getFeeConfig);
adminConfigRoutes.patch(
  '/config/fees',
  validate({ body: updateFeeConfigSchema }),
  ctrl.updateFeeConfig,
);

// Trang chủ web (khách)
adminConfigRoutes.get('/config/web-home', ctrl.getWebHomeConfig);
adminConfigRoutes.put(
  '/config/web-home',
  validate({ body: webHomeConfigSchema }),
  ctrl.putWebHomeConfig,
);
adminConfigRoutes.post(
  '/config/fees/calculate',
  validate({ body: feeCalculateBodySchema }),
  ctrl.calculateFees,
);

// System vouchers
adminConfigRoutes.get(
  '/vouchers',
  validate({ query: voucherListQuerySchema }),
  ctrl.listVouchers,
);
adminConfigRoutes.post(
  '/vouchers',
  validate({ body: createVoucherSchema }),
  ctrl.createVoucher,
);
