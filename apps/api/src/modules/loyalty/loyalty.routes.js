import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { pointsHistoryQuery } from './loyalty.validation.js';
import * as ctrl from './loyalty.controller.js';

export const loyaltyRoutes = Router();

loyaltyRoutes.use(authenticate);
loyaltyRoutes.use(authorize('CUSTOMER'));

loyaltyRoutes.get('/me', ctrl.getLoyaltyDashboard);
loyaltyRoutes.get(
  '/me/points',
  validate({ query: pointsHistoryQuery }),
  ctrl.getLoyaltyPointsPage,
);
loyaltyRoutes.get('/me/reputation', ctrl.getReputation);

loyaltyRoutes.get(
  '/history',
  validate({ query: pointsHistoryQuery }),
  ctrl.getPointsHistory,
);
