import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  updateBrandingSchema,
  createPromotionSchema,
  updatePromotionSchema,
  promotionListQuerySchema,
} from './owner-tier.validation.js';
import * as ctrl from './owner-tier.controller.js';

export const ownerTierRoutes = Router();

ownerTierRoutes.use(authenticate);
ownerTierRoutes.use(authorize('OWNER'));

// Tier info
ownerTierRoutes.get('/tier', ctrl.getTierInfo);
ownerTierRoutes.get('/tier/history', ctrl.getTierHistory);

// Branding (Elite only — enforced in service)
ownerTierRoutes.get('/branding', ctrl.getBranding);
ownerTierRoutes.patch(
  '/branding',
  validate({ body: updateBrandingSchema }),
  ctrl.updateBranding,
);

// Promotions (Premium+ — enforced in service)
ownerTierRoutes.get(
  '/promotions',
  validate({ query: promotionListQuerySchema }),
  ctrl.listPromotions,
);
ownerTierRoutes.post(
  '/promotions',
  validate({ body: createPromotionSchema }),
  ctrl.createPromotion,
);
ownerTierRoutes.patch(
  '/promotions/:id',
  validate({ body: updatePromotionSchema }),
  ctrl.updatePromotion,
);
