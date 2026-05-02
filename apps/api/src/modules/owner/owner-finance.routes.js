import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  financeReportQuerySchema,
  feeCalculateBodySchema,
  feeUpgradeBodySchema,
  walletUpgradeBodySchema,
  withdrawalRequestBodySchema,
} from './owner-finance.validation.js';
import * as ctrl from './owner-finance.controller.js';

export const ownerFinanceRoutes = Router();

ownerFinanceRoutes.use(authenticate);
ownerFinanceRoutes.use(authorize('OWNER'));

ownerFinanceRoutes.get(
  '/report',
  validate({ query: financeReportQuerySchema }),
  ctrl.getFinanceReport,
);

ownerFinanceRoutes.get('/fees', ctrl.getFeePlans);

ownerFinanceRoutes.post(
  '/fees/calculate',
  validate({ body: feeCalculateBodySchema }),
  ctrl.calculateFees,
);

ownerFinanceRoutes.post(
  '/fees/upgrade',
  validate({ body: feeUpgradeBodySchema }),
  ctrl.upgradePlan,
);
ownerFinanceRoutes.get('/fees/history', ctrl.getFeeHistory);
ownerFinanceRoutes.post(
  '/fees/upgrade/wallet',
  validate({ body: walletUpgradeBodySchema }),
  ctrl.upgradePlanWithWallet,
);
ownerFinanceRoutes.get('/wallet', ctrl.getWallet);
ownerFinanceRoutes.get('/withdrawals', ctrl.listWithdrawals);
ownerFinanceRoutes.post(
  '/withdrawals',
  validate({ body: withdrawalRequestBodySchema }),
  ctrl.createWithdrawalRequest,
);
